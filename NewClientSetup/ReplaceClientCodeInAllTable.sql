
--STEP 1
SELECT current_database();

--STEP 2 Client code check in all table
 SELECT
    table_schema,
    table_name,
    data_type
FROM information_schema.columns
WHERE column_name = 'client_id'
  AND table_schema NOT IN ('pg_catalog', 'information_schema')
  AND table_name <> 'client'
ORDER BY table_schema, table_name;


-- STEP 3 Replace Client code in all table
BEGIN;

DO $$
DECLARE
    r RECORD;
    v_old_code TEXT := 'SAND';
    v_new_code TEXT := 'DEMO';
    v_rows BIGINT;
BEGIN
    FOR r IN
        SELECT
            c.table_schema,
            c.table_name,
            c.data_type,
            c.udt_name
        FROM information_schema.columns c
        JOIN information_schema.tables t
          ON t.table_schema = c.table_schema
         AND t.table_name = c.table_name
        WHERE c.column_name = 'client_id'
          AND t.table_type = 'BASE TABLE'
          AND c.table_schema NOT IN (
              'information_schema',
              'pg_catalog'
          )
          AND c.table_name <> 'client'
        ORDER BY c.table_schema, c.table_name
    LOOP
        IF r.data_type IN ('character varying', 'text', 'character') THEN

            EXECUTE format(
                'UPDATE %I.%I
                 SET client_id = $1
                 WHERE client_id = $2',
                r.table_schema,
                r.table_name
            )
            USING v_new_code, v_old_code;

            GET DIAGNOSTICS v_rows = ROW_COUNT;

            RAISE NOTICE 'UPDATED: %.% = % rows',
                r.table_schema, r.table_name, v_rows;

        ELSIF r.data_type = 'integer' THEN

            RAISE NOTICE 'SKIPPED INTEGER: %.%',
                r.table_schema, r.table_name;

        ELSE

            RAISE NOTICE 'SKIPPED UNSUPPORTED TYPE: %.% (%)',
                r.table_schema, r.table_name, r.data_type;

        END IF;
    END LOOP;
END $$;

-- Review NOTICE messages before deciding.
-- COMMIT;
-- ROLLBACK;
