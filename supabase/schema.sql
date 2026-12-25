
-- ==============================================================================
-- 🍽️ HEMA - Smart Restaurant Management System
-- Database Schema for Supabase (PostgreSQL)
-- Run this script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Restaurants Table
CREATE TABLE IF NOT EXISTS restaurants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    address TEXT,
    gstin TEXT,
    service_charge_percent INT DEFAULT 0, -- Voluntary CCPA compliant
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Restaurant Tables & Cryptographic QR Tokens
CREATE TABLE IF NOT EXISTS tables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
    table_number INT NOT NULL,
    capacity INT DEFAULT 4,
    qr_token TEXT UNIQUE NOT NULL, -- Cryptographic hash token for QR scans
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(restaurant_id, table_number)
);

-- 4. Staff & Terminals
CREATE TABLE IF NOT EXISTS staff (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT CHECK (role IN ('ADMIN', 'WAITER', 'KITCHEN')) NOT NULL,
    pin_code TEXT NOT NULL, -- 4-digit PIN for quick floor login
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Table Sessions (Shared Cart & Group Dining)
CREATE TABLE IF NOT EXISTS table_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_id UUID REFERENCES tables(id) ON DELETE CASCADE,
    status TEXT CHECK (status IN ('ACTIVE', 'BILL_REQUESTED', 'CLOSED')) DEFAULT 'ACTIVE',
    guest_count INT DEFAULT 2,
    opened_at TIMESTAMPTZ DEFAULT NOW(),
    closed_at TIMESTAMPTZ
);

-- 6. Menu Categories
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    icon TEXT,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Menu Items (All monetary values in INTEGER PAISE)
CREATE TABLE IF NOT EXISTS menu_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price_paise INT NOT NULL CHECK (price_paise >= 0), -- e.g. 24000 = ₹240.00
    tax_percent INT DEFAULT 5, -- Default 5% GST
    is_veg BOOLEAN DEFAULT TRUE,
    is_available BOOLEAN DEFAULT TRUE,
    badge TEXT,
    prep_time_minutes INT DEFAULT 15,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Orders (Linked to Table Session)
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES table_sessions(id) ON DELETE CASCADE,
    order_token_seq INT NOT NULL, -- e.g. 102 for K-102
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Order Items (With Frozen Price Snapshot & Item-Level Kitchen Status)
CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    item_id UUID REFERENCES menu_items(id),
    name_snapshot TEXT NOT NULL, -- Frozen name at order time
    price_snapshot_paise INT NOT NULL, -- Frozen price at order time (avoids bill mutation)
    tax_percent_snapshot INT NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    selected_modifiers JSONB DEFAULT '[]'::jsonb,
    customer_notes TEXT,
    status TEXT CHECK (status IN ('PLACED', 'ACCEPTED', 'COOKING', 'READY', 'SERVED', 'CANCELLED')) DEFAULT 'PLACED',
    cancelled_reason TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Service Requests (Call Waiter / Water / Cutlery)
CREATE TABLE IF NOT EXISTS service_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES table_sessions(id) ON DELETE CASCADE,
    type TEXT CHECK (type IN ('WAITER', 'CALL_WAITER', 'WATER', 'BILL', 'CUTLERY')) NOT NULL,
    status TEXT CHECK (status IN ('PENDING', 'ACKNOWLEDGED', 'RESOLVED')) DEFAULT 'PENDING',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Bills (Sequential GST Compliant Invoicing)
CREATE TABLE IF NOT EXISTS bills (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES table_sessions(id) ON DELETE CASCADE,
    invoice_number TEXT UNIQUE, -- e.g. "INV-2026-1018"
    subtotal_paise INT NOT NULL,
    tax_amount_paise INT NOT NULL,
    service_charge_paise INT DEFAULT 0,
    total_amount_paise INT NOT NULL,
    status TEXT CHECK (status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID')) DEFAULT 'UNPAID',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Payments (Multiple Payments / Split Bill Support)
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bill_id UUID REFERENCES bills(id) ON DELETE CASCADE,
    amount_paise INT NOT NULL,
    payment_method TEXT CHECK (payment_method IN ('CASH', 'UPI_QR', 'ONLINE')) NOT NULL,
    verified_by_staff_id UUID REFERENCES staff(id),
    verified_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Audit Logs (Void & Discount Accountability)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    staff_id UUID REFERENCES staff(id),
    action TEXT NOT NULL,
    details JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 📡 SUPABASE REALTIME ENABLEMENT (Idempotent)
-- Enables instant live event broadcasts for Customer, KDS, Waiter, and Admin
-- ==============================================================================
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['orders', 'order_items', 'service_requests', 'table_sessions', 'tables', 'bills', 'menu_items', 'categories']
    LOOP
        BEGIN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
        EXCEPTION WHEN duplicate_object THEN
            NULL;
        END;
    END LOOP;
END $$;

-- ==============================================================================
-- 🔒 ROW LEVEL SECURITY (RLS) POLICIES (Idempotent)
-- ==============================================================================
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Restaurants & Tables
DROP POLICY IF EXISTS "Public Read Restaurants" ON restaurants;
CREATE POLICY "Public Read Restaurants" ON restaurants FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public Read Tables" ON tables;
CREATE POLICY "Public Read Tables" ON tables FOR SELECT USING (TRUE);

-- Categories & Menu Items (Read + Admin Catalog Management)
DROP POLICY IF EXISTS "Public Read Categories" ON categories;
CREATE POLICY "Public Read Categories" ON categories FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff Manage Categories" ON categories;
CREATE POLICY "Staff Manage Categories" ON categories FOR ALL USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Public Read Menu Items" ON menu_items;
CREATE POLICY "Public Read Menu Items" ON menu_items FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff Manage Menu Items" ON menu_items;
CREATE POLICY "Staff Manage Menu Items" ON menu_items FOR ALL USING (TRUE) WITH CHECK (TRUE);

-- Orders & Order Items
DROP POLICY IF EXISTS "Guests Insert Orders" ON orders;
CREATE POLICY "Guests Insert Orders" ON orders FOR INSERT WITH CHECK (TRUE);
DROP POLICY IF EXISTS "Guests Read Orders" ON orders;
CREATE POLICY "Guests Read Orders" ON orders FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff Update Orders" ON orders;
CREATE POLICY "Staff Update Orders" ON orders FOR UPDATE USING (TRUE);

DROP POLICY IF EXISTS "Guests Insert Order Items" ON order_items;
CREATE POLICY "Guests Insert Order Items" ON order_items FOR INSERT WITH CHECK (TRUE);
DROP POLICY IF EXISTS "Guests Read Order Items" ON order_items;
CREATE POLICY "Guests Read Order Items" ON order_items FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff Update Order Items" ON order_items;
CREATE POLICY "Staff Update Order Items" ON order_items FOR UPDATE USING (TRUE);

-- Service Requests
DROP POLICY IF EXISTS "Guests Insert Service Requests" ON service_requests;
CREATE POLICY "Guests Insert Service Requests" ON service_requests FOR INSERT WITH CHECK (TRUE);
DROP POLICY IF EXISTS "Guests Read Service Requests" ON service_requests;
CREATE POLICY "Guests Read Service Requests" ON service_requests FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff Update Service Requests" ON service_requests;
CREATE POLICY "Staff Update Service Requests" ON service_requests FOR UPDATE USING (TRUE);

-- Table Sessions
DROP POLICY IF EXISTS "Guests Read Table Sessions" ON table_sessions;
CREATE POLICY "Guests Read Table Sessions" ON table_sessions FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Guests Insert Table Sessions" ON table_sessions;
CREATE POLICY "Guests Insert Table Sessions" ON table_sessions FOR INSERT WITH CHECK (TRUE);
DROP POLICY IF EXISTS "Staff Update Table Sessions" ON table_sessions;
CREATE POLICY "Staff Update Table Sessions" ON table_sessions FOR UPDATE USING (TRUE);

-- Bills & Payments
DROP POLICY IF EXISTS "Public Read Bills" ON bills;
CREATE POLICY "Public Read Bills" ON bills FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff Insert Bills" ON bills;
CREATE POLICY "Staff Insert Bills" ON bills FOR INSERT WITH CHECK (TRUE);
DROP POLICY IF EXISTS "Staff Update Bills" ON bills;
CREATE POLICY "Staff Update Bills" ON bills FOR UPDATE USING (TRUE);

DROP POLICY IF EXISTS "Staff Read Payments" ON payments;
CREATE POLICY "Staff Read Payments" ON payments FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff Insert Payments" ON payments;
CREATE POLICY "Staff Insert Payments" ON payments FOR INSERT WITH CHECK (TRUE);

-- Staff PIN verification read
DROP POLICY IF EXISTS "Staff Read Login" ON staff;
CREATE POLICY "Staff Read Login" ON staff FOR SELECT USING (TRUE);

-- Audit logs
DROP POLICY IF EXISTS "Staff Insert Audit Logs" ON audit_logs;
CREATE POLICY "Staff Insert Audit Logs" ON audit_logs FOR INSERT WITH CHECK (TRUE);
DROP POLICY IF EXISTS "Staff Read Audit Logs" ON audit_logs;
CREATE POLICY "Staff Read Audit Logs" ON audit_logs FOR SELECT USING (TRUE);

-- ==============================================================================
-- ⚡ DATABASE FUNCTIONS & STORED PROCEDURES (RPCs)
-- ==============================================================================

-- 1. Atomic Order Creation with Price Freezing & Daily Token Sequence (K-101, K-102...)
CREATE OR REPLACE FUNCTION rpc_place_order(
    p_session_id UUID,
    p_items JSONB -- Array of { item_id, quantity, notes }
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
    -- Calculate next order sequence for today
    SELECT COALESCE(MAX(order_token_seq), 100) + 1 INTO v_daily_seq
    FROM orders
    WHERE created_at >= CURRENT_DATE;

    -- Create order header
    INSERT INTO orders (session_id, order_token_seq)
    VALUES (p_session_id, v_daily_seq)
    RETURNING id INTO v_order_id;

    -- Insert each item with frozen price snapshots
    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(item_id UUID, quantity INT, notes TEXT)
    LOOP
        SELECT name, price_paise, tax_percent INTO v_menu_item
        FROM menu_items
        WHERE id = v_item.item_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Menu item % not found', v_item.item_id;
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

-- 2. Finite State Machine Order Item Transition with Cancellation Safeguards
CREATE OR REPLACE FUNCTION rpc_update_order_item_status(
    p_item_id UUID,
    p_new_status TEXT,
    p_staff_id UUID DEFAULT NULL,
    p_cancel_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_status TEXT;
    v_order_id UUID;
BEGIN
    SELECT status, order_id INTO v_current_status, v_order_id
    FROM order_items
    WHERE id = p_item_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order item % not found', p_item_id;
    END IF;

    -- Validation Rules
    IF p_new_status = 'CANCELLED' THEN
        IF v_current_status IN ('COOKING', 'READY', 'SERVED') THEN
            IF p_staff_id IS NULL THEN
                RAISE EXCEPTION 'Cannot cancel item once cooking has begun without manager/staff PIN authorization';
            END IF;
            -- Log forced cancellation to audit_logs
            INSERT INTO audit_logs (staff_id, action, details)
            VALUES (
                p_staff_id,
                'ITEM_CANCELLED_LATE',
                jsonb_build_object('item_id', p_item_id, 'previous_status', v_current_status, 'reason', p_cancel_reason)
            );
        END IF;
    ELSIF v_current_status = 'PLACED' AND p_new_status NOT IN ('ACCEPTED', 'COOKING', 'CANCELLED') THEN
        RAISE EXCEPTION 'Invalid transition from PLACED to %', p_new_status;
    ELSIF v_current_status = 'ACCEPTED' AND p_new_status NOT IN ('COOKING', 'CANCELLED') THEN
        RAISE EXCEPTION 'Invalid transition from ACCEPTED to %', p_new_status;
    ELSIF v_current_status = 'COOKING' AND p_new_status NOT IN ('READY', 'CANCELLED') THEN
        RAISE EXCEPTION 'Invalid transition from COOKING to %', p_new_status;
    ELSIF v_current_status = 'READY' AND p_new_status NOT IN ('SERVED', 'CANCELLED') THEN
        RAISE EXCEPTION 'Invalid transition from READY to %', p_new_status;
    END IF;

    UPDATE order_items
    SET status = p_new_status,
        cancelled_reason = p_cancel_reason,
        updated_at = NOW()
    WHERE id = p_item_id;

    RETURN jsonb_build_object('success', TRUE, 'item_id', p_item_id, 'new_status', p_new_status);
END;
$$;

-- 3. Bill Settlement with Staff Verification & Session Closure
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
    v_session_id UUID;
    v_table_id UUID;
BEGIN
    -- Verify Staff PIN
    SELECT id, name, role INTO v_staff
    FROM staff
    WHERE pin_code = p_staff_pin;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid Staff PIN code';
    END IF;

    -- Fetch Bill
    SELECT id, session_id, total_amount_paise, status INTO v_bill
    FROM bills
    WHERE id = p_bill_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bill % not found', p_bill_id;
    END IF;

    IF v_bill.status = 'PAID' THEN
        RAISE EXCEPTION 'Bill % is already settled and paid', p_bill_id;
    END IF;

    -- Update Bill to PAID
    UPDATE bills
    SET status = 'PAID'
    WHERE id = p_bill_id;

    -- Insert Payment Record
    INSERT INTO payments (bill_id, amount_paise, payment_method, verified_by_staff_id)
    VALUES (p_bill_id, v_bill.total_amount_paise, p_payment_method, v_staff.id);

    -- Close Table Session
    UPDATE table_sessions
    SET status = 'CLOSED',
        closed_at = NOW()
    WHERE id = v_bill.session_id
    RETURNING table_id INTO v_table_id;

    -- Log to Audit Logs
    INSERT INTO audit_logs (staff_id, action, details)
    VALUES (
        v_staff.id,
        'BILL_SETTLED',
        jsonb_build_object('bill_id', p_bill_id, 'amount_paise', v_bill.total_amount_paise, 'method', p_payment_method)
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'bill_id', p_bill_id,
        'amount_paise', v_bill.total_amount_paise,
        'verified_by', v_staff.name,
        'status', 'PAID'
    );
END;
$$;

-- 4. Bill Generation Engine (Sequential GST Invoice + Voluntary CCPA Service Charge)
CREATE OR REPLACE FUNCTION rpc_create_bill(
    p_session_id UUID,
    p_apply_service_charge BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_existing_bill RECORD;
    v_subtotal_paise INT := 0;
    v_tax_paise INT := 0;
    v_service_percent INT := 0;
    v_service_charge_paise INT := 0;
    v_total_paise INT := 0;
    v_invoice_seq INT;
    v_invoice_number TEXT;
    v_bill_id UUID;
BEGIN
    -- Calculate fresh totals from all non-cancelled order items in this session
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

    -- Fetch voluntary service charge percentage from restaurant config
    IF p_apply_service_charge THEN
        SELECT COALESCE(r.service_charge_percent, 5)
        INTO v_service_percent
        FROM table_sessions ts
        JOIN tables t ON t.id = ts.table_id
        JOIN restaurants r ON r.id = t.restaurant_id
        WHERE ts.id = p_session_id;

        v_service_charge_paise := ROUND((v_subtotal_paise * COALESCE(v_service_percent, 5))::NUMERIC / 100)::INT;
    END IF;

    v_total_paise := v_subtotal_paise + v_tax_paise + v_service_charge_paise;

    -- Reuse existing UNPAID bill for this session if present, otherwise create sequential invoice
    SELECT id, invoice_number INTO v_existing_bill
    FROM bills
    WHERE session_id = p_session_id AND status = 'UNPAID'
    ORDER BY created_at DESC
    LIMIT 1;

    IF FOUND THEN
        UPDATE bills
        SET subtotal_paise = v_subtotal_paise,
            tax_amount_paise = v_tax_paise,
            service_charge_paise = v_service_charge_paise,
            total_amount_paise = v_total_paise
        WHERE id = v_existing_bill.id;

        v_bill_id := v_existing_bill.id;
        v_invoice_number := v_existing_bill.invoice_number;
    ELSE
        SELECT COUNT(*) + 1 INTO v_invoice_seq FROM bills;
        v_invoice_number := 'INV-' || TO_CHAR(NOW(), 'YYYYMM') || '-' || LPAD(v_invoice_seq::TEXT, 4, '0');

        INSERT INTO bills (
            session_id,
            invoice_number,
            subtotal_paise,
            tax_amount_paise,
            service_charge_paise,
            total_amount_paise,
            status
        ) VALUES (
            p_session_id,
            v_invoice_number,
            v_subtotal_paise,
            v_tax_paise,
            v_service_charge_paise,
            v_total_paise,
            'UNPAID'
        )
        RETURNING id INTO v_bill_id;
    END IF;

    RETURN jsonb_build_object(
        'bill_id', v_bill_id,
        'invoice_number', v_invoice_number,
        'subtotal_paise', v_subtotal_paise,
        'tax_amount_paise', v_tax_paise,
        'service_charge_paise', v_service_charge_paise,
        'total_amount_paise', v_total_paise,
        'status', 'UNPAID'
    );
END;
$$;

-- 5. Staff Terminal PIN Verification RPC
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
    WHERE pin_code = p_pin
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

