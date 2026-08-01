-- Add OTP column to livegen.email_jobs
-- Run this once against the target database

ALTER TABLE livegen.email_jobs
    ADD COLUMN IF NOT EXISTS otp TEXT NULL;

COMMENT ON COLUMN livegen.email_jobs.otp IS 'One-time password associated with this email job. Null for non-OTP emails.';
