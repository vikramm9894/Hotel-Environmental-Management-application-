-- ==============================================================================
-- HEMA Production Phase P3 Migration (Idempotent)
-- Adds restaurant branding/UPI/Wi-Fi columns & RPC helper for hashed staff PINs
-- ==============================================================================

ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS upi_id TEXT DEFAULT 'hema.bistro@icici';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS wifi_ssid TEXT DEFAULT 'HEMA_GUEST';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS wifi_password TEXT DEFAULT 'welcomehema';

-- Rename seeded demo restaurant to Mirchi Pure Veg (only if still default demo name)
UPDATE restaurants
SET name = 'Mirchi Pure Veg',
    address = 'Pure Veg Family Restaurant'
WHERE name = 'Spice Garden Bistro';

-- Allow Admin Settings updates during anon/prototype mode (tighten with service_role at public launch)
DROP POLICY IF EXISTS "Staff Update Restaurants" ON restaurants;
CREATE POLICY "Staff Update Restaurants" ON restaurants FOR UPDATE USING (TRUE) WITH CHECK (TRUE);

-- Helper RPC to create/update staff with bcrypt-hashed PIN (requires pgcrypto from P1)
CREATE OR REPLACE FUNCTION rpc_upsert_staff(
    p_name TEXT,
    p_role TEXT,
    p_pin TEXT,
    p_restaurant_id UUID DEFAULT '00000000-0000-0000-0000-000000000001'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_id UUID;
BEGIN
    IF p_role NOT IN ('ADMIN', 'CASHIER', 'WAITER', 'KITCHEN') THEN
        RAISE EXCEPTION 'Invalid staff role: %', p_role;
    END IF;
    IF p_pin !~ '^\d{4}$' THEN
        RAISE EXCEPTION 'PIN must be exactly 4 numeric digits';
    END IF;

    INSERT INTO staff (restaurant_id, name, role, pin_code, pin_hash, is_active)
    VALUES (p_restaurant_id, TRIM(p_name), p_role, p_pin, crypt(p_pin, gen_salt('bf')), TRUE)
    RETURNING id INTO v_id;

    RETURN jsonb_build_object('id', v_id, 'name', TRIM(p_name), 'role', p_role, 'is_active', TRUE);
END;
$$;
