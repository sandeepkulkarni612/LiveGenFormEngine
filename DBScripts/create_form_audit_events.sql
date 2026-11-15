CREATE TABLE IF NOT EXISTS livegen.form_audit_events
(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_schema_name TEXT NOT NULL,
    form_code TEXT NOT NULL,
    form_record_id UUID NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),
    actor_email TEXT,
    source TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    before_snapshot JSONB,
    after_snapshot JSONB
);

CREATE INDEX IF NOT EXISTS ix_form_audit_events_scope_date
    ON livegen.form_audit_events (user_schema_name, occurred_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS ix_form_audit_events_record
    ON livegen.form_audit_events (user_schema_name, form_code, form_record_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS ix_form_audit_events_filters
    ON livegen.form_audit_events (user_schema_name, form_code, action, actor_email, occurred_at DESC);
