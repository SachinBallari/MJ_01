-- Declined and expired requests free the slot, like cancelled and refunded bookings.
DROP INDEX IF EXISTS "Booking_active_creator_start";
CREATE UNIQUE INDEX "Booking_active_creator_start" ON "Booking" ("creatorId","startAt")
  WHERE status NOT IN ('CANCELLED','REFUNDED','DECLINED','EXPIRED');
