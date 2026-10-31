-- Calendar & Event Management table
-- Replace :schema_name with your target schema (example: user_abcd1234_20260610120000000)

CREATE TABLE IF NOT EXISTS :schema_name.calendar_events
(
    id                BIGSERIAL PRIMARY KEY,
    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
    event_title       TEXT NOT NULL,
    event_description TEXT NULL,
    event_location    TEXT NULL,
    event_email       VARCHAR(320) NULL,
    event_mobile_number VARCHAR(50) NULL,
    event_date        DATE NOT NULL,
    start_time        TIME NULL,
    end_time          TIME NULL,
    event_color       VARCHAR(30) NULL DEFAULT '#3b82f6',
    is_all_day        BOOLEAN NOT NULL DEFAULT FALSE,
    is_recurring_yearly BOOLEAN NOT NULL DEFAULT FALSE,
    recurrence_type   VARCHAR(20) NULL,
    recurring_month   SMALLINT NULL,
    recurring_day     SMALLINT NULL,
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
    created_by        VARCHAR(255) NULL,
    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_by        VARCHAR(255) NULL,
    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS calendar_events_record_id_uidx
    ON :schema_name.calendar_events (record_id);

CREATE INDEX IF NOT EXISTS calendar_events_event_date_idx
    ON :schema_name.calendar_events (event_date ASC);

CREATE INDEX IF NOT EXISTS calendar_events_recurring_idx
    ON :schema_name.calendar_events (is_recurring_yearly, recurring_month, recurring_day);
