ALTER TABLE lm_lead_requests ADD COLUMN IF NOT EXISTS privacy_notice_version text;
ALTER TABLE lm_lead_requests ADD COLUMN IF NOT EXISTS privacy_controller text;
ALTER TABLE lm_lead_requests ADD COLUMN IF NOT EXISTS privacy_address text;
ALTER TABLE lm_lead_requests ADD COLUMN IF NOT EXISTS privacy_contact text;
