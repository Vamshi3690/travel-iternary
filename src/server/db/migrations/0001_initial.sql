-- Wayfound Guides initial schema (idempotent).
-- Run against PostgreSQL 16 (production) or embedded PGlite (local dev).
-- Every statement here is safe to re-run; schema_migrations guards repeat execution.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'city' CHECK (type IN ('country','state','city','village','neighbourhood')),
  parent_id TEXT REFERENCES places(id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  lat REAL,
  lng REAL,
  timezone TEXT,
  anchor_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS spots (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  hook TEXT,
  description TEXT NOT NULL,
  lat REAL,
  lng REAL,
  duration_min INTEGER,
  duration_max INTEGER,
  hours_json JSONB,
  closed_days JSONB,
  seasons JSONB,
  avoid_note TEXT,
  rating_avg REAL,
  rating_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS costs (
  id TEXT PRIMARY KEY,
  spot_id TEXT NOT NULL REFERENCES spots(id),
  visitor_type TEXT NOT NULL CHECK (visitor_type IN ('indian_adult','indian_child','international_adult','international_child','any')),
  label TEXT NOT NULL,
  amount_min NUMERIC(10,2),
  amount_max NUMERIC(10,2),
  currency TEXT NOT NULL DEFAULT 'INR',
  taxes_extra BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verifications (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('place','spot','cost','hours','restaurant','stay','offer')),
  entity_id TEXT NOT NULL,
  verified_at TIMESTAMPTZ,
  source_url TEXT,
  verified_by TEXT,
  status TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified','verified','stale','disputed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS translations (
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  locale TEXT NOT NULL,
  field TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (entity_type, entity_id, locale, field)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'traveler' CHECK (role IN ('traveler','creator','business_owner','moderator','admin')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  spot_id TEXT NOT NULL REFERENCES spots(id),
  user_id TEXT REFERENCES users(id),
  author_name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  body TEXT NOT NULL,
  is_travel_creator BOOLEAN NOT NULL DEFAULT FALSE,
  creator_handle TEXT,
  creator_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  spot_id TEXT REFERENCES spots(id),
  uploader_id TEXT REFERENCES users(id),
  url TEXT NOT NULL,
  credit TEXT,
  license TEXT,
  is_creator BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS summaries (
  id TEXT PRIMARY KEY,
  spot_id TEXT NOT NULL REFERENCES spots(id),
  content TEXT NOT NULL,
  source_review_ids JSONB NOT NULL,
  provider TEXT NOT NULL DEFAULT 'local' CHECK (provider IN ('local','ollama')),
  review_count INTEGER NOT NULL,
  disagreement BOOLEAN NOT NULL DEFAULT FALSE,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reported BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  spot_id TEXT REFERENCES spots(id),
  name TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  diet_tags JSONB,
  price_tier INTEGER,
  rating_avg REAL,
  address TEXT,
  lat REAL,
  lng REAL,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  name TEXT NOT NULL,
  name_original TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  diet TEXT NOT NULL CHECK (diet IN ('veg','non-veg','egg','vegan')),
  spice_level INTEGER NOT NULL DEFAULT 0,
  allergens JSONB,
  price NUMERIC(10,2),
  currency TEXT NOT NULL DEFAULT 'INR',
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stays (
  id TEXT PRIMARY KEY,
  spot_id TEXT REFERENCES spots(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('hostel','hotel','heritage')),
  price_per_night NUMERIC(10,2),
  currency TEXT NOT NULL DEFAULT 'INR',
  rating_avg REAL,
  address TEXT,
  lat REAL,
  lng REAL,
  tags JSONB,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('spot','restaurant','stay','event')),
  entity_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  season TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  sponsored BOOLEAN NOT NULL DEFAULT FALSE,
  sponsor_label TEXT,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  spot_id TEXT REFERENCES spots(id),
  remind_at TIMESTAMPTZ NOT NULL,
  channel TEXT NOT NULL DEFAULT 'in_app',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','overdue','dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS saved (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  spot_id TEXT NOT NULL REFERENCES spots(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, spot_id)
);

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  title TEXT NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trip_items (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id),
  spot_id TEXT NOT NULL REFERENCES spots(id),
  day INTEGER NOT NULL,
  order_index INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  reporter_id TEXT REFERENCES users(id),
  reason TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spots_place_id ON spots(place_id);
CREATE INDEX IF NOT EXISTS idx_spots_slug ON spots(slug);
CREATE INDEX IF NOT EXISTS idx_costs_spot_id ON costs(spot_id);
CREATE INDEX IF NOT EXISTS idx_verifications_entity ON verifications(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_translations_lookup ON translations(entity_type, entity_id, locale);
CREATE INDEX IF NOT EXISTS idx_reviews_spot_id ON reviews(spot_id);
CREATE INDEX IF NOT EXISTS idx_photos_spot_id ON photos(spot_id);
CREATE INDEX IF NOT EXISTS idx_restaurants_spot_id ON restaurants(spot_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_stays_spot_id ON stays(spot_id);
CREATE INDEX IF NOT EXISTS idx_offers_entity ON offers(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_status ON reminders(status, remind_at);
CREATE INDEX IF NOT EXISTS idx_saved_user ON saved(user_id);
CREATE INDEX IF NOT EXISTS idx_trips_share_token ON trips(share_token);
