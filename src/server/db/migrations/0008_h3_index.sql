-- Add Uber H3 resolution-9 spatial index column on spots (location table).
-- Idempotent and safe for both PostgreSQL (Neon) and embedded PGlite.

ALTER TABLE spots ADD COLUMN IF NOT EXISTS h3_index VARCHAR(15);

CREATE INDEX IF NOT EXISTS idx_spots_h3_index ON spots(h3_index);
