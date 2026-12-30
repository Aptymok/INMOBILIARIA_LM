-- Private, property-bound social promotion calendar. Existing generic marketing
-- campaigns remain unchanged; never infer publication from a calendar entry.
CREATE TABLE IF NOT EXISTS lm_listing_promotions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 operation_key uuid NOT NULL UNIQUE,
 listing_id uuid NOT NULL REFERENCES lm_public_listings(id) ON DELETE RESTRICT,
 channel text NOT NULL CHECK(channel IN ('instagram','facebook','linkedin')),
 promotion_kind text NOT NULL CHECK(promotion_kind IN ('organic','paid_candidate')),
 title text NOT NULL,
 content text NOT NULL,
 source_version text NOT NULL CHECK(source_version ~ '^[a-f0-9]{64}$'),
 source_snapshot jsonb NOT NULL CHECK(jsonb_typeof(source_snapshot)='object'),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','scheduled','paused')),
 scheduled_at timestamptz,
 approved_by text,
 approved_at timestamptz,
 rights_confirmed_by text NOT NULL,
 rights_confirmed_at timestamptz NOT NULL DEFAULT now(),
 created_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(status<>'scheduled' OR scheduled_at IS NOT NULL),
 CHECK(status NOT IN ('approved','scheduled') OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS lm_listing_promotions_due_idx ON lm_listing_promotions(status,scheduled_at);
CREATE INDEX IF NOT EXISTS lm_listing_promotions_source_idx ON lm_listing_promotions(listing_id,source_version);
