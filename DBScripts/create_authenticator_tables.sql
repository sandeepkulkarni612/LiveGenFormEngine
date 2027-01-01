BEGIN;

CREATE SCHEMA IF NOT EXISTS livegen;

ALTER TABLE livegen.client
    ADD COLUMN IF NOT EXISTS authenticator_settings JSONB;

DO $$
DECLARE
    legacy_public_key TEXT;
    legacy_private_key_encrypted TEXT;
    legacy_subject TEXT;
    configured_clients BIGINT;
BEGIN
    IF to_regclass('livegen.authenticator_settings') IS NOT NULL THEN
        EXECUTE $sql$
            SELECT vapid_public_key, vapid_private_key_encrypted, vapid_subject
            FROM livegen.authenticator_settings
            WHERE settings_id = 1
        $sql$
        INTO legacy_public_key, legacy_private_key_encrypted, legacy_subject;

        IF legacy_public_key IS NOT NULL THEN
            UPDATE livegen.client
            SET authenticator_settings = jsonb_build_object(
                    'vapidPublicKey', legacy_public_key,
                    'vapidPrivateKeyEncrypted', legacy_private_key_encrypted,
                    'vapidSubject', legacy_subject
                )
            WHERE is_delete = FALSE
              AND authenticator_settings IS NULL;

            SELECT COUNT(*)
            INTO configured_clients
            FROM livegen.client
            WHERE is_delete = FALSE
              AND authenticator_settings IS NOT NULL;

            IF configured_clients = 0 THEN
                RAISE EXCEPTION 'Cannot migrate authenticator settings because there are no active client rows.';
            END IF;
        END IF;

        DROP TABLE livegen.authenticator_settings;
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS livegen.authenticator_devices
(
    device_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id INTEGER NOT NULL,
    user_email TEXT NOT NULL,
    device_name VARCHAR(80) NOT NULL,
    subscription_hash CHAR(64) NOT NULL,
    subscription_encrypted TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ NULL,
    revoked_at TIMESTAMPTZ NULL,
    CONSTRAINT uq_authenticator_devices_client_user_subscription
        UNIQUE (client_id, user_email, subscription_hash)
);

ALTER TABLE livegen.authenticator_devices
    ADD COLUMN IF NOT EXISTS client_id INTEGER;

WITH unique_user_clients AS
(
    SELECT LOWER(email) AS normalized_email, MIN(client_id) AS client_id
    FROM livegen.user_registration
    WHERE client_id IS NOT NULL
      AND email IS NOT NULL
      AND is_delete = FALSE
    GROUP BY LOWER(email)
    HAVING COUNT(DISTINCT client_id) = 1
)
UPDATE livegen.authenticator_devices device
SET client_id = user_client.client_id
FROM unique_user_clients user_client
WHERE device.client_id IS NULL
  AND LOWER(device.user_email) = user_client.normalized_email;

UPDATE livegen.authenticator_devices
SET revoked_at = COALESCE(revoked_at, NOW())
WHERE client_id IS NULL;

ALTER TABLE livegen.authenticator_devices
    DROP CONSTRAINT IF EXISTS uq_authenticator_devices_user_subscription;

DO $$
BEGIN
    IF NOT EXISTS
    (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'livegen.authenticator_devices'::regclass
          AND conname = 'uq_authenticator_devices_client_user_subscription'
    ) THEN
        ALTER TABLE livegen.authenticator_devices
            ADD CONSTRAINT uq_authenticator_devices_client_user_subscription
            UNIQUE (client_id, user_email, subscription_hash);
    END IF;
END
$$;

DROP INDEX IF EXISTS livegen.ix_authenticator_devices_user_active;
CREATE INDEX ix_authenticator_devices_user_active
    ON livegen.authenticator_devices (client_id, user_email)
    WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS livegen.authenticator_login_requests
(
    request_hash CHAR(64) PRIMARY KEY,
    client_id INTEGER NOT NULL,
    user_email TEXT NOT NULL,
    login_type VARCHAR(20) NOT NULL,
    confirmation_code CHAR(6) NOT NULL,
    user_agent VARCHAR(512) NOT NULL DEFAULT '',
    ip_address VARCHAR(64) NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    approved_at TIMESTAMPTZ NULL,
    consumed_at TIMESTAMPTZ NULL,
    CONSTRAINT ck_authenticator_login_requests_status
        CHECK (status IN ('pending', 'approved', 'denied', 'cancelled', 'expired', 'delivery_failed', 'consumed'))
);

ALTER TABLE livegen.authenticator_login_requests
    ADD COLUMN IF NOT EXISTS client_id INTEGER;

WITH unique_user_clients AS
(
    SELECT LOWER(email) AS normalized_email, MIN(client_id) AS client_id
    FROM livegen.user_registration
    WHERE client_id IS NOT NULL
      AND email IS NOT NULL
      AND is_delete = FALSE
    GROUP BY LOWER(email)
    HAVING COUNT(DISTINCT client_id) = 1
)
UPDATE livegen.authenticator_login_requests request
SET client_id = user_client.client_id
FROM unique_user_clients user_client
WHERE request.client_id IS NULL
  AND LOWER(request.user_email) = user_client.normalized_email;

UPDATE livegen.authenticator_login_requests
SET status = 'expired'
WHERE client_id IS NULL
  AND status IN ('pending', 'approved');

DROP INDEX IF EXISTS livegen.ix_authenticator_login_requests_user_created;
CREATE INDEX ix_authenticator_login_requests_user_created
    ON livegen.authenticator_login_requests (client_id, user_email, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_authenticator_login_requests_expiry
    ON livegen.authenticator_login_requests (expires_at)
    WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS livegen.authenticator_login_request_devices
(
    request_hash CHAR(64) NOT NULL
        REFERENCES livegen.authenticator_login_requests (request_hash) ON DELETE CASCADE,
    device_id UUID NOT NULL
        REFERENCES livegen.authenticator_devices (device_id) ON DELETE CASCADE,
    approval_token_hash CHAR(64) NOT NULL,
    failed_attempts SMALLINT NOT NULL DEFAULT 0,
    decided_at TIMESTAMPTZ NULL,
    PRIMARY KEY (request_hash, device_id)
);

CREATE INDEX IF NOT EXISTS ix_authenticator_request_devices_token
    ON livegen.authenticator_login_request_devices (request_hash, approval_token_hash);

COMMIT;
