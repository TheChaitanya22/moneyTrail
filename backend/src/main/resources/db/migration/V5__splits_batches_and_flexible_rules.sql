-- =============================================================================
-- V5__splits_batches_and_flexible_rules.sql:
-- 1. Import batch date coverage tracking (for History & Undo)
-- 2. Friend splits & reimbursement tracking on transactions
-- 3. Multi-condition flexible categorization rules (account, direction, mode,
--    amount range, field-specific conditions, and auto-reimbursement flag)
-- =============================================================================

-- 1. Import Batches: record min/max transaction date covered by each upload
ALTER TABLE import_batches
    ADD COLUMN IF NOT EXISTS start_date DATE,
    ADD COLUMN IF NOT EXISTS end_date DATE;

-- 2. Transactions: Friend Splits & Reimbursements
ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS personal_share_amount NUMERIC(14,2),
    ADD COLUMN IF NOT EXISTS is_reimbursement BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS reimburses_transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_reimburses ON transactions(reimburses_transaction_id);
CREATE INDEX IF NOT EXISTS idx_transactions_import_batch ON transactions(import_batch_id);

-- 3. Categorization Rules: flexible scope filters + compound conditions JSON
ALTER TABLE categorization_rules
    ADD COLUMN IF NOT EXISTS rule_name VARCHAR(120),
    ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS direction VARCHAR(10),
    ADD COLUMN IF NOT EXISTS payment_mode VARCHAR(20),
    ADD COLUMN IF NOT EXISTS min_amount NUMERIC(14,2),
    ADD COLUMN IF NOT EXISTS max_amount NUMERIC(14,2),
    ADD COLUMN IF NOT EXISTS condition_logic VARCHAR(10) NOT NULL DEFAULT 'ALL',
    ADD COLUMN IF NOT EXISTS conditions_json TEXT,
    ADD COLUMN IF NOT EXISTS mark_as_reimbursement BOOLEAN NOT NULL DEFAULT FALSE;
