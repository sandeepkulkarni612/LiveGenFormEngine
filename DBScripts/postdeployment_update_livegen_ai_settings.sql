-- Post-deployment: update Ollama settings for the selected client database.
-- psql variables supplied by client-database-deployment.sh:
--   :'client_code' - uppercase basename of the environment file, for example dnya.env -> DNYA
--   :'db_name'   - dedicated database name from the client environment file

BEGIN;

SELECT set_config('livegen.client_code', :'client_code', false);
SELECT set_config('livegen.db_name', :'db_name', false);

DO $$
DECLARE
    target_db text := current_setting('livegen.db_name');
    selected_client_code text := trim(current_setting('livegen.client_code'));
    current_settings jsonb;
    affected_rows integer;
BEGIN
    IF current_database() <> target_db THEN
        RAISE EXCEPTION 'Database mismatch: expected %, connected to %.', target_db, current_database();
    END IF;

    IF selected_client_code = '' THEN
        RAISE EXCEPTION 'A client code must be selected for this database update.';
    END IF;

    SELECT livegen_ai_settings
    INTO current_settings
    FROM livegen.client
    WHERE client_id = 1001
      AND is_delete = FALSE;

    IF current_settings IS NULL THEN
        RAISE EXCEPTION 'The active client_id 1001 row does not contain LiveGenAI settings.';
    END IF;

    IF jsonb_typeof(current_settings) <> 'object'
       OR jsonb_typeof(current_settings->'Temperature') <> 'number'
       OR jsonb_typeof(current_settings->'MaxTokens') <> 'number'
       OR (current_settings->>'MaxTokens') !~ '^[0-9]+$' THEN
        RAISE EXCEPTION 'LiveGenAI settings must contain numeric Temperature and MaxTokens.';
    END IF;

    IF (current_settings->>'Temperature')::numeric < 0
       OR (current_settings->>'MaxTokens')::numeric <= 0
       OR (current_settings->>'MaxTokens')::numeric <>
          trunc((current_settings->>'MaxTokens')::numeric) THEN
        RAISE EXCEPTION 'LiveGenAI Temperature must be non-negative and MaxTokens a positive integer.';
    END IF;

    UPDATE livegen.client
    SET livegen_ai_settings =
            jsonb_set(
                jsonb_set(
                    current_settings,
                    '{BaseUrl}',
                    to_jsonb('http://127.0.0.1:11434/v1/models'::text),
                    true
                ),
                '{Model}',
                to_jsonb('qwen2.5-coder:7b'::text),
                true
            ),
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
