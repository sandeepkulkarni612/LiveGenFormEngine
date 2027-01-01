-- Post-deployment verification for postdeployment_update_livegen_ai_settings.sql.

SELECT set_config('livegen.client_code', :'client_code', false);
SELECT set_config('livegen.db_name', :'db_name', false);

DO $$
DECLARE
    target_db text := current_setting('livegen.db_name');
    selected_client_code text := trim(current_setting('livegen.client_code'));
    expected_client_code text := upper(trim(current_setting('livegen.client_code')));
    is_demo_environment boolean := lower(trim(current_setting('livegen.client_code'))) IN
        ('dev', 'qa', 'uat', 'prod');
    active_rows integer;
BEGIN
    IF current_database() <> target_db THEN
        RAISE EXCEPTION 'Database mismatch: expected %, connected to %.', target_db, current_database();
    END IF;

    IF selected_client_code = '' THEN
        RAISE EXCEPTION 'A client code must be selected for this database verification.';
    END IF;

    SELECT count(*)
    INTO active_rows
    FROM livegen.client
    WHERE client_id = 1001
      AND is_delete = FALSE
      AND livegen_ai_settings->>'BaseUrl' = 'http://192.168.0.99:11434/v1/models'
      AND livegen_ai_settings->>'Model' = 'qwen2.5-coder:7b'
      AND (is_demo_environment OR client_code = expected_client_code);

    IF active_rows <> 1 THEN
        RAISE EXCEPTION 'Expected one active client row with the LiveGenAI settings; found %.', active_rows;
    END IF;
END
$$;
