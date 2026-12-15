-- Refuse a destructive rollback after teams or short bookings exist.
DO $$ BEGIN
  IF EXISTS (SELECT FROM order_members) OR EXISTS (SELECT FROM order_house_cleanings WHERE duration_hours < 2)
  THEN RAISE EXCEPTION 'Restore the pre-migration backup to preserve team and duration history'; END IF;
END $$;
DROP VIEW busy_mitra;
DROP VIEW order_team;
DROP TABLE order_members;
ALTER TABLE order_house_cleanings DROP CONSTRAINT order_house_cleanings_duration_hours_check,
  ADD CONSTRAINT order_house_cleanings_duration_hours_check CHECK (duration_hours >= 2);
