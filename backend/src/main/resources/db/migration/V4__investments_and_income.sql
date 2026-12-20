-- =============================================================================
-- V4__investments_and_income.sql:
-- Separates Investments/Trading/IPOs and Income/Salary from Living Expenses
-- =============================================================================

-- 1. Investments Parent Category & Subcategories
INSERT INTO categories (name, color, icon, is_system)
VALUES ('Investments', '#0F766E', 'TrendingUp', true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Mutual Funds & SIPs', '#0D9488', 'PieChart', true, id FROM categories WHERE name = 'Investments'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Stocks & Trading', '#0F766E', 'CandlestickChart', true, id FROM categories WHERE name = 'Investments'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'IPO / ASBA', '#115E59', 'Landmark', true, id FROM categories WHERE name = 'Investments'
ON CONFLICT (name) DO NOTHING;

-- 2. Income Parent Category & Subcategories
INSERT INTO categories (name, color, icon, is_system)
VALUES ('Income', '#15803D', 'Wallet', true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Salary', '#15803D', 'Briefcase', true, id FROM categories WHERE name = 'Income'
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, color, icon, is_system, parent_id)
SELECT 'Refunds & Cashback', '#16A34A', 'RotateCcw', true, id FROM categories WHERE name = 'Income'
ON CONFLICT (name) DO NOTHING;

-- 3. Seed Starter Indian Broker, IPO, and Salary Rules (Idempotent)
INSERT INTO categorization_rules (priority, match_type, match_pattern, target_category_id, payee_label, is_active)
SELECT 20, 'KEYWORD_CONTAINS', 'zerodha', id, 'Zerodha', true
FROM categories WHERE name = 'Stocks & Trading'
AND NOT EXISTS (SELECT 1 FROM categorization_rules WHERE LOWER(match_pattern) = 'zerodha');

INSERT INTO categorization_rules (priority, match_type, match_pattern, target_category_id, payee_label, is_active)
SELECT 20, 'KEYWORD_CONTAINS', 'groww', id, 'Groww', true
FROM categories WHERE name = 'Stocks & Trading'
AND NOT EXISTS (SELECT 1 FROM categorization_rules WHERE LOWER(match_pattern) = 'groww');

INSERT INTO categorization_rules (priority, match_type, match_pattern, target_category_id, payee_label, is_active)
SELECT 20, 'KEYWORD_CONTAINS', 'iccl', id, 'Indian Clearing Corp (ICCL)', true
FROM categories WHERE name = 'Stocks & Trading'
AND NOT EXISTS (SELECT 1 FROM categorization_rules WHERE LOWER(match_pattern) = 'iccl');

INSERT INTO categorization_rules (priority, match_type, match_pattern, target_category_id, payee_label, is_active)
SELECT 15, 'KEYWORD_CONTAINS', 'asba', id, 'IPO ASBA', true
FROM categories WHERE name = 'IPO / ASBA'
AND NOT EXISTS (SELECT 1 FROM categorization_rules WHERE LOWER(match_pattern) = 'asba');

INSERT INTO categorization_rules (priority, match_type, match_pattern, target_category_id, payee_label, is_active)
SELECT 15, 'KEYWORD_CONTAINS', 'bse ipo', id, 'BSE IPO', true
FROM categories WHERE name = 'IPO / ASBA'
AND NOT EXISTS (SELECT 1 FROM categorization_rules WHERE LOWER(match_pattern) = 'bse ipo');

INSERT INTO categorization_rules (priority, match_type, match_pattern, target_category_id, payee_label, is_active)
SELECT 15, 'KEYWORD_CONTAINS', 'bse star mf', id, 'Mutual Fund SIP', true
FROM categories WHERE name = 'Mutual Funds & SIPs'
AND NOT EXISTS (SELECT 1 FROM categorization_rules WHERE LOWER(match_pattern) = 'bse star mf');

INSERT INTO categorization_rules (priority, match_type, match_pattern, target_category_id, payee_label, is_active)
SELECT 10, 'KEYWORD_CONTAINS', 'cms/', id, 'Salary Credit', true
FROM categories WHERE name = 'Salary'
AND NOT EXISTS (SELECT 1 FROM categorization_rules WHERE LOWER(match_pattern) = 'cms/');
