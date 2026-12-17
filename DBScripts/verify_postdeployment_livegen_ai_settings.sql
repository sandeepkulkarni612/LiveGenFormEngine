-- Post-deployment verification for postdeployment_update_livegen_ai_settings.sql.

SELECT set_config('livegen.client_id', :'client_id', false);
SELECT set_config('livegen.db_name', :'db_name', false);

DO $$
DECLARE
    target_db text := current_setting('livegen.db_name');
    selected_client text := trim(current_setting('livegen.client_id'));
    expected_client_code text := upper(trim(current_setting('livegen.client_id')));
    is_demo_environment boolean := lower(trim(current_setting('livegen.client_id'))) IN
        ('dev', 'qa', 'uat', 'prod');
    active_rows integer;
BEGIN
    IF current_database() <> target_db THEN
        RAISE EXCEPTION 'Database mismatch: expected %, connected to %.', target_db, current_database();
    END IF;

    IF selected_client = '' THEN
        RAISE EXCEPTION 'A client must be selected for this database verification.';
    END IF;

    SELECT count(*)
    INTO active_rows
    FROM livegen.client
    WHERE client_id = 1001
      AND is_delete = FALSE
      AND livegen_ai_settings->>'BaseUrl' = 'http://127.0.0.1:11434/v1'
      AND livegen_ai_settings->>'Model' = 'qwen3-coder:30b'
      AND (is_demo_environment OR client_code = expected_client_code);

    IF active_rows <> 1 THEN
        RAISE EXCEPTION 'Expected one active client row with the LiveGenAI settings; found %.', active_rows;
    END IF;
END
$$;
