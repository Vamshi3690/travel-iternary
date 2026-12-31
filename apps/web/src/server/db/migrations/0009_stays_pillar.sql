-- 0009: Stays Pillar (H3 indexing, traveler tiers, affiliate monetization)

ALTER TABLE stays ADD COLUMN IF NOT EXISTS stay_tier text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS property_type text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS neighborhood text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS routing_cluster text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS h3_res7 varchar(15);
ALTER TABLE stays ADD COLUMN IF NOT EXISTS h3_res9 varchar(15);
ALTER TABLE stays ADD COLUMN IF NOT EXISTS nightly_rate_inr integer;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS nightly_rate_usd integer;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS nearest_metro_station text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS metro_walk_minutes integer;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS vibe_tags jsonb DEFAULT '[]'::jsonb;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS booking_affiliate_url text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS agoda_affiliate_url text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS hostelworld_affiliate_url text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS hero_image_url text;
ALTER TABLE stays ADD COLUMN IF NOT EXISTS hero_credit_username text;

CREATE INDEX IF NOT EXISTS idx_stays_city_h3_res7 ON stays (city_id, h3_res7);
CREATE INDEX IF NOT EXISTS idx_stays_tier ON stays (stay_tier);

CREATE TABLE IF NOT EXISTS affiliate_clicks (
  id text PRIMARY KEY,
  user_id text,
  stay_id text NOT NULL REFERENCES stays(id) ON DELETE CASCADE,
  provider text NOT NULL,
  check_in_date text,
  check_out_date text,
  clicked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_stay ON affiliate_clicks (stay_id, clicked_at DESC);
