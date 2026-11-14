-- =============================================================================
-- V2__seed_categories.sql: Default categories for MoneyTrail
-- =============================================================================

INSERT INTO categories (name, color, icon, is_system) VALUES
    ('Food', '#F97316', 'Utensils', true),
    ('Groceries', '#10B981', 'ShoppingBag', true),
    ('Travel', '#06B6D4', 'Plane', true),
    ('Shopping', '#8B5CF6', 'ShoppingBag', true),
    ('Bills', '#EF4444', 'Receipt', true),
    ('Rent', '#6366F1', 'Home', true),
    ('Entertainment', '#EC4899', 'Film', true),
    ('Health', '#14B8A6', 'HeartPulse', true),
    ('Transfers', '#64748B', 'ArrowLeftRight', true),
    ('Cash', '#84CC16', 'Banknote', true),
    ('Other', '#94A3B8', 'HelpCircle', true)
ON CONFLICT (name) DO NOTHING;

