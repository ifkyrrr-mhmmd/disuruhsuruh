-- no-transaction
-- 001: PostgreSQL ENUM types, tabel users (ADMIN & MITRA), dan authentications (Refresh Token)

DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('ADMIN', 'MITRA');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE service_category AS ENUM (
        'antar_barang',
        'titip_beli',
        'bersih_rumah',
        'cleaning_rumah',
        'cleaning_tandon',
        'layanan_lainnya'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TYPE service_category ADD VALUE IF NOT EXISTS 'cleaning_rumah';
ALTER TYPE service_category ADD VALUE IF NOT EXISTS 'cleaning_tandon';
ALTER TYPE service_category ADD VALUE IF NOT EXISTS 'layanan_lainnya';

DO $$ BEGIN
    CREATE TYPE order_detail_phase AS ENUM ('initial', 'actual');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE order_status AS ENUM (
        'PENDING_REVIEW',
        'AWAITING_PAYMENT',
        'CONFIRMED',
        'EXPIRED',
        'PAYMENT_CONFIRMED',
        'MITRA_ASSIGNED',
        'IN_PROGRESS',
        'AWAITING_FINAL_PRICE',
        'COMPLETED',
        'CANCELLED_BY_USER',
        'CANCELLED_BY_ADMIN',
        'REFUND_REQUESTED',
        'REFUNDED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'CONFIRMED';
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'EXPIRED';
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'AWAITING_FINAL_PRICE';

DO $$ BEGIN
    CREATE TYPE payment_method_type AS ENUM ('COD', 'QRIS_DIGITAL');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_status_type AS ENUM ('UNPAID', 'PAID', 'EXPIRED', 'REFUNDED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TYPE payment_status_type ADD VALUE IF NOT EXISTS 'EXPIRED';

DO $$ BEGIN
    CREATE TYPE samarinda_district AS ENUM (
        'Loa Janan Ilir',
        'Palaran',
        'Samarinda Ilir',
        'Samarinda Kota',
        'Samarinda Seberang',
        'Samarinda Ulu',
        'Samarinda Utara',
        'Sambutan',
        'Sungai Kunjang',
        'Sungai Pinang'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role user_role NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS authentications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_user_id ON authentications(user_id);
