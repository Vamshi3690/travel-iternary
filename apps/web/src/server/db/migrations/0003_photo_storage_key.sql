-- Track the S3/R2 object key for uploaded photos so private buckets can
-- mint presigned download URLs and safely delete objects on removal.

ALTER TABLE photos ADD COLUMN IF NOT EXISTS storage_key TEXT;
