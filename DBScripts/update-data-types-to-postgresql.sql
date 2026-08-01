-- ============================================================
-- Migration: Replace livegen.data_type with PostgreSQL types
-- Run this against: livegenformenginedbv3
-- ============================================================

-- Step 1: Remove all existing entries
TRUNCATE TABLE livegen.data_type RESTART IDENTITY CASCADE;

-- Step 2: Insert PostgreSQL data types
-- data_type_name = PostgreSQL type name  (bound value used by the backend)
-- sample_value   = Friendly display label (shown in the form builder dropdown)
INSERT INTO livegen.data_type (data_type_name, sample_value, is_active) VALUES
  ('varchar',     'Text (VARCHAR)',                 true),
  ('text',        'Long Text (TEXT)',               true),
  ('integer',     'Integer (INT)',                  true),
  ('bigint',      'Large Integer (BIGINT)',         true),
  ('numeric',     'Decimal / Numeric',              true),
  ('real',        'Float (REAL)',                   true),
  ('float8',      'Double (FLOAT8)',                true),
  ('boolean',     'Boolean',                        true),
  ('date',        'Date',                           true),
  ('timestamp',   'DateTime (TIMESTAMP)',           true),
  ('timestamptz', 'DateTime with Timezone',         true),
  ('json',        'JSON',                           true),
  ('jsonb',       'JSON Binary (JSONB)',             true),
  ('uuid',        'UUID',                           true);

-- Verify
SELECT id, data_type_name, sample_value, is_active
FROM livegen.data_type
ORDER BY id;
