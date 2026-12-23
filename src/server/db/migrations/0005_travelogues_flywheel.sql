-- Extend diary_entries for full-lifecycle (before/during/after) trip stories,
-- shareable public travelogues, verified trip badges, and route cloning.
-- Idempotent and safe for both PostgreSQL (Neon) and embedded PGlite.

ALTER TABLE diary_entries ADD COLUMN IF NOT EXISTS phase TEXT NOT NULL DEFAULT 'during' CHECK (phase IN ('before','during','after'));
ALTER TABLE diary_entries ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE diary_entries ADD COLUMN IF NOT EXISTS author_name TEXT;
ALTER TABLE diary_entries ADD COLUMN IF NOT EXISTS trip_snapshot_json JSONB;
ALTER TABLE diary_entries ADD COLUMN IF NOT EXISTS clone_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE diary_entries ADD COLUMN IF NOT EXISTS verified_trip BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE diary_entries ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_diary_entries_slug ON diary_entries(slug) WHERE slug IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_diary_entries_public ON diary_entries(is_public, published_at);
