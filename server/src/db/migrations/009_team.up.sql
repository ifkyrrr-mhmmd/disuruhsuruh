ALTER TABLE order_house_cleanings DROP CONSTRAINT order_house_cleanings_duration_hours_check,
  ADD CONSTRAINT order_house_cleanings_duration_hours_check CHECK (duration_hours >= 1);

-- Lead remains on orders so existing assignments and permissions stay intact.
CREATE TABLE order_members (
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  mitra_id UUID REFERENCES users(id),
  PRIMARY KEY (order_id, mitra_id)
);
CREATE INDEX order_members_user ON order_members(mitra_id);
CREATE VIEW order_team AS
  SELECT id AS order_id, mitra_id FROM orders WHERE mitra_id IS NOT NULL
  UNION ALL SELECT order_id, mitra_id FROM order_members;

CREATE VIEW busy_mitra AS
  SELECT t.* FROM order_team t JOIN orders o ON o.id=t.order_id
  WHERE o.status IN ('MITRA_ASSIGNED','IN_PROGRESS','AWAITING_FINAL_PRICE')
     OR (o.status='AWAITING_PAYMENT' AND o.payment_method='COD');
