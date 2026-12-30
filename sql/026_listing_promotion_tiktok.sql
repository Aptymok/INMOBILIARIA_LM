-- TikTok is a manual audiovisual concept, not an uploaded video.
ALTER TABLE lm_listing_promotions DROP CONSTRAINT IF EXISTS lm_listing_promotions_channel_check;
ALTER TABLE lm_listing_promotions ADD CONSTRAINT lm_listing_promotions_channel_check CHECK(channel IN ('instagram','facebook','linkedin','tiktok'));
ALTER TABLE lm_listing_promotions ADD COLUMN IF NOT EXISTS video_brief text;
DO $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pg_constraint
  WHERE conrelid='lm_listing_promotions'::regclass
    AND conname='lm_listing_promotions_tiktok_brief_check'
 ) THEN
  ALTER TABLE lm_listing_promotions ADD CONSTRAINT lm_listing_promotions_tiktok_brief_check CHECK (
   (channel='tiktok' AND video_brief IS NOT NULL AND length(btrim(video_brief))>0)
   OR (channel<>'tiktok' AND video_brief IS NULL)
  );
 END IF;
END $$;
