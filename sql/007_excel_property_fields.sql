-- Optional property fields mapped from the latest LM Excel sheet.
ALTER TABLE excel_import_rows ADD COLUMN IF NOT EXISTS mapped_property_code text;
ALTER TABLE excel_import_rows ADD COLUMN IF NOT EXISTS mapped_property_title text;
ALTER TABLE excel_import_rows ADD COLUMN IF NOT EXISTS mapped_municipality text;
ALTER TABLE excel_import_rows ADD COLUMN IF NOT EXISTS mapped_neighborhood text;
ALTER TABLE excel_import_rows ADD COLUMN IF NOT EXISTS mapped_category text;
ALTER TABLE excel_import_rows ADD COLUMN IF NOT EXISTS mapped_operation text;
ALTER TABLE excel_import_rows ADD COLUMN IF NOT EXISTS mapped_price text;
ALTER TABLE excel_import_rows ADD COLUMN IF NOT EXISTS mapped_property_status text;
CREATE INDEX IF NOT EXISTS excel_import_rows_property_idx ON excel_import_rows(import_id,mapped_municipality,mapped_property_status);
