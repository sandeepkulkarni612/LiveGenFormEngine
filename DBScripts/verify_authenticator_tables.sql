-- Verification for create_authenticator_tables.sql.

DO $$
BEGIN
    IF to_regclass('livegen.authenticator_devices') IS NULL
       OR to_regclass('livegen.authenticator_login_requests') IS NULL
       OR to_regclass('livegen.authenticator_login_request_devices') IS NULL THEN
        RAISE EXCEPTION 'One or more authenticator tables are missing.';
    END IF;

    IF NOT EXISTS
    (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'livegen'
          AND table_name = 'client'
          AND column_name = 'authenticator_settings'
    ) THEN
        RAISE EXCEPTION 'Column livegen.client.authenticator_settings is missing.';
    END IF;
END
$$;

-- Fails if the API database role cannot read the columns that login depends on.
SELECT device_id, client_id, user_email, revoked_at
FROM livegen.authenticator_devices
LIMIT 0;
