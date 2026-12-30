-- Do not mutate existing listings or establish rights retroactively.
-- Public visibility means the current inventory still matches the approved ficha.
CREATE OR REPLACE VIEW lm_live_listings AS
 SELECT l.id,l.property_id,l.title,l.description,l.area_m2,l.bedrooms,l.bathrooms,l.price_mxn,l.municipality,l.neighborhood,l.category,l.operation,l.published_at
 FROM lm_public_listings l JOIN properties p ON p.id=l.property_id
 WHERE l.status='published' AND p.status='available'
 AND p.price_mxn=l.price_mxn AND l.price_mxn>0
 AND p.operation=l.operation AND p.category=l.category
 AND p.municipality=l.municipality AND p.neighborhood IS NOT DISTINCT FROM l.neighborhood
 AND l.published_at IS NOT NULL AND btrim(coalesce(l.published_by,''))<>''
 AND EXISTS (SELECT 1 FROM lm_listing_photos f WHERE f.listing_id=l.id);
