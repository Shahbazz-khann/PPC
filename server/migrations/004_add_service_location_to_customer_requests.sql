-- Migration: 004_add_service_location_to_customer_requests.sql
-- Description: Store service city and location on customer_requests when no registered property is linked

ALTER TABLE customer_requests
  DROP COLUMN IF EXISTS service_area,
  DROP COLUMN IF EXISTS service_address,
  DROP COLUMN IF EXISTS service_landmark,
  ADD COLUMN IF NOT EXISTS service_city_id BIGINT REFERENCES cities(city_id),
  ADD COLUMN IF NOT EXISTS service_location VARCHAR(500);
