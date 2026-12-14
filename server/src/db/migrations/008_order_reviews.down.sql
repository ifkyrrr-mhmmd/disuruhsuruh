UPDATE users SET rating = NULL
WHERE role = 'MITRA' AND id IN (
    SELECT o.mitra_id FROM orders o JOIN order_reviews r ON r.order_id = o.id
);
DROP TABLE order_reviews;
