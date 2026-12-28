CREATE TABLE IF NOT EXISTS lm_project_cost_lines (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),project_id uuid NOT NULL REFERENCES lm_projects(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN ('estimate','quote','expense')),concept text NOT NULL,material text,unit text,
 quantity numeric(14,3) CHECK(quantity>=0),unit_price_mxn numeric(14,2) CHECK(unit_price_mxn>=0),
 material_cost_mxn numeric(14,2) CHECK(material_cost_mxn>=0),labor_cost_mxn numeric(14,2) CHECK(labor_cost_mxn>=0),
 total_mxn numeric(28,2) GENERATED ALWAYS AS (CASE WHEN labor_cost_mxn IS NOT NULL AND (material_cost_mxn IS NOT NULL OR quantity IS NOT NULL AND unit_price_mxn IS NOT NULL) THEN COALESCE(material_cost_mxn,round(quantity*unit_price_mxn,2))+labor_cost_mxn ELSE NULL END) STORED,
 source_type text CHECK(source_type IN ('workbook','mcp')),source_id uuid,sheet_index int,row_index int,record_sha256 text,source_snapshot jsonb,
 operation_id uuid NOT NULL UNIQUE,created_by text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(material_cost_mxn IS NULL OR quantity IS NULL AND unit_price_mxn IS NULL),
 CHECK((source_type IS NULL AND source_id IS NULL AND record_sha256 IS NULL AND source_snapshot IS NULL) OR (source_type IS NOT NULL AND source_id IS NOT NULL AND sheet_index IS NOT NULL AND row_index IS NOT NULL AND record_sha256 IS NOT NULL AND source_snapshot IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS lm_project_cost_origin_unique ON lm_project_cost_lines(source_type,source_id,sheet_index,row_index) WHERE source_type IS NOT NULL;
