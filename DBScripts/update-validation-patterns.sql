-- ============================================================
-- Migration: Replace livegen.validation_patterns entries
-- Run this against: livegenformenginedbv3
-- ============================================================

-- Step 1: Remove all existing entries
TRUNCATE TABLE livegen.validation_patterns RESTART IDENTITY CASCADE;

-- Step 2: Insert regex pattern options
-- pattern_type  = friendly display label (shown in the form builder dropdown)
-- pattern       = the actual regex string (bound value)
-- error_message = validation error shown to the end user
INSERT INTO livegen.validation_patterns (pattern_type, pattern, error_message) VALUES
  ('None',                            '',                                                                                  ''),
  ('Email',                           '^[\w._%+\-]+@[\w.\-]+\.[a-zA-Z]{2,}$',                                            'Invalid email address'),
  ('Phone (intl)',                     '^\+?[1-9]\d{1,14}$',                                                               'Invalid international phone number'),
  ('Phone (US)',                       '^\+?1?[-.\\s]?\(?[0-9]{3}\)?[-.\\s]?[0-9]{3}[-.\\s]?[0-9]{4}$',                  'Invalid US phone number'),
  ('Numbers only',                    '^[0-9]+$',                                                                          'Only numbers are allowed'),
  ('Decimal',                         '^[0-9]+(\.[0-9]+)?$',                                                               'Invalid decimal number'),
  ('Letters only',                    '^[a-zA-Z]+$',                                                                       'Only letters are allowed'),
  ('Alphanumeric',                    '^[a-zA-Z0-9]+$',                                                                    'Only letters and numbers are allowed'),
  ('URL',                             '^(https?:\/\/)([\w\-.]+)\.([a-z.]{2,6})([\/ \w.\-]*)*\/?$',                       'Invalid URL'),
  ('Date (YYYY-MM-DD)',               '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$',                                   'Invalid date format (YYYY-MM-DD)'),
  ('Time (HH:MM)',                    '^([01]?[0-9]|2[0-3]):[0-5][0-9]$',                                                  'Invalid time format (HH:MM)'),
  ('ZIP Code (US)',                   '^\d{5}(-\d{4})?$',                                                                  'Invalid US ZIP code'),
  ('IP Address (v4)',                 '^((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)$',            'Invalid IPv4 address'),
  ('Password (min 8, upper, number)', '^(?=.*[A-Z])(?=.*\d).{8,}$',                                                        'Password must be at least 8 characters with uppercase letter and number'),
  ('No special chars',                '^[a-zA-Z0-9 _\-]+$',                                                                'No special characters allowed'),
  ('Custom',                          '__custom__',                                                                         'Invalid value');

-- Verify
SELECT id, pattern_type, pattern, error_message
FROM livegen.validation_patterns
ORDER BY id;
