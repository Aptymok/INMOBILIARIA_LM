CREATE TABLE IF NOT EXISTS lm_facebook_inbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), page_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('message','comment')), provider_id text NOT NULL,
 thread_ref text, post_id text, body text, event_at timestamptz NOT NULL,
 removed_at timestamptz, source_sha256 text NOT NULL CHECK(source_sha256 ~ '^[a-f0-9]{64}$'),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(page_id,kind,provider_id), CHECK((removed_at IS NULL AND body IS NOT NULL AND length(body) BETWEEN 1 AND 4096) OR (removed_at IS NOT NULL AND body IS NULL))
);
CREATE INDEX IF NOT EXISTS lm_facebook_inbox_recent ON lm_facebook_inbox(page_id,kind,event_at DESC);
CREATE TABLE IF NOT EXISTS lm_facebook_reply_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_id uuid NOT NULL UNIQUE,
 inbound_id uuid NOT NULL REFERENCES lm_facebook_inbox(id) ON DELETE RESTRICT,
 source_revision integer NOT NULL CHECK(source_revision>0),
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 4096), created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_by text, reviewed_at timestamptz, CHECK((reviewed_by IS NULL)=(reviewed_at IS NULL))
);
