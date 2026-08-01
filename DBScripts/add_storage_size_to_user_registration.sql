-- ============================================================
-- Migration: Add per-user cloud drive storage quota
-- Table    : livegen.user_registration
-- Column   : storage_size_bytes (BIGINT)
-- Default  : 15 GB
-- ============================================================

ALTER TABLE livegen.user_registration
    ADD COLUMN IF NOT EXISTS storage_size_bytes BIGINT;

ALTER TABLE livegen.user_registration
    ALTER COLUMN storage_size_bytes SET DEFAULT 16106127360;

UPDATE livegen.user_registration
SET storage_size_bytes = 16106127360
WHERE storage_size_bytes IS NULL;

ALTER TABLE livegen.user_registration
    ALTER COLUMN storage_size_bytes SET NOT NULL;

COMMENT ON COLUMN livegen.user_registration.storage_size_bytes
    IS 'Per-user cloud drive storage quota in bytes. Default 15 GB (16106127360).';

-- Verify
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'livegen'
  AND table_name   = 'user_registration'
  AND column_name  = 'storage_size_bytes';
