-- ============================================================
-- Migration: Populate livegen.form_controls with all controls
-- Run this against: livegenformenginedbv3
-- ============================================================

-- Step 1: Add icon and group_name columns if they don't exist
ALTER TABLE livegen.form_controls
  ADD COLUMN IF NOT EXISTS icon       VARCHAR(20),
  ADD COLUMN IF NOT EXISTS group_name VARCHAR(100);

-- Step 2: Remove existing entries
TRUNCATE TABLE livegen.form_controls RESTART IDENTITY CASCADE;

-- Step 3: Insert all controls
-- control_type  = display label  (e.g. 'Text Input')
-- control_value = internal type  (e.g. 'text')
-- icon          = emoji icon
-- group_name    = sidebar group title (NULL = not shown in grouped sidebar)
-- web           = visible in the web builder
INSERT INTO livegen.form_controls (control_type, control_value, icon, group_name, web) VALUES
  -- Text Fields
  ('Text Input',                                    'text',                                 '📝', 'Text Fields',      true),
  ('Email',                                         'email',                                '📧', 'Text Fields',      true),
  ('Password',                                      'password',                             '🔒', 'Text Fields',      true),
  ('URL',                                           'url',                                  '🔗', 'Text Fields',      true),
  ('Phone Number',                                  'tel',                                  '📞', 'Text Fields',      true),
  ('Number',                                        'number',                               '🔢', 'Text Fields',      true),
  ('Text Area',                                     'textarea',                             '📄', 'Text Fields',      true),
  ('Date',                                          'date',                                 '📅', 'Text Fields',      true),
  ('Time',                                          'time',                                 '⏰', 'Text Fields',      true),
  ('Date with Time',                                'datetime',                             '🗓', 'Text Fields',      true),

  -- Selection Fields
  ('Checkbox',                                      'checkbox',                             '☑', 'Selection Fields', true),
  ('Dropdown Select',                               'select',                               '📋', 'Selection Fields', true),
  ('Radio Buttons',                                 'radio',                                '🔘', 'Selection Fields', true),
  ('Multi-Select',                                  'multiselect',                          '🗂', 'Selection Fields', true),

  -- Media Fields
  ('File Upload',                                   'file',                                 '📎', 'Media Fields',     true),
  ('Photo with Comment',                            'photowithcomment',                     '📷', 'Media Fields',     true),
  ('Photo with Document Expiration',                'documentwithexpiration',               '📃', 'Media Fields',     true),
  ('Document with Expiration and Remark',           'documentwithexpirationandremarknote',  '📋', 'Media Fields',     true),
  ('Signature',                                     'signature',                            '✍', 'Media Fields',     true),

  -- Other Fields
  ('Section (Container)',                           'section',                              '📦', 'Other Fields',     true),
  ('Toggle Switch',                                 'toggle',                               '🔀', 'Other Fields',     true),
  ('Range Slider',                                  'range',                                '↔',  'Other Fields',     true),

  -- Available in flat controls list only (not grouped in sidebar)
  ('Repeater',                                      'repeater',                             '🔄', NULL,               true),
  ('GPS Location',                                  'gps',                                  '📍', NULL,               true),
  ('Hidden Field',                                  'hidden',                               '👁', NULL,               true);

-- Verify
SELECT id, group_name, icon, control_type, control_value, web
FROM livegen.form_controls
ORDER BY id;
