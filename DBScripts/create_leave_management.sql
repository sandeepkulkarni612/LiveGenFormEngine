CREATE SCHEMA IF NOT EXISTS livegen;

CREATE TABLE IF NOT EXISTS livegen.leave_types
(
    record_id UUID PRIMARY KEY,
    user_schema_name TEXT NOT NULL,
    name TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_leave_types_scope_name
    ON livegen.leave_types (user_schema_name, LOWER(name));

CREATE TABLE IF NOT EXISTS livegen.leave_balances
(
    record_id UUID PRIMARY KEY,
    user_schema_name TEXT NOT NULL,
    employee_email TEXT NOT NULL,
    leave_type_id UUID NOT NULL,
    leave_year INTEGER NOT NULL,
    granted_days INTEGER NOT NULL CHECK (granted_days >= 0),
    updated_by TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_leave_balances_leave_type
        FOREIGN KEY (leave_type_id)
        REFERENCES livegen.leave_types(record_id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_leave_balance_employee_type_year
        UNIQUE (user_schema_name, employee_email, leave_type_id, leave_year)
);

CREATE INDEX IF NOT EXISTS ix_leave_balances_scope_employee
    ON livegen.leave_balances (user_schema_name, LOWER(employee_email), leave_year);

CREATE TABLE IF NOT EXISTS livegen.leave_requests
(
    record_id UUID PRIMARY KEY,
    user_schema_name TEXT NOT NULL,
    employee_email TEXT NOT NULL,
    leave_type_id UUID NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    requested_days INTEGER NOT NULL CHECK (requested_days > 0),
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    review_comment TEXT,
    reviewed_by TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_leave_requests_leave_type
        FOREIGN KEY (leave_type_id)
        REFERENCES livegen.leave_types(record_id)
        ON DELETE RESTRICT,
    CHECK (end_date >= start_date)
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'livegen.leave_balances'::regclass
          AND conname = 'fk_leave_balances_leave_type'
    ) THEN
        ALTER TABLE livegen.leave_balances
            ADD CONSTRAINT fk_leave_balances_leave_type
            FOREIGN KEY (leave_type_id)
            REFERENCES livegen.leave_types(record_id)
            ON DELETE RESTRICT;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'livegen.leave_requests'::regclass
          AND conname = 'fk_leave_requests_leave_type'
    ) THEN
        ALTER TABLE livegen.leave_requests
            ADD CONSTRAINT fk_leave_requests_leave_type
            FOREIGN KEY (leave_type_id)
            REFERENCES livegen.leave_types(record_id)
            ON DELETE RESTRICT;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_leave_requests_scope_employee_dates
    ON livegen.leave_requests (user_schema_name, LOWER(employee_email), start_date, end_date);
CREATE INDEX IF NOT EXISTS ix_leave_requests_scope_status_dates
    ON livegen.leave_requests (user_schema_name, status, start_date, end_date);
