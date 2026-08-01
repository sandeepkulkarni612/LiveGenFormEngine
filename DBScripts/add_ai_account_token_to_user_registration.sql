-- ============================================================
-- Migration: Add ai_account and ai_token columns to
--            livegen.user_registration
-- Purpose  : Allow each user to store their own AI service
--            account identifier and API token so they can
--            update them at any time from their profile.
-- Run once against: livegenformenginedbv3
-- ============================================================

ALTER TABLE livegen.user_registration
    ADD COLUMN IF NOT EXISTS ai_account VARCHAR(255) NULL,   -- AI service account / username (e.g. GitHub username)
    ADD COLUMN IF NOT EXISTS ai_token   TEXT         NULL;   -- AI service API token / PAT (user-configurable)

-- Optional: add a comment on each column for clarity
COMMENT ON COLUMN livegen.user_registration.ai_account
    IS 'AI service account identifier (e.g. GitHub username or org) configured by the user';

COMMENT ON COLUMN livegen.user_registration.ai_token
    IS 'AI service API token / Personal Access Token configured by the user; store encrypted at the application layer';

-- Verify
SELECT column_name, data_type, character_maximum_length, is_nullable
FROM information_schema.columns
WHERE table_schema = 'livegen'
  AND table_name   = 'user_registration'
  AND column_name  IN ('ai_account', 'ai_token');
