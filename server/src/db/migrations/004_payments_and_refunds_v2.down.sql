-- Rollback 004: hapus tabel payments dan kolom ekspansi refunds v2
ALTER TABLE refunds DROP COLUMN IF EXISTS processed_by_user_id;
DROP INDEX IF EXISTS idx_payments_order_id;
DROP TABLE IF EXISTS payments;
