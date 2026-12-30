-- Retain original photo bytes and their historical approval; retired media is private.
ALTER TABLE lm_listing_photos ADD COLUMN IF NOT EXISTS retired_at timestamptz;
ALTER TABLE lm_listing_photos ADD COLUMN IF NOT EXISTS retired_by text;
DO $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pg_constraint
  WHERE conrelid='lm_listing_photos'::regclass
    AND conname='lm_listing_photos_retirement_pair'
 ) THEN
  ALTER TABLE lm_listing_photos ADD CONSTRAINT lm_listing_photos_retirement_pair
   CHECK ((retired_at IS NULL)=(retired_by IS NULL));
 END IF;
END $$;
ALTER TABLE lm_public_listings ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1 CHECK(revision>0);
CREATE OR REPLACE VIEW lm_live_listings AS
 SELECT l.id,l.property_id,l.title,l.description,l.area_m2,l.bedrooms,l.bathrooms,l.price_mxn,l.municipality,l.neighborhood,l.category,l.operation,l.published_at
 FROM lm_public_listings l JOIN properties p ON p.id=l.property_id
 WHERE l.status='published' AND p.status='available'
 AND p.price_mxn=l.price_mxn AND l.price_mxn>0
 AND p.operation=l.operation AND p.category=l.category
 AND p.municipality=l.municipality AND p.neighborhood IS NOT DISTINCT FROM l.neighborhood
 AND l.published_at IS NOT NULL AND btrim(coalesce(l.published_by,''))<>''
 AND EXISTS (SELECT 1 FROM lm_listing_photos f WHERE f.listing_id=l.id AND f.retired_at IS NULL);
