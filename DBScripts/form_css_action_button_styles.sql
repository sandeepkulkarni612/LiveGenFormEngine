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

UPDATE livegen.form_css
SET report_header_background = '#BDBDBD'
WHERE report_header_background = '#E2E8F0';
UPDATE livegen.form_css
SET report_header_text_color = '#1976D2'
WHERE report_header_text_color = '#0F172A';
UPDATE livegen.form_css
SET report_title_color = '#2196F3'
WHERE report_title_color = '#2563EB';
UPDATE livegen.form_css
SET report_content_background = '#EEEEEE'
WHERE report_content_background = '#F1F5F9';
UPDATE livegen.form_css
SET report_table_header_background = '#EEEEEE'
WHERE report_table_header_background IN ('#DBEAFE', '#FFFFFF');
UPDATE livegen.form_css
SET report_table_header_text_color = '#000000'
WHERE report_table_header_text_color = '#1E3A8A';
UPDATE livegen.form_css
SET report_border_color = '#E0E0E0'
WHERE report_border_color = '#CBD5E1';
UPDATE livegen.form_css
SET report_body_text_color = '#000000'
WHERE report_body_text_color = '#334155';
UPDATE livegen.form_css
SET report_footer_background = '#BDBDBD'
WHERE report_footer_background = '#E2E8F0';
UPDATE livegen.form_css
SET report_footer_text_color = '#B71C1C'
WHERE report_footer_text_color = '#B91C1C';
