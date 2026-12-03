-- Run this ONCE on a database that was created with the older schema.sql.
-- bookings and reviews are still empty (those features are not built yet), so nothing is lost.
-- Reason: customer_id and provider_id can already be found through request_id / quotation_id,
-- so keeping them again would break Third Normal Form (duplicated data that can disagree).
USE gharkaaj;

ALTER TABLE reviews
  DROP FOREIGN KEY fk_rev_customer,
  DROP FOREIGN KEY fk_rev_provider;
ALTER TABLE reviews
  DROP INDEX idx_rev_provider,
  DROP COLUMN customer_id,
  DROP COLUMN provider_id;

ALTER TABLE bookings
  DROP FOREIGN KEY fk_book_customer,
  DROP FOREIGN KEY fk_book_provider;
ALTER TABLE bookings
  DROP INDEX idx_book_provider_status,
  DROP COLUMN customer_id,
  DROP COLUMN provider_id,
  ADD INDEX idx_book_status (status);
