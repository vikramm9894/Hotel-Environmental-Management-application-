-- ==============================================================================
-- 🍽️ HEMA - Seed Data for Supabase
-- Run this script AFTER schema.sql in Supabase SQL Editor
-- ==============================================================================

-- 1. Insert Restaurant
INSERT INTO restaurants (id, name, address, gstin, service_charge_percent)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Spice Garden Bistro',
    'Sector 18, Commercial Hub, New Delhi',
    '07AAAAA0000A1Z5',
    5
) ON CONFLICT (id) DO NOTHING;

-- 2. Insert Staff Members (Default PINs)
INSERT INTO staff (restaurant_id, name, role, pin_code) VALUES
('00000000-0000-0000-0000-000000000001', 'Rajesh Manager', 'ADMIN', '1234'),
('00000000-0000-0000-0000-000000000001', 'Walter Floor', 'WAITER', '5678'),
('00000000-0000-0000-0000-000000000001', 'Chef Sanjeev', 'KITCHEN', '9012');

-- 3. Insert Tables 1 to 10
INSERT INTO tables (restaurant_id, table_number, capacity, qr_token) VALUES
('00000000-0000-0000-0000-000000000001', 1, 4, 'tbl-token-1'),
('00000000-0000-0000-0000-000000000001', 2, 4, 'tbl-token-2'),
('00000000-0000-0000-0000-000000000001', 3, 2, 'tbl-token-3'),
('00000000-0000-0000-0000-000000000001', 4, 6, 'tbl-token-4'),
('00000000-0000-0000-0000-000000000001', 5, 4, 'tbl-token-5'),
('00000000-0000-0000-0000-000000000001', 6, 2, 'tbl-token-6'),
('00000000-0000-0000-0000-000000000001', 7, 4, 'tbl-token-7'),
('00000000-0000-0000-0000-000000000001', 8, 8, 'tbl-token-8'),
('00000000-0000-0000-0000-000000000001', 9, 4, 'tbl-token-9'),
('00000000-0000-0000-0000-000000000001', 10, 4, 'tbl-token-10')
ON CONFLICT (restaurant_id, table_number) DO NOTHING;

-- 4. Insert Categories
INSERT INTO categories (id, restaurant_id, name, icon, sort_order) VALUES
('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Starters', '🍢', 1),
('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Main Course - Indian', '🍛', 2),
('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'Chinese Cuisine', '🥡', 3),
('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'Breads & Rice', '🫓', 4),
('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', 'Beverages', '🥤', 5)
ON CONFLICT (id) DO NOTHING;

-- 5. Insert Dishes in Integer Paise (e.g. ₹240 = 24000 paise)
INSERT INTO menu_items (category_id, name, description, price_paise, is_veg, is_available, badge, prep_time_minutes, image_url) VALUES
('10000000-0000-0000-0000-000000000001', 'Paneer Tikka', 'Fresh cottage cheese marinated in spiced curd, charred in tandoor.', 24000, true, true, 'Bestseller', 15, 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?w=500&auto=format&fit=crop&q=60'),
('10000000-0000-0000-0000-000000000001', 'Honey Chili Potato', 'Crispy fried potatoes tossed in sweet & spicy honey garlic glaze.', 18000, true, true, NULL, 12, 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=500&auto=format&fit=crop&q=60'),
('10000000-0000-0000-0000-000000000002', 'Paneer Butter Masala', 'Soft paneer cubes simmered in a rich, buttery tomato cashew gravy.', 28000, true, true, 'Chef Special', 20, 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=500&auto=format&fit=crop&q=60'),
('10000000-0000-0000-0000-000000000002', 'Butter Chicken', 'Tender roasted chicken tikka cooked in velvety spiced makhani cream sauce.', 34000, false, true, 'Must Try', 20, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=500&auto=format&fit=crop&q=60'),
('10000000-0000-0000-0000-000000000002', 'Dal Makhani', 'Slow cooked black lentils and kidney beans enriched with white butter and cream.', 22000, true, true, NULL, 15, 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60'),
('10000000-0000-0000-0000-000000000003', 'Veg Manchurian Dry', 'Crispy vegetable balls tossed in fragrant soy, ginger and chili sauce.', 19000, true, true, NULL, 15, 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500&auto=format&fit=crop&q=60'),
('10000000-0000-0000-0000-000000000003', 'Chili Paneer Gravy', 'Cottage cheese cubes with bell peppers and onions in dark soy sauce.', 23000, true, true, NULL, 15, 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=500&auto=format&fit=crop&q=60'),
('10000000-0000-0000-0000-000000000004', 'Butter Naan', 'Tandoor-baked leavened flatbread brushed with melted salted butter.', 4000, true, true, NULL, 5, NULL),
('10000000-0000-0000-0000-000000000004', 'Garlic Naan', 'Crispy tandoori flatbread infused with roasted minced garlic and coriander.', 5000, true, true, NULL, 5, NULL),
('10000000-0000-0000-0000-000000000005', 'Fresh Lime Soda', 'Chilled sparkling soda with freshly squeezed lime, mint, and rock salt.', 7000, true, true, NULL, 5, NULL);
