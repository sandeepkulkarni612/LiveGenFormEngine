-- Update one existing active client record.
-- Replace every placeholder and verify values against the target database before running.
-- id, record_id, is_delete, created_by, and created_date are preserved.
-- Sensitive settings are placeholders only; supply values through a secure channel.

BEGIN;

DO $$
DECLARE
    affected_rows integer;
BEGIN
    UPDATE livegen.client
    SET
        item_level = '<NEW_ITEM_LEVEL>',
        parent_level = '<NEW_PARENT_LEVEL>',
        task_level = '<NEW_TASK_LEVEL>',
        client_id = <NEW_CLIENT_ID>,
        client_code = '<NEW_CLIENT_CODE>',
        form_name = '<NEW_FORM_NAME>',
        form_code = '<NEW_FORM_CODE>',
        form_version = '<NEW_FORM_VERSION>',
        user_email = '<NEW_USER_EMAIL>',
        user_first_name = '<NEW_USER_FIRST_NAME>',
        user_last_name = '<NEW_USER_LAST_NAME>',
        latitude = '<NEW_LATITUDE>'::numeric,
        longitude = '<NEW_LONGITUDE>'::numeric,
        request_start_time = '<NEW_REQUEST_START_TIME>'::timestamp,
        process_time = <NEW_PROCESS_TIME>,
        request_complete_time = '<NEW_REQUEST_COMPLETE_TIME>'::timestamp,
        is_active = <TRUE_OR_FALSE>,
        updated_by = '<UPDATED_BY>',
        updated_date = CURRENT_TIMESTAMP,
        first_name = '<NEW_FIRST_NAME>',
        last_name = '<NEW_LAST_NAME>',
        email = '<NEW_EMAIL>',
        mobile = '<NEW_MOBILE>',
        organization_name = '<NEW_ORGANIZATION_NAME>',
        office_address = '<NEW_OFFICE_ADDRESS>',
        office_contact = '<NEW_OFFICE_CONTACT>',
        support_mail = '<NEW_SUPPORT_MAIL>',
        support_contact = '<NEW_SUPPORT_CONTACT>',
        smtp_settings = '<NEW_SMTP_SETTINGS>',
        jwt_token_setting = '<NEW_JWT_TOKEN_SETTING>',
        adobe_pdf_report_convert_setting = '<NEW_ADOBE_PDF_REPORT_CONVERT_SETTING>',
        file_upload_settings = '<NEW_FILE_UPLOAD_SETTINGS>',
        session_time_in_minute = <NEW_SESSION_TIME_IN_MINUTE>,
        cloud_drive = '<NEW_CLOUD_DRIVE>',
        logo = '<NEW_LOGO>',
        livegen_ai_settings = '<NEW_LIVEGEN_AI_SETTINGS_JSON>'::jsonb
    WHERE record_id = '<EXISTING_RECORD_ID>'::uuid
      AND is_delete = FALSE;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    IF affected_rows <> 1 THEN
        RAISE EXCEPTION 'Expected to update exactly one active client record; updated %.', affected_rows;
    END IF;
END
$$;

COMMIT;
