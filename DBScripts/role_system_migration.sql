-- =====================================================================
-- Role-Based Access Control (RBAC) Migration Script
-- =====================================================================

-- 1. Create the roles table
CREATE TABLE IF NOT EXISTS livegen.roles (
    id          BIGSERIAL PRIMARY KEY,
    record_id   UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_schema_name TEXT,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT true,
    is_delete   BOOLEAN NOT NULL DEFAULT false,
    created_by  VARCHAR(255),
    created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_date TIMESTAMPTZ
);

ALTER TABLE livegen.roles
    ADD COLUMN IF NOT EXISTS user_schema_name TEXT;

ALTER TABLE livegen.roles
    DROP CONSTRAINT IF EXISTS roles_name_key;

CREATE UNIQUE INDEX IF NOT EXISTS ux_roles_user_schema_name_lower_name_active
ON livegen.roles (user_schema_name, lower(name))
WHERE is_delete = false AND user_schema_name IS NOT NULL;

-- 2. Create the role_form_access table (many-to-many: role <-> form)
CREATE TABLE IF NOT EXISTS livegen.role_form_access (
    id          BIGSERIAL PRIMARY KEY,
    record_id   UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    role_id     UUID NOT NULL REFERENCES livegen.roles(record_id) ON DELETE CASCADE,
    form_code   VARCHAR(100) NOT NULL,
    can_insert  BOOLEAN NOT NULL DEFAULT true,
    can_update  BOOLEAN NOT NULL DEFAULT true,
    can_delete  BOOLEAN NOT NULL DEFAULT true,
    is_active   BOOLEAN NOT NULL DEFAULT true,
    is_delete   BOOLEAN NOT NULL DEFAULT false,
    created_by  VARCHAR(255),
    created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_date TIMESTAMPTZ,
    UNIQUE (role_id, form_code)
);

-- 2a. Backward-compatible permission columns for existing environments
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_insert BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_update BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_delete BOOLEAN NOT NULL DEFAULT true;

-- 3. Add role_id FK column to user_registration (links user to a role)
ALTER TABLE livegen.user_registration
    ADD COLUMN IF NOT EXISTS role_id UUID REFERENCES livegen.roles(record_id);

-- 4. Seed default roles
INSERT INTO livegen.roles (name, description, created_by)
VALUES
    ('Admin', 'Full access to all forms and settings', 'system'),
    ('User',  'Standard user with access to assigned forms', 'system')
ON CONFLICT DO NOTHING;

