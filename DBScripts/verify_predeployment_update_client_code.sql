-- Post-deployment verification for predeployment_update_client_code.sql.

SELECT set_config('livegen.client_code', :'client_code', false);
SELECT set_config('livegen.db_name', :'db_name', false);

DO $$
DECLARE
    target_db text := current_setting('livegen.db_name');
    target_code text := upper(trim(current_setting('livegen.client_code')));
    active_rows integer;
BEGIN
    IF current_database() <> target_db THEN
        RAISE EXCEPTION 'Database mismatch: expected %, connected to %.', target_db, current_database();
    END IF;

    IF length(target_code) <> 4 THEN
        RAISE EXCEPTION 'Client code must contain exactly 4 characters; received %.', target_code;
    END IF;

    SELECT count(*)
    INTO active_rows
    FROM livegen.client
    WHERE client_id = 1001
      AND is_delete = FALSE
      AND client_code = target_code;

    IF active_rows <> 1 THEN
        RAISE EXCEPTION 'Expected one active client row with client_id 1001 and client_code %; found %.',
            target_code, active_rows;
    END IF;
END
$$;
