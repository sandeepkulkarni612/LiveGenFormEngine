-- Pre-deployment: update the active client code for the selected environment.
-- psql variables supplied by client-database-deployment.sh:
--   :'client_code' - uppercase basename of the environment file, for example dnya.env -> DNYA
--   :'db_name'   - dedicated database name from the client environment file

BEGIN;

SELECT set_config('livegen.client_code', :'client_code', false);
SELECT set_config('livegen.db_name', :'db_name', false);

DO $$
DECLARE
    target_db text := current_setting('livegen.db_name');
    target_code text := upper(trim(current_setting('livegen.client_code')));
    affected_rows integer;
BEGIN
    IF current_database() <> target_db THEN
        RAISE EXCEPTION 'Database mismatch: expected %, connected to %.', target_db, current_database();
    END IF;

    IF length(target_code) <> 4 THEN
        RAISE EXCEPTION 'Client code must contain exactly 4 characters; received %.', target_code;
    END IF;

    UPDATE livegen.client
    SET client_code = target_code,
        updated_date = CURRENT_TIMESTAMP
    WHERE client_id = 1001
      AND is_delete = FALSE;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    IF affected_rows <> 1 THEN
        RAISE EXCEPTION 'Expected one active client row with client_id 1001; updated %.', affected_rows;
    END IF;
END
$$;

COMMIT;
