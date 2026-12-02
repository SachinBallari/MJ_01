-- Keep cancelled and refunded booking history while allowing the same slot to be sold again.
CREATE UNIQUE INDEX "Booking_active_creator_start" ON "Booking" ("creatorId","startAt") WHERE status NOT IN ('CANCELLED','REFUNDED');
ALTER TABLE "Review" ADD CONSTRAINT "Review_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_positive_interval" CHECK ("endAt" > "startAt");
