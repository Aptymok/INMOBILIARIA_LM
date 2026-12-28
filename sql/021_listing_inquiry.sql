ALTER TABLE lm_lead_requests ADD COLUMN IF NOT EXISTS listing_id uuid REFERENCES lm_public_listings(id) ON DELETE RESTRICT;
