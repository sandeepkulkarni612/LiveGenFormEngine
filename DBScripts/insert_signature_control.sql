-- ============================================================
-- Add missing Signature control to livegen.form_controls
-- Run once against: livegenformenginedbv3
-- Safe: skips insert if a row with control_value = 'signature' already exists
-- ============================================================

INSERT INTO livegen.form_controls (control_type, control_value, icon, group_name, web)
SELECT 'Signature', 'signature', '✍', 'Media Fields', true
WHERE NOT EXISTS (
    SELECT 1 FROM livegen.form_controls
    WHERE control_value = 'signature'
);

-- Verify
SELECT id, control_type, control_value, icon, group_name, web
FROM livegen.form_controls
WHERE control_value = 'signature';
