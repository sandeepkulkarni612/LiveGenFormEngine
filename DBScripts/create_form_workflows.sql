CREATE TABLE IF NOT EXISTS livegen.form_workflow_definitions
(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    record_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_schema_name TEXT NOT NULL,
    form_code TEXT NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT false,
    start_on_insert BOOLEAN NOT NULL DEFAULT false,
    start_on_update BOOLEAN NOT NULL DEFAULT false,
    start_on_delete BOOLEAN NOT NULL DEFAULT false,
    stages JSONB NOT NULL DEFAULT '[]'::jsonb,
    field_triggers JSONB NOT NULL DEFAULT '[]'::jsonb,
    escalation_email TEXT,
    created_by TEXT NOT NULL,
    created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by TEXT,
    updated_date TIMESTAMPTZ,
    is_delete BOOLEAN NOT NULL DEFAULT false,
    UNIQUE (user_schema_name, form_code)
);

ALTER TABLE livegen.form_workflow_definitions
    ADD COLUMN IF NOT EXISTS start_on_update BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS start_on_delete BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS livegen.form_workflow_instances
(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    record_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_schema_name TEXT NOT NULL,
    form_code TEXT NOT NULL,
    form_record_id UUID NOT NULL,
    request_type TEXT CHECK (request_type IN ('create', 'update', 'delete')),
    operation_data JSONB,
    operation_in_progress BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
    current_stage INTEGER NOT NULL,
    stage_name TEXT NOT NULL,
    current_assignees TEXT[] NOT NULL,
    stages_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    escalation_email_snapshot TEXT,
    due_at TIMESTAMPTZ,
    escalated_at TIMESTAMPTZ,
    started_by TEXT NOT NULL,
    created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE livegen.form_workflow_instances
    ADD COLUMN IF NOT EXISTS stages_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS escalation_email_snapshot TEXT,
    ADD COLUMN IF NOT EXISTS request_type TEXT,
    ADD COLUMN IF NOT EXISTS operation_data JSONB,
    ADD COLUMN IF NOT EXISTS operation_in_progress BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE livegen.form_workflow_instances
    DROP CONSTRAINT IF EXISTS form_workflow_instances_request_type_check;

ALTER TABLE livegen.form_workflow_instances
    ADD CONSTRAINT form_workflow_instances_request_type_check
        CHECK (request_type IN ('create', 'update', 'delete'));

CREATE UNIQUE INDEX IF NOT EXISTS ux_form_workflow_one_pending_per_record
    ON livegen.form_workflow_instances (user_schema_name, form_code, form_record_id)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS ix_form_workflow_pending_assignees
    ON livegen.form_workflow_instances USING GIN (current_assignees)
    WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS livegen.form_workflow_actions
(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    record_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    workflow_instance_id UUID NOT NULL
        REFERENCES livegen.form_workflow_instances(record_id) ON DELETE CASCADE,
    stage_number INTEGER NOT NULL,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    comments TEXT,
    created_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_form_workflow_actions_instance
    ON livegen.form_workflow_actions (workflow_instance_id, created_date);
