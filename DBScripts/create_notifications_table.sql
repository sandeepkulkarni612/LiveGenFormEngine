-- ============================================================
-- Table: livegen.notifications  (actual schema + remind_at)
-- ============================================================

-- DROP TABLE IF EXISTS livegen.notifications;

CREATE TABLE IF NOT EXISTS livegen.notifications
(
    id                                  bigint NOT NULL GENERATED ALWAYS AS IDENTITY
                                            ( INCREMENT 1 START 1 MINVALUE 1
                                              MAXVALUE 9223372036854775807 CACHE 1 ),
    item_level                          text   COLLATE pg_catalog."default",
    parent_level                        text   COLLATE pg_catalog."default",
    task_level                          text   COLLATE pg_catalog."default",
    client_id                           integer,
    client_code                         text   COLLATE pg_catalog."default",
    form_name                           text   COLLATE pg_catalog."default",
    form_code                           text   COLLATE pg_catalog."default",
    form_version                        text   COLLATE pg_catalog."default",
    user_email                          text   COLLATE pg_catalog."default",
    user_first_name                     text   COLLATE pg_catalog."default",
    user_last_name                      text   COLLATE pg_catalog."default",
    latitude                            numeric(10,6) DEFAULT NULL::numeric,
    longitude                           numeric(10,6) DEFAULT NULL::numeric,
    request_start_time                  timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    request_complete_time               timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    process_time                        bigint,
    record_id                           uuid DEFAULT uuid_generate_v4(),
    is_active                           boolean DEFAULT true,
    is_delete                           boolean DEFAULT false,
    created_by                          text   COLLATE pg_catalog."default",
    created_date                        timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by                          text   COLLATE pg_catalog."default",
    updated_date                        timestamp without time zone,
    notification_id                     text   COLLATE pg_catalog."default",
    notification_type                   text   COLLATE pg_catalog."default",
    notification_title                  text   COLLATE pg_catalog."default",
    notification_message                text   COLLATE pg_catalog."default",
    notification_status                 text   COLLATE pg_catalog."default",
    notification_sent_to                text   COLLATE pg_catalog."default",
    notification_sent_at                timestamp without time zone,
    notification_is_read                boolean DEFAULT false,
    notification_read_date_time         timestamp without time zone,
    reference_table_record_id           text   COLLATE pg_catalog."default",
    form_document_table_record_id       text   COLLATE pg_catalog."default",
    email_job_record_id                 text   COLLATE pg_catalog."default",
    email_notification_user_for_filter  text   COLLATE pg_catalog."default",

    -- Added for "Remind Me" (snooze) functionality
    remind_at                           timestamp without time zone,

    CONSTRAINT notifications_pkey PRIMARY KEY (id)
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS livegen.notifications
    OWNER TO postgres;

-- Index for fast per-user queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_filter
    ON livegen.notifications (email_notification_user_for_filter)
    WHERE is_delete = false;

-- Add remind_at to an existing table (run once if table already exists)
ALTER TABLE livegen.notifications
    ADD COLUMN IF NOT EXISTS remind_at timestamp without time zone;
