-- Private WhatsApp inbox. Never populate until exact verified business credentials and privacy approval.
CREATE TABLE IF NOT EXISTS lm_whatsapp_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider_id text UNIQUE, operation_id uuid UNIQUE,
 phone text NOT NULL CHECK(phone ~ '^[0-9]{7,15}$'), direction text NOT NULL CHECK(direction IN ('incoming','outgoing')),
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 4096), contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
 provider_timestamp timestamptz, state text NOT NULL CHECK(state IN ('received','pending','accepted','sent','delivered','read','failed','uncertain')),
 source_sha256 text, actor text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lm_whatsapp_phone_time ON lm_whatsapp_messages(phone,created_at DESC);
