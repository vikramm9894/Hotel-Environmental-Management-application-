-- ==============================================================================
-- HEMA Production Phase P1 Migration
-- Safe & idempotent: run this in Supabase SQL Editor on an existing database.
-- Upgrades:
--   1. pgcrypto extension + hashed staff PINs (pin_hash)
--   2. CASHIER role support + default Cashier account (PIN 2468)
--   3. Concurrency-safe PostgreSQL SEQUENCE for GST invoices
--   4. CGST / SGST / discount / round-off columns on bills
--   5. CARD payment method support
--   6. Sold-out check inside rpc_place_order
--   7. Cashier/Admin-only enforcement inside rpc_settle_bill
-- ==============================================================================

-- 1. Enable pgcrypto for bcrypt PIN hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Upgrade staff table (CASHIER role + pin_hash)
ALTER TABLE staff ADD COLUMN IF NOT EXISTS pin_hash TEXT;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

ALTER TABLE staff DROP CONSTRAINT IF EXISTS staff_role_check;
ALTER TABLE staff ADD CONSTRAINT staff_role_check
  CHECK (role IN ('ADMIN', 'CASHIER', 'WAITER', 'KITCHEN'));

-- Hash any existing plaintext PINs safely
UPDATE staff
SET pin_hash = crypt(pin_code, gen_salt('bf'))
WHERE pin_hash IS NULL AND pin_code IS NOT NULL;

-- Seed default Cashier account if not already present
INSERT INTO staff (restaurant_id, name, role, pin_code, pin_hash, is_active)
SELECT
  '00000000-0000-0000-0000-000000000001',
  'Priya Cashier',
  'CASHIER',
  '2468',
  crypt('2468', gen_salt('bf')),
  TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM staff WHERE role = 'CASHIER'
);

-- 3. Upgrade bills table for Indian GST (CGST + SGST + Discount + Round-off)
ALTER TABLE bills ADD COLUMN IF NOT EXISTS cgst_paise INT DEFAULT 0;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS sgst_paise INT DEFAULT 0;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS discount_paise INT DEFAULT 0;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS discount_reason TEXT;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS round_off_paise INT DEFAULT 0;

-- 4. Upgrade payments method check to include CARD
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_payment_method_check;
ALTER TABLE payments ADD CONSTRAINT payments_payment_method_check
  CHECK (payment_method IN ('CASH', 'UPI_QR', 'CARD', 'ONLINE'));

-- 5. Concurrency-safe invoice sequence (avoids COUNT(*)+1 race conditions)
CREATE SEQUENCE IF NOT EXISTS invoice_number_seq START WITH 1001 INCREMENT BY 1;

-- Advance sequence past existing bills if any
DO $$
DECLARE
  v_count INT;
BEGIN
  SELECT COUNT(*) INTO v_count FROM bills;
  IF v_count >= 1001 THEN
    PERFORM setval('invoice_number_seq', v_count + 1, false);
  END IF;
END $$;

-- 6. Upgrade rpc_place_order: enforce menu_items.is_available = TRUE
CREATE OR REPLACE FUNCTION rpc_place_order(
    p_session_id UUID,
    p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_order_id UUID;
    v_daily_seq INT;
    v_item RECORD;
    v_menu_item RECORD;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext('hema_order_token_' || CURRENT_DATE::TEXT));

    SELECT COALESCE(MAX(order_token_seq), 100) + 1 INTO v_daily_seq
    FROM orders
    WHERE created_at >= CURRENT_DATE;

    INSERT INTO orders (session_id, order_token_seq)
    VALUES (p_session_id, v_daily_seq)
    RETURNING id INTO v_order_id;

    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(item_id UUID, quantity INT, notes TEXT)
    LOOP
        SELECT name, price_paise, tax_percent, is_available INTO v_menu_item
        FROM menu_items
        WHERE id = v_item.item_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Menu item % not found', v_item.item_id;
        END IF;

        IF NOT v_menu_item.is_available THEN
            RAISE EXCEPTION 'Sorry, "%" is currently sold out.', v_menu_item.name;
        END IF;

        IF v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
            RAISE EXCEPTION 'Quantity must be at least 1 for "%".', v_menu_item.name;
        END IF;

        INSERT INTO order_items (
            order_id,
            item_id,
            name_snapshot,
            price_snapshot_paise,
            tax_percent_snapshot,
            quantity,
            customer_notes,
            status
        ) VALUES (
            v_order_id,
            v_item.item_id,
            v_menu_item.name,
            v_menu_item.price_paise,
            v_menu_item.tax_percent,
            v_item.quantity,
            v_item.notes,
            'PLACED'
        );
    END LOOP;

    RETURN jsonb_build_object(
        'order_id', v_order_id,
        'order_token_seq', v_daily_seq,
        'order_token_label', 'K-' || v_daily_seq::TEXT
    );
END;
$$;

-- 7. Upgrade rpc_verify_staff_pin: verify bcrypt pin_hash
CREATE OR REPLACE FUNCTION rpc_verify_staff_pin(p_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_staff RECORD;
BEGIN
    SELECT id, name, role INTO v_staff
    FROM staff
    WHERE is_active = TRUE
      AND (
        (pin_hash IS NOT NULL AND pin_hash = crypt(p_pin, pin_hash))
        OR (pin_hash IS NULL AND pin_code = p_pin)
      )
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', FALSE);
    END IF;

    RETURN jsonb_build_object(
        'valid', TRUE,
        'staff', jsonb_build_object(
            'id', v_staff.id,
            'name', v_staff.name,
            'role', v_staff.role
        )
    );
END;
$$;

-- 8. Upgrade rpc_create_bill: sequence invoice, CGST/SGST split, optional discount & round-off
CREATE OR REPLACE FUNCTION rpc_create_bill(
    p_session_id UUID,
    p_apply_service_charge BOOLEAN DEFAULT FALSE,
    p_discount_paise INT DEFAULT 0,
    p_discount_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_existing_bill RECORD;
    v_subtotal_paise INT := 0;
    v_discount_paise INT := 0;
    v_taxable_paise INT := 0;
    v_tax_paise INT := 0;
    v_cgst_paise INT := 0;
    v_sgst_paise INT := 0;
    v_service_percent INT := 0;
    v_service_charge_paise INT := 0;
    v_pre_round_paise INT := 0;
    v_rounded_paise INT := 0;
    v_round_off_paise INT := 0;
    v_invoice_seq BIGINT;
    v_invoice_number TEXT;
    v_bill_id UUID;
BEGIN
    SELECT
        COALESCE(SUM(oi.price_snapshot_paise * oi.quantity), 0),
        COALESCE(SUM(ROUND((oi.price_snapshot_paise * oi.quantity * oi.tax_percent_snapshot)::NUMERIC / 100)::INT), 0)
    INTO v_subtotal_paise, v_tax_paise
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.session_id = p_session_id
      AND oi.status <> 'CANCELLED';

    IF v_subtotal_paise = 0 THEN
        RAISE EXCEPTION 'No billable items found for session %', p_session_id;
    END IF;

    -- Cap discount cleanly between 0 and subtotal
    v_discount_paise := GREATEST(0, LEAST(COALESCE(p_discount_paise, 0), v_subtotal_paise));
    v_taxable_paise := v_subtotal_paise - v_discount_paise;

    -- Re-proportion GST if discount applied
    IF v_discount_paise > 0 THEN
        v_tax_paise := ROUND((v_tax_paise::NUMERIC * v_taxable_paise::NUMERIC) / v_subtotal_paise::NUMERIC)::INT;
    END IF;

    -- Split GST into CGST (half) + SGST (remainder to prevent 1-paise loss)
    v_cgst_paise := v_tax_paise / 2;
    v_sgst_paise := v_tax_paise - v_cgst_paise;

    IF p_apply_service_charge THEN
        SELECT COALESCE(r.service_charge_percent, 5)
        INTO v_service_percent
        FROM table_sessions ts
        JOIN tables t ON t.id = ts.table_id
        JOIN restaurants r ON r.id = t.restaurant_id
        WHERE ts.id = p_session_id;

        v_service_charge_paise := ROUND((v_taxable_paise * COALESCE(v_service_percent, 5))::NUMERIC / 100)::INT;
    END IF;

    v_pre_round_paise := v_taxable_paise + v_tax_paise + v_service_charge_paise;
    v_rounded_paise := ROUND(v_pre_round_paise::NUMERIC / 100)::INT * 100;
    v_round_off_paise := v_rounded_paise - v_pre_round_paise;

    SELECT id, invoice_number INTO v_existing_bill
    FROM bills
    WHERE session_id = p_session_id AND status = 'UNPAID'
    ORDER BY created_at DESC
    LIMIT 1;

    IF FOUND THEN
        UPDATE bills
        SET subtotal_paise = v_subtotal_paise,
            discount_paise = v_discount_paise,
            discount_reason = p_discount_reason,
            tax_amount_paise = v_tax_paise,
            cgst_paise = v_cgst_paise,
            sgst_paise = v_sgst_paise,
            service_charge_paise = v_service_charge_paise,
            round_off_paise = v_round_off_paise,
            total_amount_paise = v_rounded_paise
        WHERE id = v_existing_bill.id;

        v_bill_id := v_existing_bill.id;
        v_invoice_number := v_existing_bill.invoice_number;
    ELSE
        v_invoice_seq := nextval('invoice_number_seq');
        v_invoice_number := 'INV-' || TO_CHAR(NOW(), 'YYYYMM') || '-' || LPAD(v_invoice_seq::TEXT, 4, '0');

        INSERT INTO bills (
            session_id,
            invoice_number,
            subtotal_paise,
            discount_paise,
            discount_reason,
            tax_amount_paise,
            cgst_paise,
            sgst_paise,
            service_charge_paise,
            round_off_paise,
            total_amount_paise,
            status
        ) VALUES (
            p_session_id,
            v_invoice_number,
            v_subtotal_paise,
            v_discount_paise,
            p_discount_reason,
            v_tax_paise,
            v_cgst_paise,
            v_sgst_paise,
            v_service_charge_paise,
            v_round_off_paise,
            v_rounded_paise,
            'UNPAID'
        )
        RETURNING id INTO v_bill_id;
    END IF;

    RETURN jsonb_build_object(
        'bill_id', v_bill_id,
        'invoice_number', v_invoice_number,
        'subtotal_paise', v_subtotal_paise,
        'discount_paise', v_discount_paise,
        'discount_reason', p_discount_reason,
        'tax_amount_paise', v_tax_paise,
        'cgst_paise', v_cgst_paise,
        'sgst_paise', v_sgst_paise,
        'service_charge_paise', v_service_charge_paise,
        'round_off_paise', v_round_off_paise,
        'total_amount_paise', v_rounded_paise,
        'status', 'UNPAID'
    );
END;
$$;

-- 9. Upgrade rpc_settle_bill: STRICT Cashier/Admin-only + hashed PIN + audit log
CREATE OR REPLACE FUNCTION rpc_settle_bill(
    p_bill_id UUID,
    p_payment_method TEXT,
    p_staff_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_staff RECORD;
    v_bill RECORD;
BEGIN
    SELECT id, name, role INTO v_staff
    FROM staff
    WHERE is_active = TRUE
      AND (
        (pin_hash IS NOT NULL AND pin_hash = crypt(p_staff_pin, pin_hash))
        OR (pin_hash IS NULL AND pin_code = p_staff_pin)
      )
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid Staff PIN code';
    END IF;

    IF v_staff.role NOT IN ('ADMIN', 'CASHIER') THEN
        RAISE EXCEPTION 'Only Cashier or Admin can settle bills (your role: %)', v_staff.role;
    END IF;

    SELECT id, session_id, invoice_number, total_amount_paise, status INTO v_bill
    FROM bills
    WHERE id = p_bill_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bill % not found', p_bill_id;
    END IF;

    IF v_bill.status = 'PAID' THEN
        RAISE EXCEPTION 'Bill % is already settled and paid', p_bill_id;
    END IF;

    UPDATE bills SET status = 'PAID' WHERE id = p_bill_id;

    INSERT INTO payments (bill_id, amount_paise, payment_method, verified_by_staff_id)
    VALUES (p_bill_id, v_bill.total_amount_paise, p_payment_method, v_staff.id);

    UPDATE table_sessions
    SET status = 'CLOSED', closed_at = NOW()
    WHERE id = v_bill.session_id;

    INSERT INTO audit_logs (staff_id, action, details)
    VALUES (
        v_staff.id,
        'BILL_SETTLED',
        jsonb_build_object(
            'bill_id', p_bill_id,
            'invoice_number', v_bill.invoice_number,
            'amount_paise', v_bill.total_amount_paise,
            'method', p_payment_method,
            'role', v_staff.role
        )
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'bill_id', p_bill_id,
        'invoice_number', v_bill.invoice_number,
        'amount_paise', v_bill.total_amount_paise,
        'verified_by', v_staff.name,
        'verified_role', v_staff.role,
        'status', 'PAID'
    );
END;
$$;
