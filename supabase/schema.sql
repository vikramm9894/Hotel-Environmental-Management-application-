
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
    type TEXT CHECK (type IN ('CALL_WAITER', 'WATER', 'BILL', 'CUTLERY')) NOT NULL,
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
-- 📡 SUPABASE REALTIME ENABLEMENT
-- Enables instant live event broadcasts for KDS and Waiter screens
-- ==============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
ALTER PUBLICATION supabase_realtime ADD TABLE order_items;
ALTER PUBLICATION supabase_realtime ADD TABLE service_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE table_sessions;

-- ==============================================================================
-- 🔒 ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;

-- Allow public read of active restaurants, tables, categories & available menu items
CREATE POLICY "Public Read Restaurants" ON restaurants FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Public Read Tables" ON tables FOR SELECT USING (TRUE);
CREATE POLICY "Public Read Categories" ON categories FOR SELECT USING (TRUE);
CREATE POLICY "Public Read Menu Items" ON menu_items FOR SELECT USING (is_available = TRUE);

-- Allow public insert/read of orders and service requests for dining guests
CREATE POLICY "Guests Insert Orders" ON orders FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Guests Read Orders" ON orders FOR SELECT USING (TRUE);
CREATE POLICY "Guests Insert Order Items" ON order_items FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Guests Read Order Items" ON order_items FOR SELECT USING (TRUE);
CREATE POLICY "Guests Insert Service Requests" ON service_requests FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Guests Read Service Requests" ON service_requests FOR SELECT USING (TRUE);
