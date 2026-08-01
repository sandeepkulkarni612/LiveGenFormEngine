-- ============================================================
-- Migration: Add data_scope column to livegen.roles
-- Purpose  : Enables role-based record visibility control
--            OWN  = user sees only their own submitted records (default)
--            ALL  = user sees all records for a form (supervisor/admin)
--            TEAM = user sees team records (reserved for future use)
-- ============================================================

ALTER TABLE livegen.roles
    ADD COLUMN IF NOT EXISTS data_scope VARCHAR(10) NOT NULL DEFAULT 'OWN';

COMMENT ON COLUMN livegen.roles.data_scope IS
    'Record visibility scope: OWN = own records only | ALL = all records | TEAM = team records (future)';

-- Automatically set Admin roles to ALL scope
UPDATE livegen.roles
SET    data_scope = 'ALL'
WHERE  LOWER(name) = 'admin'
  AND  is_delete = false;
