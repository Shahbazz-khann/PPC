-- Migration 006: Add free-text preferred_area to customer_request_property_requirements
ALTER TABLE customer_request_property_requirements
ADD COLUMN IF NOT EXISTS preferred_area VARCHAR(255);
