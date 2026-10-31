CREATE TABLE IF NOT EXISTS livegen.background_job_settings (
    job_name TEXT PRIMARY KEY,
    run_time_utc TIME WITHOUT TIME ZONE NOT NULL DEFAULT TIME '00:00:00',
    last_run_utc_date DATE NULL
);

INSERT INTO livegen.background_job_settings (job_name)
VALUES ('form_document_details_cleanup')
ON CONFLICT (job_name) DO NOTHING;

-- Change the daily run time in UTC. The worker checks the setting every minute.
-- Example: run at 03:30 UTC.
-- UPDATE livegen.background_job_settings
-- SET run_time_utc = TIME '03:30:00'
-- WHERE job_name = 'form_document_details_cleanup';
