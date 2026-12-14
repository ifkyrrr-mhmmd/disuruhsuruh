-- Satu penilaian per pesanan. users.rating menyimpan rata-rata bintang Mitra.
CREATE TABLE IF NOT EXISTS order_reviews (
    order_id UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review_text VARCHAR(500),
    analysis JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
