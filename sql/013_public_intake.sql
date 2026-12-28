CREATE TABLE IF NOT EXISTS lm_lead_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_id uuid UNIQUE,
 contact_id uuid REFERENCES contacts(id) ON DELETE RESTRICT,
 name text NOT NULL, email text, phone text,
 categories text[] NOT NULL, interest text NOT NULL DEFAULT '',
 privacy_notice text NOT NULL, consent_at timestamptz NOT NULL DEFAULT now(),
 needs_review boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, reviewed_by text
);
CREATE INDEX IF NOT EXISTS lm_lead_requests_recent ON lm_lead_requests(created_at DESC);
