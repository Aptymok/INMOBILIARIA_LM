CREATE TABLE IF NOT EXISTS lm_workbooks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_id uuid NOT NULL UNIQUE,
 filename text NOT NULL, size_bytes int NOT NULL CHECK(size_bytes BETWEEN 1 AND 10485760),
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'), status text NOT NULL DEFAULT 'loading' CHECK(status IN ('loading','ready','failed')),
 file_bytes bytea, created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
 CHECK(status<>'ready' OR (file_bytes IS NOT NULL AND octet_length(file_bytes)=size_bytes AND completed_at IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS lm_workbook_chunks (
 workbook_id uuid NOT NULL REFERENCES lm_workbooks(id) ON DELETE CASCADE,
 chunk_index int NOT NULL CHECK(chunk_index>=0), payload bytea NOT NULL CHECK(octet_length(payload) BETWEEN 1 AND 49152),
 sha256 text NOT NULL, PRIMARY KEY(workbook_id,chunk_index)
);
CREATE TABLE IF NOT EXISTS lm_workbook_sheets (
 workbook_id uuid NOT NULL REFERENCES lm_workbooks(id) ON DELETE CASCADE,
 sheet_index int NOT NULL CHECK(sheet_index>0), name text NOT NULL, state text NOT NULL CHECK(state IN ('visible','hidden','veryHidden')),
 row_count int NOT NULL, column_count int NOT NULL, rows jsonb NOT NULL CHECK(jsonb_typeof(rows)='array'),
 PRIMARY KEY(workbook_id,sheet_index)
);
CREATE TABLE IF NOT EXISTS lm_import_deposits (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_id uuid NOT NULL UNIQUE,
 dataset text NOT NULL CHECK(dataset IN ('captaciones','proyectos','cotizaciones','gastos','agenda','distribucion_ingresos','otro')),
 source text NOT NULL, payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='array'), sha256 text NOT NULL,
 status text NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review','accepted','rejected')),
 created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
