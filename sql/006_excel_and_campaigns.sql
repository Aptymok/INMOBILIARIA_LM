-- LM operations: durable, source-faithful Excel snapshots and campaign planning.
CREATE TABLE IF NOT EXISTS excel_imports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 filename text NOT NULL,
 sheet_name text NOT NULL,
 file_sha256 text,
 header_row integer NOT NULL CHECK(header_row>0),
 headers jsonb NOT NULL CHECK(jsonb_typeof(headers)='array'),
 mapping jsonb NOT NULL CHECK(jsonb_typeof(mapping)='object'),
 row_count integer NOT NULL CHECK(row_count>=0 AND row_count<=15000),
 status text NOT NULL DEFAULT 'loading' CHECK(status IN ('loading','ready','failed')),
 created_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz
);
CREATE TABLE IF NOT EXISTS excel_import_chunks (
 import_id uuid NOT NULL REFERENCES excel_imports(id) ON DELETE CASCADE,
 chunk_index integer NOT NULL CHECK(chunk_index>=0),
 payload_sha256 text NOT NULL,
 row_count integer NOT NULL CHECK(row_count>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(import_id,chunk_index)
);
CREATE TABLE IF NOT EXISTS excel_import_rows (
 import_id uuid NOT NULL REFERENCES excel_imports(id) ON DELETE CASCADE,
 row_number integer NOT NULL CHECK(row_number>0),
 row_data jsonb NOT NULL CHECK(jsonb_typeof(row_data)='array'),
 mapped_owner text,
 mapped_status text,
 mapped_task text,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(import_id,row_number)
);
CREATE INDEX IF NOT EXISTS excel_imports_recent_idx ON excel_imports(status,created_at DESC);
CREATE INDEX IF NOT EXISTS excel_import_rows_owner_idx ON excel_import_rows(import_id,mapped_owner);
CREATE INDEX IF NOT EXISTS excel_import_rows_status_idx ON excel_import_rows(import_id,mapped_status);
CREATE TABLE IF NOT EXISTS marketing_campaigns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 operation_key uuid NOT NULL UNIQUE,
 title text NOT NULL,
 channel text NOT NULL CHECK(channel IN ('instagram','facebook','tiktok','whatsapp','linkedin','other')),
 objective text NOT NULL,
 content text NOT NULL,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','scheduled','published','paused')),
 scheduled_at timestamptz,
 assigned_to text,
 sources jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(sources)='array'),
 created_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 published_at timestamptz,
 CHECK(status<>'scheduled' OR scheduled_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS marketing_campaigns_status_idx ON marketing_campaigns(status,scheduled_at);
