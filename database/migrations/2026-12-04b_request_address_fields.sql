-- Run ONCE on a database created with the older schema.sql (service_requests is still empty).
-- Wireframe 1 asks for contact number, house number, street and landmark as separate fields,
-- so they are stored in separate columns (one value per column = 1NF) instead of one address_detail text.
USE gharkaaj;

ALTER TABLE service_requests
  ADD COLUMN contact_phone VARCHAR(20)  NOT NULL AFTER area_id,
  ADD COLUMN house_number  VARCHAR(30)  NOT NULL AFTER contact_phone,
  ADD COLUMN street        VARCHAR(100) NOT NULL AFTER house_number,
  ADD COLUMN landmark      VARCHAR(150) NULL     AFTER street,
  DROP COLUMN address_detail;
