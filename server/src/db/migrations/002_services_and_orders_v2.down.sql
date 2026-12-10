-- Rollback 002: hapus hanya kolom ekspansi v2 & index baru (preserve tabel & data v1)
DROP INDEX IF EXISTS idx_orders_mitra_status;
DROP INDEX IF EXISTS idx_orders_dropoff_district;

ALTER TABLE orders DROP COLUMN IF EXISTS custom_service_notes;
ALTER TABLE orders DROP COLUMN IF EXISTS mitra_adjustment_notes;
ALTER TABLE orders DROP COLUMN IF EXISTS items_reimbursement_amount;
ALTER TABLE orders DROP COLUMN IF EXISTS mitra_predicted_price;
ALTER TABLE orders DROP COLUMN IF EXISTS dropoff_district;
ALTER TABLE orders DROP COLUMN IF EXISTS pickup_district;
ALTER TABLE orders DROP COLUMN IF EXISTS approved_by;
ALTER TABLE orders DROP COLUMN IF EXISTS mitra_id;
ALTER TABLE orders DROP COLUMN IF EXISTS service_id;
