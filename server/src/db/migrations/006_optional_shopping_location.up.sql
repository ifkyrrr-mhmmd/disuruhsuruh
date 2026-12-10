ALTER TABLE order_shoppings
    ALTER COLUMN shopping_location DROP NOT NULL,
    ADD COLUMN shopping_lat DOUBLE PRECISION,
    ADD COLUMN shopping_lng DOUBLE PRECISION,
    ADD COLUMN shopping_address VARCHAR(300),
    ADD COLUMN route_distance_km NUMERIC(6, 2),
    ADD COLUMN route_is_estimate BOOLEAN;
