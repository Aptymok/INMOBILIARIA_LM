-- Optional operational provenance for later client-facing reminder drafts.
ALTER TABLE lm_message_drafts ADD COLUMN IF NOT EXISTS source_kind text CHECK(source_kind IN ('followup','deal','dossier'));
ALTER TABLE lm_message_drafts ADD COLUMN IF NOT EXISTS source_ref uuid;
ALTER TABLE lm_message_drafts ADD COLUMN IF NOT EXISTS source_snapshot jsonb;
