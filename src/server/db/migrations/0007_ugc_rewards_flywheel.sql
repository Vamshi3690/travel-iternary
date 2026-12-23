-- User-Generated Photo, Review & Rewards Flywheel (idempotent).
-- Safe for both PostgreSQL (Neon) and embedded PGlite.

ALTER TABLE users ADD COLUMN IF NOT EXISTS pro_expires_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS local_guide_badge BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS featured_shot_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS entity_contributions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  author_handle TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('place','food','stay')),
  entity_id TEXT NOT NULL,
  entity_name TEXT NOT NULL,
  photo_url TEXT NOT NULL,
  storage_key TEXT,
  file_fingerprint TEXT NOT NULL UNIQUE,
  tip TEXT NOT NULL,
  vibe_tag TEXT NOT NULL,
  license_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending','approved','featured','rejected')),
  rejection_reason TEXT,
  aesthetic_score REAL NOT NULL DEFAULT 0,
  is_hero_cover BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_contributions_entity ON entity_contributions(entity_type, entity_id, is_hero_cover);
CREATE INDEX IF NOT EXISTS idx_contributions_user_date ON entity_contributions(user_id, created_at);

CREATE TABLE IF NOT EXISTS user_rewards_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  contribution_id TEXT REFERENCES entity_contributions(id),
  points_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  reward_type TEXT NOT NULL CHECK (reward_type IN ('verified_upload','featured_shot','pro_7d','pro_30d','partner_voucher')),
  voucher_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rewards_ledger_user ON user_rewards_ledger(user_id, created_at);
