#!/bin/bash

set -Eeuo pipefail

# ============================================================
# LIVEGEN: PRODUCTION TO MULTIPLE DEVELOPMENT DATABASES
# ============================================================

SOURCE_DB="livegenformenginedbv3_prod"
PG_USER="postgres"

TARGET_DATABASES=(
	"livegen_test_prod"
)

# ============================================================
# DATABASE CLEANUP SQL
# ============================================================

CLEANUP_SQL=$(cat <<'SQL'

BEGIN;

TRUNCATE TABLE
    livegen.check_box_list_data,
    livegen.email_jobs,
    livegen.employee_document_categories,
    livegen.employee_document_category_seed_state,
    livegen.employee_document_events,
    livegen.employee_documents,
    livegen.form_audit_events,
    livegen.form_css,
    livegen.form_document_details,
    livegen.form_fields_information,
    livegen.form_grid_table_info,
    livegen.form_update_history,
    livegen.form_update_otps,
    livegen.form_workflow_actions,
    livegen.form_workflow_definitions,
    livegen.form_workflow_instances,
    livegen.leave_balances,
    livegen.leave_requests,
    livegen.leave_types,
    livegen.login_using_email_otp,
    livegen.mobile_jobs,
    livegen.mobile_offline_sync_requests,
    livegen.mobile_users,
    livegen.notifications,
    livegen.role_form_access,
    livegen.roles,
    livegen.user_registration
CASCADE;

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

INSERT INTO livegen.roles
    (name, description, created_by)
VALUES
    ('Admin', 'Full access to all forms and settings', 'system'),
    ('User', 'Standard user with access to assigned forms', 'system')
ON CONFLICT DO NOTHING;

COMMIT;

SQL
)

# ============================================================
# STEP 1: VERIFY POSTGRESQL CONNECTION
# ============================================================

echo ""
echo "============================================"
echo " LIVEGEN DATABASE CLONING STARTED"
echo "============================================"

psql -X -v ON_ERROR_STOP=1 \
    -U "$PG_USER" \
    -d postgres \
    -c "SELECT current_database();"

# ============================================================
# STEP 2: CHECK SOURCE DATABASE
# ============================================================

echo ""
echo "Checking production database..."

psql -X -v ON_ERROR_STOP=1 \
    -U "$PG_USER" \
    -d postgres \
    -c "SELECT datname FROM pg_database WHERE datname = '$SOURCE_DB';"

# ============================================================
# STEP 3: TERMINATE PRODUCTION CONNECTIONS
# ============================================================

echo ""
echo "Terminating production connections..."

psql -X -v ON_ERROR_STOP=1 \
    -U "$PG_USER" \
    -d postgres \
    -c "
    SELECT pg_terminate_backend(pid)
    FROM pg_stat_activity
    WHERE datname = '$SOURCE_DB'
      AND pid <> pg_backend_pid();
    "

# ============================================================
# STEP 4: DISABLE PRODUCTION CONNECTIONS
# ============================================================

echo ""
echo "Disabling production connections..."

psql -X -v ON_ERROR_STOP=1 \
    -U "$PG_USER" \
    -d postgres \
    -c "ALTER DATABASE \"$SOURCE_DB\" WITH ALLOW_CONNECTIONS = false;"

# Always restore production connections, even if cloning fails.
restore_production() {
    echo ""
    echo "Restoring production database connections..."

    psql -X -U "$PG_USER" -d postgres \
        -c "ALTER DATABASE \"$SOURCE_DB\" WITH ALLOW_CONNECTIONS = true;" \
        || echo "WARNING: Could not restore production connections!"
}

trap restore_production EXIT

# ============================================================
# STEP 5: CREATE DATABASE COPIES
# ============================================================

echo ""
echo "Creating database copies..."

for DB in "${TARGET_DATABASES[@]}"
do

    echo ""
    echo "Creating: $DB"

    # Terminate existing target connections if database exists.
    psql -X -v ON_ERROR_STOP=1 -U "$PG_USER" -d postgres \
        -c "SELECT pg_terminate_backend(pid)
            FROM pg_stat_activity
            WHERE datname = '$DB'
              AND pid <> pg_backend_pid();"

    # Remove existing target database.
    psql -X -v ON_ERROR_STOP=1 -U "$PG_USER" -d postgres \
        -c "DROP DATABASE IF EXISTS \"$DB\";"

    # Create fresh production copy.
    psql -X -v ON_ERROR_STOP=1 -U "$PG_USER" -d postgres \
        -c "CREATE DATABASE \"$DB\"
            WITH TEMPLATE \"$SOURCE_DB\"
            OWNER \"$PG_USER\";"

    echo "SUCCESS: $DB created."

done

# ============================================================
# STEP 6: RESTORE PRODUCTION CONNECTIONS
# ============================================================

restore_production
trap - EXIT

echo ""
echo "Production connections restored."

# ============================================================
# STEP 7: CLEAN EACH TARGET DATABASE
# ============================================================

for DB in "${TARGET_DATABASES[@]}"
do

    echo ""
    echo "============================================"
    echo " CLEANING DATABASE: $DB"
    echo "============================================"

    psql -X -v ON_ERROR_STOP=1 \
        -U "$PG_USER" \
        -d "$DB" \
        -c "SELECT current_database();"

    psql -X -v ON_ERROR_STOP=1 \
        -U "$PG_USER" \
        -d "$DB" \
        -c "$CLEANUP_SQL"

    echo "SUCCESS: $DB cleaned."

done

# ============================================================
# STEP 8: FINAL DATABASE VERIFICATION
# ============================================================

echo ""
echo "============================================"
echo " DATABASE VERIFICATION"
echo "============================================"

psql -X -v ON_ERROR_STOP=1 -U "$PG_USER" -d postgres \
    -c "
    SELECT datname AS database_name
    FROM pg_database
    WHERE datname IN (
        'livegenformenginedbv3_prod',
        'livegen_demo_dev',
        'livegen_demo_qa',
        'livegen_demo_uat',
        'livegen_demo_sand',
        'livegen_demo_sneh',
        'livegen_demo_sart',
        'livegen_demo_dnya'
    )
    ORDER BY datname;
    "

# ============================================================
# STEP 9: VERIFY TABLE COUNTS IN ALL TARGET DATABASES
# ============================================================

for DB in "${TARGET_DATABASES[@]}"
do

    echo ""
    echo "============================================"
    echo " VERIFYING: $DB"
    echo "============================================"

    psql -X -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$DB" -c "

    SELECT 'check_box_list_data' AS table_name, COUNT(*) AS row_count FROM livegen.check_box_list_data
    UNION ALL SELECT 'email_jobs', COUNT(*) FROM livegen.email_jobs
    UNION ALL SELECT 'employee_document_categories', COUNT(*) FROM livegen.employee_document_categories
    UNION ALL SELECT 'employee_document_category_seed_state', COUNT(*) FROM livegen.employee_document_category_seed_state
    UNION ALL SELECT 'employee_document_events', COUNT(*) FROM livegen.employee_document_events
    UNION ALL SELECT 'employee_documents', COUNT(*) FROM livegen.employee_documents
    UNION ALL SELECT 'form_audit_events', COUNT(*) FROM livegen.form_audit_events
    UNION ALL SELECT 'form_css', COUNT(*) FROM livegen.form_css
    UNION ALL SELECT 'form_document_details', COUNT(*) FROM livegen.form_document_details
    UNION ALL SELECT 'form_fields_information', COUNT(*) FROM livegen.form_fields_information
    UNION ALL SELECT 'form_grid_table_info', COUNT(*) FROM livegen.form_grid_table_info
    UNION ALL SELECT 'form_update_history', COUNT(*) FROM livegen.form_update_history
    UNION ALL SELECT 'form_update_otps', COUNT(*) FROM livegen.form_update_otps
    UNION ALL SELECT 'form_workflow_actions', COUNT(*) FROM livegen.form_workflow_actions
    UNION ALL SELECT 'form_workflow_definitions', COUNT(*) FROM livegen.form_workflow_definitions
    UNION ALL SELECT 'form_workflow_instances', COUNT(*) FROM livegen.form_workflow_instances
    UNION ALL SELECT 'leave_balances', COUNT(*) FROM livegen.leave_balances
    UNION ALL SELECT 'leave_requests', COUNT(*) FROM livegen.leave_requests
    UNION ALL SELECT 'leave_types', COUNT(*) FROM livegen.leave_types
    UNION ALL SELECT 'login_using_email_otp', COUNT(*) FROM livegen.login_using_email_otp
    UNION ALL SELECT 'mobile_jobs', COUNT(*) FROM livegen.mobile_jobs
    UNION ALL SELECT 'mobile_offline_sync_requests', COUNT(*) FROM livegen.mobile_offline_sync_requests
    UNION ALL SELECT 'mobile_users', COUNT(*) FROM livegen.mobile_users
    UNION ALL SELECT 'notifications', COUNT(*) FROM livegen.notifications
    UNION ALL SELECT 'role_form_access', COUNT(*) FROM livegen.role_form_access
    UNION ALL SELECT 'roles', COUNT(*) FROM livegen.roles
    UNION ALL SELECT 'user_registration', COUNT(*) FROM livegen.user_registration
    ORDER BY table_name;

    "

done

echo ""
echo "============================================"
echo " LIVEGEN DATABASE CLONING COMPLETED"
echo "============================================"
