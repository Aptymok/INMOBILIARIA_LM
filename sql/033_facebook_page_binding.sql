-- Ambiguous signed edits remove the current source from draft/review without
-- pretending a provider deletion occurred. No automatic revalidation.
ALTER TABLE lm_facebook_inbox ADD COLUMN IF NOT EXISTS revalidation_required boolean NOT NULL DEFAULT false;
ALTER TABLE lm_facebook_inbox DROP CONSTRAINT IF EXISTS lm_facebook_inbox_check;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='lm_facebook_inbox'::regclass AND conname='lm_facebook_inbox_body_state_check') THEN
  ALTER TABLE lm_facebook_inbox ADD CONSTRAINT lm_facebook_inbox_body_state_check CHECK (
   ((removed_at IS NOT NULL OR revalidation_required) AND body IS NULL) OR
   (removed_at IS NULL AND NOT revalidation_required AND body IS NOT NULL AND length(body) BETWEEN 1 AND 4096)
  );
 END IF;
END $$;
-- Existing grants are not silently authorized to another Page. NULL on an
-- existing Page-scoped grant fails closed; ordinary LM grants still work.
ALTER TABLE lm_mcp_codes ADD COLUMN IF NOT EXISTS facebook_page_id text CHECK(facebook_page_id ~ '^[0-9]{5,30}$');
ALTER TABLE lm_mcp_tokens ADD COLUMN IF NOT EXISTS facebook_page_id text CHECK(facebook_page_id ~ '^[0-9]{5,30}$');
