CREATE TABLE IF NOT EXISTS livegen.cors_allowed_origins
(
    origin      text PRIMARY KEY,
    is_enabled  boolean NOT NULL DEFAULT TRUE,
    created_at  timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT cors_allowed_origins_canonical_origin
        CHECK (origin = btrim(origin) AND origin !~ '[*]')
);

INSERT INTO livegen.cors_allowed_origins (origin, is_enabled)
VALUES
    ('https://livegentechnologies.com', TRUE),
    ('https://www.livegentechnologies.com', TRUE),
    ('https://dev.livegentechnologies.com', TRUE),
    ('https://qa.livegentechnologies.com', TRUE),
    ('https://uat.livegentechnologies.com', TRUE),
    ('http://localhost:4200', TRUE),
    ('https://localhost:4200', TRUE)
ON CONFLICT (origin) DO NOTHING;
