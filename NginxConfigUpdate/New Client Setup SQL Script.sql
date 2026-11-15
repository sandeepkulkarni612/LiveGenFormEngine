-- ============================================================
-- LIVEGEN: COPY PRODUCTION DATABASE TO DEVELOPMENT
-- Source: livegenformenginedbv3_prod
-- Target: livegen_dev
--
-- IMPORTANT:
-- Execute this script in pgAdmin Query Tool connected
-- to the postgres database.
-- Do NOT wrap CREATE DATABASE in BEGIN / COMMIT.
-- ============================================================

-- Step 1 give the new database name and execute one by one

-- ============================================================
-- 1. Verify the current database.
-- ============================================================
SELECT current_database() AS connected_database;

-- Expected: postgres


-- ============================================================
-- 2. Terminate existing connections to the source database.
-- ============================================================
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname = 'livegenformenginedbv3_prod'
  AND pid <> pg_backend_pid();


-- ============================================================
-- 3. Temporarily prevent new connections to production.
-- ============================================================
ALTER DATABASE livegenformenginedbv3_prod
WITH ALLOW_CONNECTIONS = false;


-- ============================================================
-- 4. Terminate any remaining sessions.
-- ============================================================
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname = 'livegenformenginedbv3_prod'
  AND pid <> pg_backend_pid();

-- ============================================================
-- 5. Create the development database as a copy of production.
-- Execute this statement separately if pgAdmin reports
-- that the command cannot run inside a transaction block.
-- ============================================================

CREATE DATABASE livegen_dev
WITH TEMPLATE livegenformenginedbv3_prod
OWNER postgres;

-- ============================================================
-- 6. Re-enable connections to production.
-- ============================================================
ALTER DATABASE livegenformenginedbv3_prod
WITH ALLOW_CONNECTIONS = true;

-- ============================================================
-- 7. Verify both databases exist.
-- ============================================================
SELECT datname AS database_name
FROM pg_database
WHERE datname IN (
    'livegenformenginedbv3_prod',
    'livegen_dev'
)
ORDER BY datname;


-- ============================================================
--Step 2: Connect to livegen_dev in pgAdmin

--After Step 1 succeeds:

--Navigate to Servers → PostgreSQL → Databases.
--Right-click Databases and refresh.
--Locate livegen_dev.
--Right-click livegen_dev.
--Select Query Tool.
--Verify the connection:

-- ============================================================

--  Step 3 Execute one time
-- ============================================================
-- LIVEGEN DEVELOPMENT DATABASE CLEANUP
-- Target database: livegen_dev
-- ============================================================

-- 1. Verify the active database.
SELECT current_database() AS connected_database;

-- STOP if the result is not livegen_dev.


-- 2. Start the cleanup transaction.
BEGIN;


-- ============================================================
-- 3. TRUNCATE THE SPECIFIED TABLES
-- ============================================================

TRUNCATE TABLE
    livegen.check_box_list_data,
    livegen.email_jobs,
    livegen.form_css,
    livegen.form_document_details,
    livegen.form_fields_information,
    livegen.form_grid_table_info,
    livegen.form_update_history,
    livegen.form_update_otps,
    livegen.login_using_email_otp,
    livegen.mobile_jobs,
    livegen.mobile_users,
    livegen.notifications,
    livegen.role_form_access,
    livegen.tenant_domain_mapping,
    livegen.user_registration
CASCADE;


-- ============================================================
-- 4. DROP ALL SCHEMAS STARTING WITH user_
-- ============================================================

DO $$
DECLARE
    sch RECORD;
BEGIN
    FOR sch IN
        SELECT schema_name
        FROM information_schema.schemata
        WHERE schema_name LIKE 'user\_%' ESCAPE '\'
          AND schema_name <> 'information_schema'
          AND schema_name NOT LIKE 'pg\_%' ESCAPE '\'
    LOOP
        EXECUTE format(
            'DROP SCHEMA IF EXISTS %I CASCADE',
            sch.schema_name
        );

        RAISE NOTICE 'Dropped schema: %', sch.schema_name;
    END LOOP;
END $$;


-- ============================================================
-- 5. COMMIT CLEANUP
-- ============================================================

COMMIT;


-- ============================================================
-- 6. VERIFY REMAINING user_* SCHEMAS
-- Expected result: zero rows.
-- ============================================================

SELECT schema_name
FROM information_schema.schemata
WHERE schema_name LIKE 'user\_%' ESCAPE '\'
ORDER BY schema_name;


-- ============================================================
-- 7. VERIFY DATABASE
-- ============================================================

SELECT current_database() AS connected_database;



-- ============================================================
-- After Step 3 finishes, verify the specified tables have no remaining rows.
-- ============================================================

SELECT
    'check_box_list_data' AS table_name,
    COUNT(*) AS row_count
FROM livegen.check_box_list_data

UNION ALL
SELECT 'email_jobs', COUNT(*) FROM livegen.email_jobs
UNION ALL
SELECT 'form_css', COUNT(*) FROM livegen.form_css
UNION ALL
SELECT 'form_document_details', COUNT(*) FROM livegen.form_document_details
UNION ALL
SELECT 'form_fields_information', COUNT(*) FROM livegen.form_fields_information
UNION ALL
SELECT 'form_grid_table_info', COUNT(*) FROM livegen.form_grid_table_info
UNION ALL
SELECT 'form_update_history', COUNT(*) FROM livegen.form_update_history
UNION ALL
SELECT 'form_update_otps', COUNT(*) FROM livegen.form_update_otps
UNION ALL
SELECT 'login_using_email_otp', COUNT(*) FROM livegen.login_using_email_otp
UNION ALL
SELECT 'mobile_jobs', COUNT(*) FROM livegen.mobile_jobs
UNION ALL
SELECT 'mobile_users', COUNT(*) FROM livegen.mobile_users
UNION ALL
SELECT 'notifications', COUNT(*) FROM livegen.notifications
UNION ALL
SELECT 'role_form_access', COUNT(*) FROM livegen.role_form_access
UNION ALL
SELECT 'tenant_domain_mapping', COUNT(*) FROM livegen.tenant_domain_mapping
UNION ALL
SELECT 'user_registration', COUNT(*) FROM livegen.user_registration;
