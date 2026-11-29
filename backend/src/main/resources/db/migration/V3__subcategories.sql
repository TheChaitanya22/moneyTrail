-- =============================================================================
-- V3__subcategories.sql: Hierarchical parent/child categories for MoneyTrail
-- Enables breakdowns like Food -> Food Delivery / Street Food & Chai / Dine Out
-- =============================================================================

ALTER TABLE categories
    ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES categories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON categories(parent_id);

-- Food Subcategories
INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Food Delivery', '#EA580C', 'Bike', true, id FROM categories WHERE name = 'Food'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Street Food & Chai', '#D97706', 'Coffee', true, id FROM categories WHERE name = 'Food'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Dine Out & Cafes', '#C2410C', 'UtensilsCrossed', true, id FROM categories WHERE name = 'Food'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Desserts & Bakery', '#F59E0B', 'Cake', true, id FROM categories WHERE name = 'Food'
ON CONFLICT (name) DO NOTHING;

-- Travel Subcategories
INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Petrol & Fuel', '#0284C7', 'Fuel', true, id FROM categories WHERE name = 'Travel'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Cabs & Auto', '#06B6D4', 'Car', true, id FROM categories WHERE name = 'Travel'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Transit & Trips', '#0369A1', 'Train', true, id FROM categories WHERE name = 'Travel'
ON CONFLICT (name) DO NOTHING;

-- Shopping Subcategories
INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Clothing & Apparel', '#8B5CF6', 'Shirt', true, id FROM categories WHERE name = 'Shopping'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Electronics & Gadgets', '#7C3AED', 'Laptop', true, id FROM categories WHERE name = 'Shopping'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Everyday Orders', '#6D28D9', 'Package', true, id FROM categories WHERE name = 'Shopping'
ON CONFLICT (name) DO NOTHING;

-- Bills Subcategories
INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Mobile & Internet', '#EF4444', 'Wifi', true, id FROM categories WHERE name = 'Bills'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Electricity & Utilities', '#DC2626', 'Zap', true, id FROM categories WHERE name = 'Bills'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Subscriptions', '#B91C1C', 'Repeat', true, id FROM categories WHERE name = 'Bills'
ON CONFLICT (name) DO NOTHING;
