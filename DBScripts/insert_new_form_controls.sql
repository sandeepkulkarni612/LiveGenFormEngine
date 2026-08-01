-- ============================================================
-- Insert 23 new custom form controls into livegen.form_controls
-- Run once to enable the new controls in the Form Builder palette
-- ============================================================

-- Check existing entries before inserting (avoids duplicates)
INSERT INTO livegen.form_controls (control_type, control_value, icon, group_name, web)
SELECT t.control_type, t.control_value, t.icon, t.group_name, t.web
FROM (VALUES
  -- ── Input Controls ─────────────────────────────────────────────
  ('colorpicker',   'Color Picker',     '🎨', 'Input Controls',    true),
  ('currency',      'Currency',         '💰', 'Input Controls',    true),
  ('otp',           'OTP Input',        '🔐', 'Input Controls',    true),
  ('duration',      'Duration',         '⏱', 'Input Controls',    true),
  ('daterange',     'Date Range',       '📆', 'Input Controls',    true),
  ('tags',          'Tags',             '🏷', 'Input Controls',    true),
  -- ── Selection Controls ─────────────────────────────────────────
  ('rating',        'Star Rating',      '⭐', 'Selection Controls',true),
  ('buttongroup',   'Button Group',     '🎛', 'Selection Controls',true),
  ('cardselect',    'Card Select',      '🔲', 'Selection Controls',true),
  ('autocomplete',  'Autocomplete',     '🔍', 'Selection Controls',true),
  ('cascadeselect', 'Cascade Select',   '🌳', 'Selection Controls',true),
  -- ── Smart Controls ─────────────────────────────────────────────
  ('formula',       'Formula',          '🧮', 'Smart Controls',    true),
  ('counter',       'Counter',          '🔁', 'Smart Controls',    true),
  ('qrcodedisplay', 'QR Code Display',  '📱', 'Smart Controls',    true),
  -- ── Display Controls ───────────────────────────────────────────
  ('heading',       'Heading',          '🔤', 'Display Controls',  true),
  ('statusbadge',   'Status Badge',     '✅', 'Display Controls',  true),
  ('matrix',        'Matrix Table',     '📊', 'Display Controls',  true),
  ('progressbar',   'Progress Bar',     '📶', 'Display Controls',  true),
  -- ── Media Controls ─────────────────────────────────────────────
  ('voiceinput',    'Voice Input',      '🎤', 'Media Controls',    true),
  ('barcodescanner','Barcode Scanner',  '🔲', 'Media Controls',    true),
  ('webcamphoto',   'Webcam Photo',     '📸', 'Media Controls',    true),
  ('imageannotation','Image Annotation','✏', 'Media Controls',    true)
) AS t(control_type, control_value, icon, group_name, web)
WHERE NOT EXISTS (
  SELECT 1 FROM livegen.form_controls fc
  WHERE fc.control_type = t.control_type
);
