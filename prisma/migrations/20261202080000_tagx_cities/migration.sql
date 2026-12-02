CREATE TABLE "City" (
  "name" TEXT PRIMARY KEY,
  "state" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL
);
INSERT INTO "City" ("name", "state", "latitude", "longitude") VALUES
('Bengaluru','Karnataka',12.9716,77.5946),
('Hubballi','Karnataka',15.3647,75.1240),
('Dharwad','Karnataka',15.4589,75.0078),
('Belagavi','Karnataka',15.8497,74.4977),
('Mysuru','Karnataka',12.2958,76.6394),
('Mangaluru','Karnataka',12.9141,74.8560),
('Kalaburagi','Karnataka',17.3297,76.8343),
('Davanagere','Karnataka',14.4644,75.9218),
('Shivamogga','Karnataka',13.9299,75.5681),
('Udupi','Karnataka',13.3409,74.7421);
