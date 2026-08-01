-- ============================================================
-- Fix: Replace material icon name strings with emoji icons
-- in livegen.form_controls for records already in the database.
-- Run once against: livegenformenginedbv3
-- ============================================================

UPDATE livegen.form_controls SET icon = '🎨' WHERE icon = 'palette';
UPDATE livegen.form_controls SET icon = '💰' WHERE icon = 'attach_money';
UPDATE livegen.form_controls SET icon = '🔐' WHERE icon = 'pin';
UPDATE livegen.form_controls SET icon = '⏱'  WHERE icon = 'timer';
UPDATE livegen.form_controls SET icon = '📆' WHERE icon = 'date_range';
UPDATE livegen.form_controls SET icon = '🏷'  WHERE icon = 'label';
UPDATE livegen.form_controls SET icon = '⭐' WHERE icon = 'star';
UPDATE livegen.form_controls SET icon = '🎛'  WHERE icon = 'radio_button_checked';
UPDATE livegen.form_controls SET icon = '🔲' WHERE icon = 'grid_view';
UPDATE livegen.form_controls SET icon = '🔍' WHERE icon = 'search';
UPDATE livegen.form_controls SET icon = '🌳' WHERE icon = 'account_tree';
UPDATE livegen.form_controls SET icon = '🧮' WHERE icon = 'calculate';
UPDATE livegen.form_controls SET icon = '🔁'  WHERE icon = 'tag';
UPDATE livegen.form_controls SET icon = '📱' WHERE icon = 'qr_code';
UPDATE livegen.form_controls SET icon = '🔤' WHERE icon = 'title';
UPDATE livegen.form_controls SET icon = '✅' WHERE icon = 'verified';
UPDATE livegen.form_controls SET icon = '📊' WHERE icon = 'table_chart';
UPDATE livegen.form_controls SET icon = '📶' WHERE icon = 'linear_scale';
UPDATE livegen.form_controls SET icon = '🎤' WHERE icon = 'mic';
UPDATE livegen.form_controls SET icon = '🔲' WHERE icon = 'qr_code_scanner';
UPDATE livegen.form_controls SET icon = '📸' WHERE icon = 'photo_camera';
UPDATE livegen.form_controls SET icon = '✏'  WHERE icon = 'draw';

-- Verify all material icon strings are gone
SELECT id, control_type, control_value, icon, group_name
FROM livegen.form_controls
WHERE icon IN (
  'palette','attach_money','pin','timer','date_range','label',
  'star','radio_button_checked','grid_view','search','account_tree',
  'calculate','tag','qr_code','title','verified','table_chart',
  'linear_scale','mic','qr_code_scanner','photo_camera','draw'
);
-- Expected: 0 rows returned
