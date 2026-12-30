-- LM only: private, bounded transfer staging. Original documents remain in documents.
CREATE TABLE IF NOT EXISTS lm_document_uploads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
 actor text NOT NULL,
 filename text NOT NULL,
 mime_type text NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')),
 size_bytes integer NOT NULL CHECK(size_bytes BETWEEN 1 AND 8388608),
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 ocr_text text,
 ocr_reviewed boolean NOT NULL DEFAULT false,
 document_id uuid REFERENCES documents(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '24 hours')
);
CREATE INDEX IF NOT EXISTS lm_document_uploads_owner_idx ON lm_document_uploads(contact_id, actor, sha256, expires_at);
CREATE TABLE IF NOT EXISTS lm_document_upload_chunks (
 upload_id uuid NOT NULL REFERENCES lm_document_uploads(id) ON DELETE CASCADE,
 chunk_index integer NOT NULL CHECK(chunk_index BETWEEN 0 AND 7),
 chunk_sha256 text NOT NULL CHECK(chunk_sha256 ~ '^[a-f0-9]{64}$'),
 chunk_bytes bytea NOT NULL CHECK(octet_length(chunk_bytes) BETWEEN 1 AND 1048576),
 PRIMARY KEY(upload_id,chunk_index)
);
-- Operational checklists are not official submissions or legal certification.
CREATE TABLE IF NOT EXISTS lm_dossiers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
 property_id uuid REFERENCES properties(id) ON DELETE RESTRICT,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 180),
 operation_kind text NOT NULL CHECK(operation_kind IN ('purchase','sale')),
 financing_route text NOT NULL CHECK(financing_route IN ('unknown','cash','bank','infonavit')),
 template_version text NOT NULL,
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lm_dossiers_contact_idx ON lm_dossiers(contact_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS lm_dossier_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 dossier_id uuid NOT NULL REFERENCES lm_dossiers(id) ON DELETE RESTRICT,
 item_key text NOT NULL,
 position integer NOT NULL CHECK(position>=0),
 stage text NOT NULL,
 label text NOT NULL,
 guidance text NOT NULL,
 source_ref text NOT NULL,
 source_url text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_review','confirmed','not_applicable')),
 evidence_document_id uuid REFERENCES documents(id) ON DELETE RESTRICT,
 evidence_ref text,
 review_note text,
 reviewed_by text,
 reviewed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(dossier_id,item_key)
);
CREATE INDEX IF NOT EXISTS lm_dossier_items_dossier_idx ON lm_dossier_items(dossier_id,stage);
CREATE TABLE IF NOT EXISTS lm_dossier_revisions (
 dossier_id uuid NOT NULL REFERENCES lm_dossiers(id) ON DELETE RESTRICT,
 revision integer NOT NULL CHECK(revision>0),
 event_type text NOT NULL,
 actor text NOT NULL,
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(dossier_id,revision)
);
