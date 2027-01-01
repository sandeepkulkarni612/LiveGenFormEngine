-- Creates one QA regression form containing every control covered by
-- ClientApplicationV3/src/app/pages/form-builder/dynamic-field/dynamic-field.component.spec.ts.
--
-- Before running:
--   1. Replace the email below with the QA_E2E_EMAIL account.
--   2. Run this script against the QA database only.
--   3. The QA account must be active and have a valid user_schema_name and client_code.
--
-- This mirrors DatabaseRepository.CreateForm: form_css row, account-schema data table,
-- and form_grid_table_info rows. It creates no sample records and refuses a duplicate
-- form code; change v_form_code below if the form already exists.

BEGIN;

ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS "group" VARCHAR(120) NULL;
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS sortorder INTEGER NULL;
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS ai_suggest_button_css TEXT NULL;
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS add_new_record_using_qr_button_css TEXT NULL;
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_page_orientation VARCHAR(20) NOT NULL DEFAULT 'Portrait';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_header_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_organization_name_color VARCHAR(7) NOT NULL DEFAULT '#E53935';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_header_text_color VARCHAR(7) NOT NULL DEFAULT '#1976D2';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_header_contact_color VARCHAR(7) NOT NULL DEFAULT '#212121';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_title_color VARCHAR(7) NOT NULL DEFAULT '#2196F3';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_title_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_content_background VARCHAR(7) NOT NULL DEFAULT '#EEEEEE';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_table_header_background VARCHAR(7) NOT NULL DEFAULT '#EEEEEE';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_table_header_text_color VARCHAR(7) NOT NULL DEFAULT '#000000';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_border_color VARCHAR(7) NOT NULL DEFAULT '#E0E0E0';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_body_text_color VARCHAR(7) NOT NULL DEFAULT '#000000';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_footer_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
ALTER TABLE livegen.form_css
    ADD COLUMN IF NOT EXISTS report_footer_text_color VARCHAR(7) NOT NULL DEFAULT '#B71C1C';

DO $qa_form$
DECLARE
    qa_email TEXT := 'REPLACE_WITH_QA_E2E_EMAIL';
    v_form_code TEXT := 'QAALLCTL';
    display_name TEXT := 'QA All Controls Regression';
    table_suffix TEXT := 'qaallcontrolsregression';
    form_table_name TEXT;
    user_schema TEXT;
    v_client_code TEXT;
    account_count INTEGER;
    form_schema JSONB := $form_json$
    {
      "id": "generatedForm",
      "title": "QA All Controls Regression",
      "description": "QA-only form for rendering every supported dynamic control.",
      "type": "section",
      "layout": "vertical",
      "fields": [
        {"id":"text_control","type":"text","name":"text_control","label":"Text","placeholder":"Enter text","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Text is required"},
        {"id":"email_control","type":"email","name":"email_control","label":"Email","placeholder":"qa@example.test","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Email is required"},
        {"id":"password_control","type":"password","name":"password_control","label":"Password","placeholder":"Enter password","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Password is required"},
        {"id":"url_control","type":"url","name":"url_control","label":"URL","placeholder":"https://example.test","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"URL is required"},
        {"id":"number_control","type":"number","name":"number_control","label":"Number","placeholder":"Enter a number","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Number is required"},
        {"id":"tel_control","type":"tel","name":"tel_control","label":"Telephone","placeholder":"Enter a phone number","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Telephone is required"},
        {"id":"date_control","type":"date","name":"date_control","label":"Date","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Date is required"},
        {"id":"time_control","type":"time","name":"time_control","label":"Time","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Time is required"},
        {"id":"datetime_control","type":"datetime","name":"datetime_control","label":"Date and Time","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Date and time is required"},
        {"id":"textarea_control","type":"textarea","name":"textarea_control","label":"Long Text","placeholder":"Enter details","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Long text is required"},
        {"id":"select_control","type":"select","name":"select_control","label":"Select","optionItems":[{"label":"Option A","value":"A"},{"label":"Option B","value":"B"}],"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Select an option"},
        {"id":"radio_control","type":"radio","name":"radio_control","label":"Radio","optionItems":[{"label":"Option A","value":"A"},{"label":"Option B","value":"B"}],"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Select an option"},
        {"id":"checkbox_control","type":"checkbox","name":"checkbox_control","label":"Checkbox","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Checkbox is required"},
        {"id":"toggle_control","type":"toggle","name":"toggle_control","label":"Toggle","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Toggle is required"},
        {"id":"multiselect_control","type":"multiselect","name":"multiselect_control","label":"Multi-select","optionItems":[{"label":"Option A","value":"A"},{"label":"Option B","value":"B"}],"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Select one or more options"},
        {"id":"range_control","type":"range","name":"range_control","label":"Range","min":0,"max":100,"value":50,"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Range is required"},
        {"id":"file_control","type":"file","name":"file_control","label":"File Upload","accept":"*/*","multiple":false,"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"File is required"},
        {"id":"photo_comment_control","type":"photowithcomment","name":"photo_comment_control","label":"Photo with Comment","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Photo is required"},
        {"id":"document_expiration_control","type":"documentwithexpiration","name":"document_expiration_control","label":"Document with Expiration","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Document is required"},
        {"id":"document_expiration_remark_control","type":"documentwithexpirationandremarknote","name":"document_expiration_remark_control","label":"Document with Expiration and Remark","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Document is required"},
        {"id":"gps_control","type":"gps","name":"gps_control","label":"GPS Location","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Location is required"},
        {"id":"webcam_photo_control","type":"webcamphoto","name":"webcam_photo_control","label":"Webcam Photo","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Photo is required"},
        {"id":"image_annotation_control","type":"imageannotation","name":"image_annotation_control","label":"Image Annotation","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Image is required"},
        {"id":"hidden_control","type":"hidden","name":"hidden_control","label":"Hidden Value","value":"qa-hidden-value","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Hidden value is required"},
        {"id":"colorpicker_control","type":"colorpicker","name":"colorpicker_control","label":"Color Picker","value":"#1976D2","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Color is required"},
        {"id":"currency_control","type":"currency","name":"currency_control","label":"Currency","currencyType":"INR","currencySymbol":"₹","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Currency is required"},
        {"id":"otp_control","type":"otp","name":"otp_control","label":"OTP Input","otpLength":4,"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"OTP is required"},
        {"id":"duration_control","type":"duration","name":"duration_control","label":"Duration","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Duration is required"},
        {"id":"date_range_control","type":"daterange","name":"date_range_control","label":"Date Range","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Date range is required"},
        {"id":"tags_control","type":"tags","name":"tags_control","label":"Tags","placeholder":"Add a tag and press Enter","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Tags are required"},
        {"id":"rating_control","type":"rating","name":"rating_control","label":"Rating","value":3,"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Rating is required"},
        {"id":"button_group_control","type":"buttongroup","name":"button_group_control","label":"Button Group","optionItems":[{"label":"Option A","value":"A"},{"label":"Option B","value":"B"}],"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Choose an option"},
        {"id":"card_select_control","type":"cardselect","name":"card_select_control","label":"Card Select","optionItems":[{"label":"Option A","value":"A"},{"label":"Option B","value":"B"}],"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Choose an option"},
        {"id":"autocomplete_control","type":"autocomplete","name":"autocomplete_control","label":"Autocomplete","optionItems":[{"label":"Option A","value":"A"},{"label":"Option B","value":"B"}],"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Choose an option"},
        {"id":"cascade_select_control","type":"cascadeselect","name":"cascade_select_control","label":"Cascade Select","parentLabel":"Region","childLabel":"Site","cascadeItems":[{"parent":"North","text":"Site One","value":"site-one"}],"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Choose a site"},
        {"id":"formula_control","type":"formula","name":"formula_control","label":"Formula","formulaExpression":"2 + 3","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Formula is required"},
        {"id":"counter_control","type":"counter","name":"counter_control","label":"Counter","counterPrefix":"QA-","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Counter is required"},
        {"id":"qr_code_control","type":"qrcodedisplay","name":"qr_code_control","label":"QR Code","value":"QA-CONTROLS","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"QR value is required"},
        {"id":"heading_control","type":"heading","name":"heading_control","label":"Heading Control","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Heading is required"},
        {"id":"status_badge_control","type":"statusbadge","name":"status_badge_control","label":"Status Badge","value":"Pending","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Status is required"},
        {"id":"matrix_control","type":"matrix","name":"matrix_control","label":"Matrix Table","matrixRows":2,"matrixCols":2,"matrixRowHeaders":["Row 1","Row 2"],"matrixColHeaders":["Column A","Column B"],"isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Matrix is required"},
        {"id":"progress_bar_control","type":"progressbar","name":"progress_bar_control","label":"Progress Bar","progressLabel":"QA Progress","currentField":"qa_current","totalField":"qa_total","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Progress is required"},
        {"id":"voice_input_control","type":"voiceinput","name":"voice_input_control","label":"Voice Input","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Voice input is required"},
        {"id":"barcode_scanner_control","type":"barcodescanner","name":"barcode_scanner_control","label":"Barcode Scanner","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Barcode is required"},
        {"id":"signature_control","type":"signature","name":"signature_control","label":"Signature","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Signature is required"},
        {
          "id":"section_control",
          "type":"section",
          "name":"section_control",
          "label":"Section Container",
          "fields":[
            {"id":"section_text_control","type":"text","name":"section_text_control","label":"Text inside section","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Text is required"}
          ]
        },
        {
          "id":"repeater_control",
          "type":"repeater",
          "name":"repeater_control",
          "label":"Repeater",
          "fields":[
            {"id":"repeater_item_text","type":"text","name":"repeater_item_text","label":"Repeater Text","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Repeater text is required"},
            {"id":"repeater_item_number","type":"number","name":"repeater_item_number","label":"Repeater Number","isRequired":false,"isEnable":true,"isVisible":true,"fieldLock":false,"regexPattern":"","controlCss":"form-control","errorMessage":"Repeater number is required"}
          ]
        }
      ]
    }
    $form_json$::jsonb;
    leaf_field RECORD;
    user_account RECORD;
    field_type TEXT;
    field_label TEXT;
    field_pattern TEXT;
    field_lock BOOLEAN;
    postgres_type TEXT;
    column_definitions TEXT := '';
BEGIN
    qa_email := lower(trim(qa_email));
    IF qa_email = '' OR qa_email = 'replace_with_qa_e2e_email' THEN
        RAISE EXCEPTION 'Set qa_email to the QA_E2E_EMAIL account before running this script.';
    END IF;

    IF v_form_code !~ '^[A-Za-z0-9_-]{1,32}$' THEN
        RAISE EXCEPTION 'The configured form_code is invalid.';
    END IF;

    SELECT COUNT(*)
    INTO account_count
    FROM livegen.user_registration
    WHERE lower(trim(email)) = qa_email
      AND COALESCE(is_delete, false) = false;

    IF account_count <> 1 THEN
        RAISE EXCEPTION 'Expected one active QA user_registration row for %, found %.', qa_email, account_count;
    END IF;

    SELECT user_schema_name, client_code
    INTO user_account
    FROM livegen.user_registration
    WHERE lower(trim(email)) = qa_email
      AND COALESCE(is_delete, false) = false;

    user_schema := trim(user_account.user_schema_name);
    v_client_code := trim(user_account.client_code);
    IF user_schema IS NULL OR user_schema !~ '^[A-Za-z_][A-Za-z0-9_]*$' THEN
        RAISE EXCEPTION 'The QA account has an empty or invalid user_schema_name.';
    END IF;
    IF to_regnamespace(user_schema) IS NULL THEN
        RAISE EXCEPTION 'The QA account schema % does not exist.', user_schema;
    END IF;
    IF v_client_code IS NULL OR v_client_code = '' THEN
        RAISE EXCEPTION 'The QA account has an empty client_code.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM livegen.form_css AS existing_form
        WHERE lower(existing_form.form_code) = lower(v_form_code)
          AND COALESCE(existing_form.is_delete, false) = false
    ) THEN
        RAISE EXCEPTION 'Form code % already exists. Change v_form_code before rerunning.', v_form_code;
    END IF;

    form_table_name := 'form_data_' || lower(replace(v_form_code, '-', '_')) || '_' || table_suffix;
    IF length(form_table_name) > 63 THEN
        RAISE EXCEPTION 'Generated form table name exceeds PostgreSQL identifier limit.';
    END IF;

    CREATE TEMP TABLE qa_all_controls_fields
    ON COMMIT DROP
    AS
    WITH RECURSIVE nodes(field, path) AS (
        SELECT root.item, ARRAY[root.ordinality::INTEGER]
        FROM jsonb_array_elements(form_schema->'fields')
             WITH ORDINALITY AS root(item, ordinality)
        UNION ALL
        SELECT child.item, parent.path || child.ordinality::INTEGER
        FROM nodes parent
        CROSS JOIN LATERAL jsonb_array_elements(
            COALESCE(parent.field->'fields', '[]'::jsonb)
        ) WITH ORDINALITY AS child(item, ordinality)
        WHERE lower(COALESCE(parent.field->>'type', '')) IN
            ('section', 'repeater', 'container', 'repeatable-section')
    ),
    leaves AS (
        SELECT field, path,
               row_number() OVER (ORDER BY path)::INTEGER AS base_order
        FROM nodes
        WHERE lower(COALESCE(field->>'type', '')) NOT IN
            ('section', 'repeater', 'container', 'repeatable-section')
    ),
    expanded AS (
        SELECT lower(field->>'name') AS field_name,
               COALESCE(field->>'label', field->>'name') AS field_label,
               lower(field->>'type') AS control_type,
               COALESCE(field->>'regexPattern', '') AS regex_pattern,
               COALESCE((field->>'fieldLock')::BOOLEAN, false) AS field_lock,
               base_order * 10 +
                   CASE WHEN lower(field->>'type') = 'currency' THEN 7 ELSE 5 END AS sort_order
        FROM leaves
        UNION ALL
        SELECT lower(field->>'name') || suffix.suffix,
               suffix.label,
               'currency',
               COALESCE(field->>'regexPattern', ''),
               COALESCE((field->>'fieldLock')::BOOLEAN, false),
               base_order * 10 + suffix.sort_order
        FROM leaves
        CROSS JOIN (VALUES
            ('_initial_price', 'Initial Price', 1),
            ('_profit_percent', 'Profit (%)', 2),
            ('_selling_price', 'Selling Price', 3),
            ('_gst_percent', 'GST (%)', 4),
            ('_total', 'Total', 5),
            ('_discount_percent', 'Discount (%)', 6)
        ) AS suffix(suffix, label, sort_order)
        WHERE lower(field->>'type') = 'currency'
    )
    SELECT row_number() OVER (ORDER BY sort_order)::INTEGER AS field_number,
           field_name, field_label, control_type, regex_pattern, field_lock,
           CASE control_type
               WHEN 'number' THEN 'NUMERIC'
               WHEN 'date' THEN 'DATE'
               WHEN 'time' THEN 'TIME'
               WHEN 'datetime' THEN 'TIMESTAMP'
               WHEN 'checkbox' THEN 'BOOLEAN'
               WHEN 'toggle' THEN 'BOOLEAN'
               WHEN 'range' THEN 'NUMERIC'
               WHEN 'currency' THEN 'NUMERIC'
               WHEN 'rating' THEN 'INTEGER'
               ELSE 'TEXT'
           END AS postgres_type
    FROM expanded;

    IF NOT EXISTS (SELECT 1 FROM qa_all_controls_fields) THEN
        RAISE EXCEPTION 'The form JSON did not contain any data controls.';
    END IF;
    IF EXISTS (
        SELECT field_name
        FROM qa_all_controls_fields
        GROUP BY field_name
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'The form JSON generated duplicate database column names.';
    END IF;
    IF EXISTS (
        SELECT 1
        FROM qa_all_controls_fields
        WHERE field_name !~ '^[a-z][a-z0-9_]{0,62}$'
    ) THEN
        RAISE EXCEPTION 'The form JSON contains a field name that is not a safe PostgreSQL identifier.';
    END IF;

    SELECT string_agg(format(', %I %s', field_name, postgres_type), ''
                      ORDER BY field_number)
    INTO column_definitions
    FROM qa_all_controls_fields;

    EXECUTE format(
        'CREATE TABLE %I.%I (
            id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            item_level TEXT,
            parent_level TEXT,
            task_level TEXT,
            client_id INTEGER,
            client_code TEXT,
            form_name TEXT,
            form_code TEXT,
            form_version TEXT,
            user_email TEXT,
            user_first_name TEXT,
            user_last_name TEXT,
            latitude NUMERIC(10, 6),
            longitude NUMERIC(10, 6),
            request_start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            process_time BIGINT,
            request_complete_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            record_id UUID DEFAULT gen_random_uuid() UNIQUE,
            json_data JSONB,
            is_active BOOLEAN DEFAULT TRUE,
            is_delete BOOLEAN DEFAULT FALSE,
            created_by TEXT,
            created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_by TEXT,
            updated_date TIMESTAMP%s
        )',
        user_schema,
        form_table_name,
        column_definitions
    );

    INSERT INTO livegen.form_css (
        client_code, form_name, main_form, form_header_background, form_header,
        form_valid_button_active, form_invalid_button_active, background_panel,
        add_button_css, save_button_css, update_button_css, ai_suggest_button_css,
        add_new_record_using_qr_button_css, close_button_css, table_style, table_header,
        row_hover, table_data, edit_button_icon, share_button_icon, email_button_icon,
        copy_button_icon, delete_button_icon, send_to_mobile_button_icon, form_code,
        export_to_pdf_button_icon, export_to_excel_button_icon, export_to_word_button_icon,
        generate_qr_button_icon, add_button_caption, save_button_caption, update_button_caption,
        cancel_button_caption, edit_button_caption, share_button_caption, email_button_caption,
        copy_button_caption, delete_button_caption, pdf_button_caption, excel_button_caption,
        word_button_caption, qr_button_caption, send_to_mobile_button_caption, form_icon,
        client_form_name, form_active, role_name, form_active_for_mobile,
        data_list_column_for_mobile_on_edit, export_to_image_button_icon,
        export_to_rtf_button_icon, image_button_text_caption, rtf_button_text_caption,
        created_date, form_report_description, form_information, form_report_note,
        created_by, form_json, "group", sortorder, report_page_orientation,
        report_header_background, report_organization_name_color, report_header_text_color,
        report_header_contact_color, report_title_color, report_title_background,
        report_content_background, report_table_header_background,
        report_table_header_text_color, report_border_color, report_body_text_color,
        report_footer_background, report_footer_text_color
    )
    VALUES (
        v_client_code, form_table_name, 'rounded-2xl border-0 bg-cyan-50 shadow-xl',
        'flex items-center justify-between gap-3 rounded-t-2xl bg-cyan-700 px-6 py-4 text-white',
        'text-xl font-bold text-white', 'bg-green-500 hover:bg-blue-700',
        'py-2 px-4 bg-gray-500 cursor-not-allowed text-white rounded-lg',
        '-mx-5 -my-4 px-5 py-4 border-cyan-200 bg-cyan-50',
        'rounded-lg bg-cyan-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-cyan-800',
        'rounded-lg bg-cyan-700 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-cyan-800',
        'rounded-lg bg-cyan-900 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-cyan-950',
        'text-cyan-800 bg-cyan-50 border-cyan-200 hover:bg-cyan-100 transition-colors',
        'text-cyan-700 bg-cyan-50 border-cyan-300 hover:bg-cyan-100 transition-colors',
        'rounded-lg border border-cyan-300 bg-white px-5 py-1.5 text-sm font-medium text-cyan-800 hover:bg-cyan-50',
        'min-w-full border-separate border-spacing-0',
        'bg-cyan-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        'transition-colors hover:bg-cyan-50',
        'border-b border-cyan-100 px-4 py-3 text-sm text-slate-700',
        'fa fa-edit text-orange-500 icon-size', 'fa fa-share-alt text-green-500 icon-size',
        'fa fa-envelope text-blue-500 icon-size', 'fa fa-copy text-yellow-500 icon-size',
        'fa fa-trash text-red-500 icon-size', 'fa fa-mobile', v_form_code,
        'fa fa-file-pdf text-indigo-500 icon-size', 'fa fa-file-excel text-indigo-500 icon-size',
        'fa fa-file-word text-indigo-500 icon-size', 'fa fa-qrcode text-black icon-size',
        '+', 'Save', 'Update', 'Cancel', 'Edit', 'Share', 'Email', 'Copy', 'Delete',
        'Generate PDF', 'Export To Excel', 'Export To Word', 'Generate QR',
        'Create Mobile Job', 'dashboard', display_name, true, 'Admin', true, NULL,
        'fa fa-file-image text-yellow-500 icon-size', 'fa fa-file-word text-indigo-500 icon-size',
        'Export To Image', 'Export To RTF', CURRENT_TIMESTAMP AT TIME ZONE 'UTC',
        'QA regression form containing every dynamic control.', display_name,
        'QA-only form. Do not enter production data.',
        qa_email, form_schema, NULL, NULL, 'Portrait', '#BDBDBD', '#E53935',
        '#1976D2', '#212121', '#2196F3', '#BDBDBD', '#EEEEEE', '#FFFFFF',
        '#000000', '#E0E0E0', '#000000', '#BDBDBD', '#B71C1C'
    );

    FOR leaf_field IN
        SELECT *
        FROM qa_all_controls_fields
        ORDER BY field_number
    LOOP
        INSERT INTO livegen.form_grid_table_info (
            form_name, form_code, user_email, primary_table_name, primary_field_name,
            field_number, field_table_name, field_name, data_type, grid_label,
            in_grid_view, grid_position, joint_table_name, joint_column_name,
            form_field_unique_name, form_field_control_no, form_field_guid, created_by,
            user_form_name, regex_pattern, control_type, field_lock
        )
        VALUES (
            form_table_name, v_form_code, qa_email, form_table_name, leaf_field.field_name,
            leaf_field.field_number, form_table_name, leaf_field.field_name,
            leaf_field.postgres_type, leaf_field.field_label, true, leaf_field.field_number,
            leaf_field.field_name, leaf_field.field_name, leaf_field.field_name,
            leaf_field.field_number, gen_random_uuid(), qa_email, form_table_name,
            leaf_field.regex_pattern, leaf_field.control_type, leaf_field.field_lock
        );
    END LOOP;
END
$qa_form$;

COMMIT;

SELECT form_code, client_form_name, created_by, form_name, form_active
FROM livegen.form_css
WHERE form_code = 'QAALLCTL'
  AND COALESCE(is_delete, false) = false;

SELECT COUNT(*) AS qa_all_controls_field_count
FROM livegen.form_grid_table_info
WHERE form_code = 'QAALLCTL'
  AND COALESCE(is_delete, false) = false;
