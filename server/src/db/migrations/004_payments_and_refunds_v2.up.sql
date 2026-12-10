-- 004: Tabel payments & ekspansi compatibility-safe tabel refunds

CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    method payment_method_type NOT NULL DEFAULT 'COD',
    status payment_status_type NOT NULL DEFAULT 'UNPAID',
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    qris_qr_url TEXT,
    midtrans_transaction_id VARCHAR(100) UNIQUE,
    expires_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    bank_name VARCHAR(50) NOT NULL,
    account_number TEXT NOT NULL,
    account_holder_name TEXT NOT NULL,
    refund_amount NUMERIC(12, 2) NOT NULL,
    reason TEXT NOT NULL DEFAULT 'Permintaan pengembalian dana',
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    transfer_receipt_url TEXT,
    processed_by VARCHAR(50),
    processed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

ALTER TABLE refunds ADD COLUMN IF NOT EXISTS processed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE refunds ALTER COLUMN account_number TYPE TEXT;
ALTER TABLE refunds ALTER COLUMN account_holder_name TYPE TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_refunds_order_unique ON refunds(order_id);
