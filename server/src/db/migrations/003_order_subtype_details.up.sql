-- 003: 4 Tabel Detail Layanan (Class Table Inheritance + phase 'initial' | 'actual')

CREATE TABLE IF NOT EXISTS order_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    phase order_detail_phase NOT NULL DEFAULT 'initial',
    vehicle_type VARCHAR(16) NOT NULL CHECK (vehicle_type IN ('motor', 'mobil')),
    additional_stops INT NOT NULL DEFAULT 0 CHECK (additional_stops BETWEEN 0 AND 3),
    stop_notes TEXT,
    urgency_level VARCHAR(16) NOT NULL DEFAULT 'normal' CHECK (urgency_level IN ('normal', 'urgent')),
    item_condition VARCHAR(24) NOT NULL DEFAULT 'standard',
    is_night_order BOOLEAN NOT NULL DEFAULT FALSE,
    item_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (order_id, phase)
);

CREATE TABLE IF NOT EXISTS order_shoppings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    phase order_detail_phase NOT NULL DEFAULT 'initial',
    shopping_location VARCHAR(64) NOT NULL,
    item_count INT NOT NULL CHECK (item_count >= 1),
    store_count INT NOT NULL DEFAULT 1 CHECK (store_count >= 1),
    difficulty_item VARCHAR(32) NOT NULL DEFAULT 'sederhana',
    difficulty_level VARCHAR(24) NOT NULL DEFAULT 'sederhana' CHECK (difficulty_level IN ('sederhana', 'kompleks')),
    shopping_list TEXT NOT NULL,
    estimated_items_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (order_id, phase)
);

CREATE TABLE IF NOT EXISTS order_house_cleanings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    phase order_detail_phase NOT NULL DEFAULT 'initial',
    dirt_level VARCHAR(32) NOT NULL CHECK (dirt_level IN ('light cleaning', 'general cleaning', 'heavy cleaning')),
    worker_count INT NOT NULL DEFAULT 1 CHECK (worker_count BETWEEN 1 AND 3),
    duration_hours NUMERIC(4, 1) NOT NULL CHECK (duration_hours >= 2.0),
    property_type VARCHAR(24) NOT NULL DEFAULT 'kos',
    cleaner_gender_preference VARCHAR(16) NOT NULL DEFAULT 'bebas',
    cleaning_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (order_id, phase)
);

CREATE TABLE IF NOT EXISTS order_tank_cleanings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    phase order_detail_phase NOT NULL DEFAULT 'initial',
    tank_count INT NOT NULL DEFAULT 1 CHECK (tank_count >= 1),
    tank_capacity_label VARCHAR(32) NOT NULL DEFAULT '1000L',
    tank_position VARCHAR(24) NOT NULL DEFAULT 'bawah',
    dirt_level VARCHAR(32) NOT NULL DEFAULT 'sedang',
    cleaning_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (order_id, phase)
);
