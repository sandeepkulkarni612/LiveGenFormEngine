CREATE SCHEMA IF NOT EXISTS livegen;

CREATE TABLE IF NOT EXISTS livegen.employee_document_categories
(
    record_id UUID PRIMARY KEY,
    user_schema_name TEXT NOT NULL,
    name TEXT NOT NULL,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    requires_expiry BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_employee_document_categories_scope_name
    ON livegen.employee_document_categories (user_schema_name, LOWER(name));

CREATE TABLE IF NOT EXISTS livegen.employee_document_category_seed_state
(
    user_schema_name TEXT PRIMARY KEY,
    seeded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS livegen.employee_documents
(
    record_id UUID PRIMARY KEY,
    user_schema_name TEXT NOT NULL,
    document_group_id UUID NOT NULL,
    version INTEGER NOT NULL,
    employee_email TEXT NOT NULL,
    category_id UUID NOT NULL,
    title TEXT NOT NULL,
    original_file_name TEXT NOT NULL,
    storage_file_name TEXT NOT NULL,
    content_type TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    review_comment TEXT,
    reviewed_by TEXT,
    reviewed_at TIMESTAMPTZ,
    uploaded_by TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expiration_type TEXT NOT NULL DEFAULT 'no_expiration_date',
    effective_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_employee_document_version UNIQUE
        (user_schema_name, document_group_id, version)
);

ALTER TABLE livegen.employee_documents
    ADD COLUMN IF NOT EXISTS expiration_type TEXT NOT NULL DEFAULT 'no_expiration_date';
ALTER TABLE livegen.employee_documents
    ADD COLUMN IF NOT EXISTS effective_at TIMESTAMPTZ;
UPDATE livegen.employee_documents
SET expiration_type = 'manual_expiration_date'
WHERE expiration_type = 'no_expiration_date' AND expires_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_employee_documents_employee
    ON livegen.employee_documents (user_schema_name, LOWER(employee_email), uploaded_at DESC)
    WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS ix_employee_documents_expiry
    ON livegen.employee_documents (user_schema_name, expires_at)
    WHERE is_deleted = FALSE AND is_current = TRUE;

CREATE TABLE IF NOT EXISTS livegen.employee_document_events
(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_schema_name TEXT NOT NULL,
    document_id UUID,
    employee_email TEXT,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_employee_document_events_scope_date
    ON livegen.employee_document_events (user_schema_name, occurred_at DESC);
