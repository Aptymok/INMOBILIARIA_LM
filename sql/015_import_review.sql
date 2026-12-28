ALTER TABLE lm_import_deposits DROP CONSTRAINT IF EXISTS lm_import_deposits_dataset_check;
ALTER TABLE lm_import_deposits ADD CONSTRAINT lm_import_deposits_dataset_check CHECK(dataset IN ('clientes','captaciones','proyectos','cotizaciones','gastos','agenda','distribucion_ingresos','otro'));
CREATE TABLE IF NOT EXISTS lm_contact_origins (
 source_type text NOT NULL CHECK(source_type IN ('workbook','mcp')),
 source_id uuid NOT NULL,sheet_index int NOT NULL,row_index int NOT NULL,
 contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
 record_sha256 text NOT NULL,snapshot jsonb NOT NULL,reviewed_by text NOT NULL,reviewed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(source_type,source_id,sheet_index,row_index)
);
CREATE TABLE IF NOT EXISTS lm_capture_origins (
 property_id uuid NOT NULL,revision int NOT NULL,
 source_type text NOT NULL CHECK(source_type IN ('workbook','mcp')),source_id uuid NOT NULL,sheet_index int NOT NULL,row_index int NOT NULL,
 record_sha256 text NOT NULL, reviewed_by text NOT NULL,reviewed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(property_id,revision), FOREIGN KEY(property_id,revision) REFERENCES lm_capture_revisions(property_id,revision) ON DELETE RESTRICT
);
