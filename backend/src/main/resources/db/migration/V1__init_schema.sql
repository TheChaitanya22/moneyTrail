-- =============================================================================
-- V1__init_schema.sql: Initial database schema for MoneyTrail
-- UUID primary keys ensure collision-free scaling and easy local-to-server migration.
-- =============================================================================

-- 1. Accounts Table
CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    account_number_last4 VARCHAR(4) NOT NULL,
    account_type VARCHAR(20) NOT NULL, -- SAVINGS, CURRENT, CREDIT_CARD
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Account Statement Mappings Table
CREATE TABLE account_statement_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
    date_column VARCHAR(100) NOT NULL,
    date_format VARCHAR(50) NOT NULL, -- e.g. "dd/MM/yyyy", "dd-MM-yyyy"
    description_column VARCHAR(100) NOT NULL,
    debit_column VARCHAR(100),
    credit_column VARCHAR(100),
    amount_column VARCHAR(100),
    type_column VARCHAR(100),         -- CR/DR indicator column if single amount column
    balance_column VARCHAR(100),
    has_header BOOLEAN NOT NULL DEFAULT TRUE,
    skip_rows INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Categories Table
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    color VARCHAR(7) NOT NULL,        -- Hex code e.g. #3B82F6
    icon VARCHAR(50) NOT NULL,         -- Lucide icon name e.g. 'Coffee', 'ShoppingBag'
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Import Batches Table
CREATE TABLE import_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    total_rows INT NOT NULL DEFAULT 0,
    imported_rows INT NOT NULL DEFAULT 0,
    duplicate_rows INT NOT NULL DEFAULT 0,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Transactions Table
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    import_batch_id UUID REFERENCES import_batches(id) ON DELETE SET NULL,
    transaction_date DATE NOT NULL,
    value_date DATE,
    raw_description TEXT NOT NULL,
    clean_description TEXT,
    amount NUMERIC(14,2) NOT NULL,
    direction VARCHAR(10) NOT NULL,    -- DEBIT, CREDIT
    balance_after NUMERIC(14,2),
    payment_mode VARCHAR(20) NOT NULL,  -- UPI, CARD, ATM, TRANSFER, OTHER
    upi_ref_number VARCHAR(50),        -- 12-digit RRN or reference
    payee_vpa VARCHAR(120),            -- e.g. merchant@okhdfcbank
    payee_name VARCHAR(150),           -- Extracted clean payee / merchant
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    user_notes TEXT,
    is_categorized BOOLEAN NOT NULL DEFAULT FALSE,
    dedupe_hash VARCHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_transactions_account_date ON transactions(account_id, transaction_date DESC);
CREATE INDEX idx_transactions_category ON transactions(category_id);
CREATE INDEX idx_transactions_payee_vpa ON transactions(payee_vpa);
CREATE INDEX idx_transactions_dedupe_hash ON transactions(dedupe_hash);

-- 6. Categorization Rules Table
CREATE TABLE categorization_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    priority INT NOT NULL DEFAULT 100,  -- Ascending: 1 is checked before 10
    match_type VARCHAR(30) NOT NULL,    -- EXACT_VPA, VPA_CONTAINS, KEYWORD_CONTAINS, REGEX
    match_pattern VARCHAR(255) NOT NULL,
    target_category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    payee_label VARCHAR(150),           -- Friendly display name (e.g. "Swiggy", "Zepto")
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_rules_priority ON categorization_rules(priority ASC);

