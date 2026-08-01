-- Add qr_secrate_key to mobile users for QR secret-based mobile flow
ALTER TABLE IF EXISTS livegen.mobile_users
ADD COLUMN IF NOT EXISTS qr_secrate_key text;

-- Backfill existing rows with a deterministic value when missing.
-- This keeps the script SQL-only and avoids app-level dependencies.
UPDATE livegen.mobile_users
SET qr_secrate_key = CONCAT('MQR-', UPPER(SUBSTRING(MD5(RANDOM()::text || record_id::text || NOW()::text), 1, 16)))
WHERE COALESCE(TRIM(qr_secrate_key), '') = '';

-- Enforce uniqueness for non-null/non-empty values.
CREATE UNIQUE INDEX IF NOT EXISTS ux_mobile_users_qr_secrate_key
ON livegen.mobile_users (qr_secrate_key)
WHERE qr_secrate_key IS NOT NULL AND TRIM(qr_secrate_key) <> '';
