-- FEAT-010: Global Home Discovery tables (countries & cities) + city_id foreign keys.
-- Idempotent and safe for both PostgreSQL (Neon) and embedded PGlite.

CREATE TABLE IF NOT EXISTS countries (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  flag_emoji TEXT NOT NULL DEFAULT '🌍',
  tagline TEXT NOT NULL DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  hero_image_url TEXT,
  hero_credit_username TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cities (
  id TEXT PRIMARY KEY,
  country_id TEXT NOT NULL REFERENCES countries(id),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  state_or_region TEXT,
  tagline TEXT NOT NULL DEFAULT '',
  center_lat REAL,
  center_lng REAL,
  vibe_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_days INTEGER NOT NULL DEFAULT 3,
  avg_daily_budget_usd INTEGER NOT NULL DEFAULT 60,
  hero_image_url TEXT,
  hero_credit_username TEXT,
  hero_gradient TEXT NOT NULL DEFAULT 'linear-gradient(135deg,#352249,#92517a 52%,#df9a68)',
  is_curated BOOLEAN NOT NULL DEFAULT FALSE,
  places_count INTEGER NOT NULL DEFAULT 0,
  food_spots_count INTEGER NOT NULL DEFAULT 0,
  stays_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS city_requests (
  id TEXT PRIMARY KEY,
  city_name TEXT NOT NULL,
  country_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('pending','queued','awaiting_data')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cities_country_id ON cities(country_id);
CREATE INDEX IF NOT EXISTS idx_cities_curated ON cities(is_curated, places_count);

ALTER TABLE places ADD COLUMN IF NOT EXISTS city_id TEXT REFERENCES cities(id);
ALTER TABLE spots ADD COLUMN IF NOT EXISTS city_id TEXT REFERENCES cities(id);
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS city_id TEXT REFERENCES cities(id);
ALTER TABLE stays ADD COLUMN IF NOT EXISTS city_id TEXT REFERENCES cities(id);

CREATE INDEX IF NOT EXISTS idx_places_city_id ON places(city_id);
CREATE INDEX IF NOT EXISTS idx_spots_city_id ON spots(city_id);
CREATE INDEX IF NOT EXISTS idx_restaurants_city_id ON restaurants(city_id);
CREATE INDEX IF NOT EXISTS idx_stays_city_id ON stays(city_id);
