UPDATE order_shoppings SET shopping_location = 'Pasar Segiri' WHERE shopping_location IS NULL;

ALTER TABLE order_shoppings
    ALTER COLUMN shopping_location SET NOT NULL,
    DROP COLUMN shopping_lat,
    DROP COLUMN shopping_lng,
    DROP COLUMN shopping_address,
    DROP COLUMN route_distance_km,
    DROP COLUMN route_is_estimate;
