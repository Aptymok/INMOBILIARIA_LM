ALTER TABLE contacts ADD COLUMN IF NOT EXISTS categories text[] NOT NULL DEFAULT '{}';
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS origin_channel text;
CREATE INDEX IF NOT EXISTS contacts_categories_idx ON contacts USING gin(categories);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='lm_contacts_categories_allowed') THEN ALTER TABLE contacts ADD CONSTRAINT lm_contacts_categories_allowed CHECK(categories <@ ARRAY['propietario','captacion','mejoravit','credito_infonavit','remodelacion_reparacion','construccion','cotizacion','gestoria','avaluo','traspaso_escritura','venta','renta','otro']::text[]); END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='lm_contacts_origin_allowed') THEN ALTER TABLE contacts ADD CONSTRAINT lm_contacts_origin_allowed CHECK(origin_channel IS NULL OR origin_channel IN ('publicidad','marketing','referido','redes','whatsapp','telefono','web','excel','mcp','otro')); END IF;
END $$;
