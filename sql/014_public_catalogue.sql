CREATE TABLE IF NOT EXISTS lm_public_listings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), property_id uuid NOT NULL UNIQUE REFERENCES properties(id) ON DELETE RESTRICT,
 title text NOT NULL, description text NOT NULL DEFAULT '',area_m2 numeric(12,2),bedrooms int,bathrooms int,
 price_mxn numeric(14,2) NOT NULL, municipality text NOT NULL,neighborhood text,category text NOT NULL,operation text NOT NULL,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','withdrawn')),
 created_by text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),published_by text,published_at timestamptz
);
CREATE TABLE IF NOT EXISTS lm_listing_photos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),listing_id uuid NOT NULL REFERENCES lm_public_listings(id) ON DELETE CASCADE,
 caption text NOT NULL,edited boolean NOT NULL,webp_bytes bytea NOT NULL CHECK(octet_length(webp_bytes) BETWEEN 1 AND 2097152),
 sha256 text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(listing_id,sha256)
);
CREATE OR REPLACE VIEW lm_live_listings AS SELECT l.id,l.property_id,l.title,l.description,l.area_m2,l.bedrooms,l.bathrooms,l.price_mxn,l.municipality,l.neighborhood,l.category,l.operation,l.published_at FROM lm_public_listings l JOIN properties p ON p.id=l.property_id WHERE l.status='published' AND p.status='available' AND p.price_mxn=l.price_mxn AND p.operation=l.operation AND p.category=l.category;
