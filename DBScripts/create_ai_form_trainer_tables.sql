CREATE SCHEMA IF NOT EXISTS livegen;

CREATE TABLE IF NOT EXISTS livegen.ai_form_trainer_progress
(
    user_schema_name TEXT NOT NULL,
    user_email TEXT NOT NULL,
    current_prompt_index INTEGER NOT NULL DEFAULT 0
        CHECK (current_prompt_index >= 0 AND current_prompt_index < 100),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_schema_name, user_email)
);

CREATE TABLE IF NOT EXISTS livegen.ai_form_trainer_examples
(
    user_schema_name TEXT NOT NULL,
    user_email TEXT NOT NULL,
    prompt_id VARCHAR(100) NOT NULL,
    prompt_text TEXT NOT NULL,
    schema_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_schema_name, user_email, prompt_id)
);
