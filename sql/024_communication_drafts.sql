-- Human-reviewed opportunity conversion and manual communication proposals.
-- Neither a proposal nor a handoff is a delivery receipt.
CREATE TABLE IF NOT EXISTS lm_opportunity_contacts (
 source_url text PRIMARY KEY, deposit_id uuid NOT NULL UNIQUE REFERENCES lm_import_deposits(id) ON DELETE RESTRICT,
 contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
 permission_basis text NOT NULL CHECK(permission_basis IN ('consent','requested')),
 permission_reference text NOT NULL CHECK(length(permission_reference) BETWEEN 1 AND 1000),
 channel text NOT NULL CHECK(channel IN ('email','whatsapp')),
 recipient text NOT NULL CHECK(length(recipient) BETWEEN 1 AND 200),
 privacy_version text NOT NULL, validated_by text NOT NULL, validated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lm_message_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_id uuid NOT NULL UNIQUE,
 contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
 deposit_id uuid REFERENCES lm_import_deposits(id) ON DELETE RESTRICT,
 channel text NOT NULL CHECK(channel IN ('email','whatsapp')),
 recipient text NOT NULL CHECK(length(recipient) BETWEEN 1 AND 200),
 subject text NOT NULL DEFAULT '' CHECK(length(subject)<=200),
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 4096),
 permission_basis text CHECK(permission_basis IN ('consent','requested')),
 permission_reference text CHECK(length(permission_reference) BETWEEN 1 AND 1000),
 privacy_version text, created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 approved_by text, approved_at timestamptz,
 handoff_prepared_by text, handoff_prepared_at timestamptz,
 CHECK(approved_at IS NULL OR (approved_by IS NOT NULL AND privacy_version IS NOT NULL AND permission_basis IS NOT NULL AND permission_reference IS NOT NULL)),
 CHECK(handoff_prepared_at IS NULL OR (approved_at IS NOT NULL AND handoff_prepared_by IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS lm_message_drafts_contact_time ON lm_message_drafts(contact_id,created_at DESC);
