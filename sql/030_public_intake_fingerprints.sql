-- Historical intake rows are preserved as-is; no invented historical consent proof.
ALTER TABLE lm_lead_requests ADD COLUMN IF NOT EXISTS privacy_notice_fingerprint text CHECK (privacy_notice_fingerprint ~ '^[a-f0-9]{64}$');
ALTER TABLE lm_lead_requests ADD COLUMN IF NOT EXISTS request_fingerprint text CHECK (request_fingerprint ~ '^[a-f0-9]{64}$');
