ALTER TABLE livegen.role_form_access
ADD COLUMN IF NOT EXISTS can_show_action_menu BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_view_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_edit_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_share_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_generate_qr_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_email_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_copy_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_generate_pdf_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_export_excel_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_export_word_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_export_image_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_export_rtf_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_send_to_mobile_menu BOOLEAN NOT NULL DEFAULT true;

UPDATE livegen.role_form_access
SET can_show_action_menu = true
WHERE can_show_action_menu IS NULL;

UPDATE livegen.role_form_access SET can_view_menu = true WHERE can_view_menu IS NULL;
UPDATE livegen.role_form_access SET can_edit_menu = true WHERE can_edit_menu IS NULL;
UPDATE livegen.role_form_access SET can_share_menu = true WHERE can_share_menu IS NULL;
UPDATE livegen.role_form_access SET can_generate_qr_menu = true WHERE can_generate_qr_menu IS NULL;
UPDATE livegen.role_form_access SET can_email_menu = true WHERE can_email_menu IS NULL;
UPDATE livegen.role_form_access SET can_copy_menu = true WHERE can_copy_menu IS NULL;
UPDATE livegen.role_form_access SET can_generate_pdf_menu = true WHERE can_generate_pdf_menu IS NULL;
UPDATE livegen.role_form_access SET can_export_excel_menu = true WHERE can_export_excel_menu IS NULL;
UPDATE livegen.role_form_access SET can_export_word_menu = true WHERE can_export_word_menu IS NULL;
UPDATE livegen.role_form_access SET can_export_image_menu = true WHERE can_export_image_menu IS NULL;
UPDATE livegen.role_form_access SET can_export_rtf_menu = true WHERE can_export_rtf_menu IS NULL;
UPDATE livegen.role_form_access SET can_send_to_mobile_menu = true WHERE can_send_to_mobile_menu IS NULL;