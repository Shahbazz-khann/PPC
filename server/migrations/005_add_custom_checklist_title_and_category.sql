-- Migration: 005_add_custom_checklist_title_and_category.sql
-- Description: Allow Super Admin to customize checklist item title and category per inspection detail

ALTER TABLE property_inspected_details
  ADD COLUMN IF NOT EXISTS custom_category VARCHAR(150),
  ADD COLUMN IF NOT EXISTS custom_item_title VARCHAR(255);
