-- 002: Tabel services & ekspansi compatibility-safe tabel orders v2

CREATE TABLE IF NOT EXISTS services (
    id SERIAL PRIMARY KEY,
    category service_category NOT NULL UNIQUE,
    title VARCHAR(100) NOT NULL,
    base_fare NUMERIC(10, 2) NOT NULL DEFAULT 8000.00,
    base_distance_km NUMERIC(5, 2) NOT NULL DEFAULT 2.00,
    per_km_rate NUMERIC(10, 2) NOT NULL DEFAULT 3000.00,
    hourly_rate NUMERIC(10, 2) DEFAULT 60000.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nano_id VARCHAR(16) NOT NULL UNIQUE,
    service_type service_category NOT NULL,
    service_id INT REFERENCES services(id),
    mitra_id UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    pickup_address TEXT,
    dropoff_address TEXT NOT NULL,
    pickup_district samarinda_district,
    dropoff_district samarinda_district,
    pickup_lat DOUBLE PRECISION,
    pickup_lng DOUBLE PRECISION,
    dropoff_lat DOUBLE PRECISION NOT NULL,
    dropoff_lng DOUBLE PRECISION NOT NULL,
    distance_km NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    dynamic_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    initial_estimated_price NUMERIC(12, 2) NOT NULL,
    mitra_predicted_price NUMERIC(12, 2),
    final_price NUMERIC(12, 2) NOT NULL,
    items_reimbursement_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    mitra_adjustment_notes TEXT,
    price_override_reason TEXT,
    custom_service_notes TEXT,
    predicted_duration_minutes INT DEFAULT 20,
    payment_method payment_method_type NOT NULL DEFAULT 'COD',
    payment_status payment_status_type NOT NULL DEFAULT 'UNPAID',
    payment_expiry_at TIMESTAMPTZ,
    payment_transaction_id VARCHAR(100),
    qris_qr_url TEXT,
    status order_status NOT NULL DEFAULT 'PENDING_REVIEW',
    assigned_mitra_name VARCHAR(100),
    assigned_mitra_phone VARCHAR(20),
    proof_image_url TEXT,
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ekspansi kolom v2 secara aman bagi database v1 yang sudah berjalan
ALTER TABLE orders ADD COLUMN IF NOT EXISTS service_id INT REFERENCES services(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS mitra_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pickup_district samarinda_district;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS dropoff_district samarinda_district;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS mitra_predicted_price NUMERIC(12, 2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS items_reimbursement_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS mitra_adjustment_notes TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS custom_service_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_nano_id ON orders(nano_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_mitra_status ON orders(mitra_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_dropoff_district ON orders(dropoff_district);
