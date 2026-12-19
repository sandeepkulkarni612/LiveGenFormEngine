# PostgreSQL database architecture

## What is and is not known

The project uses PostgreSQL through Npgsql, raw SQL, and a collection of
incremental scripts in [`DBScripts/`](../DBScripts/). The repository does **not**
contain a complete ordered database bootstrap, complete schema dump, EF
migrations, or a connection/query of the live database. Consequently:

- The `livegen` schema and some tenant schemas/tables are directly defined by
  checked-in SQL below.
- A number of core tables are referenced by application SQL or altered by
  migrations but their original `CREATE TABLE` definitions are absent.
- Exact installed columns, constraints, indexes, PostgreSQL version, tenant
  schema names and actual cross-schema relations must be verified against the
  target database before a migration or schema change.
- Column types listed below come from explicit DDL. Where a script only
  inserts/updates columns in a pre-existing table, only those operations are
  described; that is not a full table schema.

The application has shared configuration/catalog tables under `livegen` and
tenant-scoped data. Several business tables are in the shared schema with
`user_schema_name` scope columns; some scripts instead target a generated
tenant schema. This should be described as a mixed schema tenancy model, not as
a separately provisioned database per tenant.

## Data architecture

```mermaid
erDiagram
    ROLES ||--o{ ROLE_FORM_ACCESS : "role_id"
    ROLES ||--o{ USER_REGISTRATION : "role_id (migration FK)"
    FORM_WORKFLOW_INSTANCES ||--o{ FORM_WORKFLOW_ACTIONS : "workflow_instance_id"
    LEAVE_TYPES ||--o{ LEAVE_BALANCES : "leave_type_id"
    LEAVE_TYPES ||--o{ LEAVE_REQUESTS : "leave_type_id"
    SAMPLE_FORMS {
      varchar form_code PK
      varchar name
      text description
      text icon
      jsonb schema_json
      integer sort_order
      boolean is_active
      timestamp created_at
      timestamp updated_at
    }
    FORM_AUDIT_EVENTS {
      bigint id PK
      uuid event_id
      text user_schema_name
      text form_code
      uuid form_record_id
      text action
      text actor_email
      text source
      timestamptz occurred_at
      jsonb before_snapshot
      jsonb after_snapshot
    }
    FORM_WORKFLOW_DEFINITIONS {
      bigint id PK
      uuid record_id
      text user_schema_name
      text form_code
      jsonb stages
      jsonb field_triggers
    }
    FORM_WORKFLOW_INSTANCES {
      bigint id PK
      uuid record_id
      text user_schema_name
      text form_code
      uuid form_record_id
      text status
      text[] current_assignees
      jsonb operation_data
    }
    FORM_WORKFLOW_ACTIONS {
      bigint id PK
      uuid record_id
      uuid workflow_instance_id FK
      integer stage_number
      text actor_email
      text action
    }
    LEAVE_TYPES {
      uuid record_id PK
      text user_schema_name
      text name
      boolean is_active
    }
    LEAVE_BALANCES {
      uuid record_id PK
      text user_schema_name
      text employee_email
      uuid leave_type_id FK
      integer leave_year
      integer granted_days
    }
    LEAVE_REQUESTS {
      uuid record_id PK
      text user_schema_name
      text employee_email
      uuid leave_type_id FK
      date start_date
      date end_date
      integer requested_days
      text status
    }
    ROLES {
      bigint id PK
      uuid record_id
      text user_schema_name
      varchar name
      varchar data_scope
    }
    ROLE_FORM_ACCESS {
      bigint id PK
      uuid record_id
      uuid role_id FK
      varchar form_code
      boolean can_insert
      boolean can_update
      boolean can_delete
    }
    USER_REGISTRATION {
      uuid role_id FK
      varchar ai_account
      text ai_token
      bigint storage_size_bytes
    }
    EMPLOYEE_DOCUMENT_CATEGORIES {
      uuid record_id PK
      text user_schema_name
      text name
    }
    EMPLOYEE_DOCUMENTS {
      uuid record_id PK
      text user_schema_name
      uuid document_group_id
      integer version
      text employee_email
      uuid category_id
      text status
      boolean is_current
    }
    EMPLOYEE_DOCUMENT_EVENTS {
      bigint id PK
      text user_schema_name
      uuid document_id
      text actor_email
      text action
    }
```

Only relationships declared as database foreign keys are solid lines in the
ERD. The employee-document category/document/event association is application
logic: the shown employee-document script does not add FK constraints for
`category_id` or `document_id`. `user_schema_name`, `form_code`, and
`form_record_id` are scope/business keys; the scripts do not generally declare
them as foreign keys to tenant-generated forms. `USER_REGISTRATION` is an
existing core table; its base schema is not included.

## Tables with checked-in column definitions

### Shared `livegen` schema

#### `livegen.sample_forms`

Defined in `create_and_seed_sample_forms.sql`:

| Column | Type | Constraints/default |
| --- | --- | --- |
| `form_code` | `VARCHAR(100)` | Primary key |
| `name` | `VARCHAR(200)` | Not null |
| `description` | `TEXT` | Not null |
| `icon` | `VARCHAR(80)` | Not null |
| `schema_json` | `JSONB` | Not null |
| `sort_order` | `INTEGER` | Not null |
| `is_active` | `BOOLEAN` | Not null, default `TRUE` |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | Not null, default current timestamp |
| `updated_at` | `TIMESTAMP WITHOUT TIME ZONE` | Not null, default current timestamp |

Partial index on `(sort_order, name)` for active rows. The seed includes
example dynamic form schema JSON.

#### `livegen.cors_allowed_origins`

`origin TEXT` is the primary key; `is_enabled BOOLEAN NOT NULL DEFAULT TRUE`;
`created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`. A check rejects
whitespace-padded origins and `*`. Seed rows include selected product
hostnames and localhost origins. Runtime provider caches enabled valid origins
for one minute.

#### `livegen.roles`

Columns created by `role_system_migration.sql`: `id BIGSERIAL PRIMARY KEY`,
`record_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE`,
`user_schema_name TEXT` (nullable), `name VARCHAR(100) NOT NULL`,
`description TEXT`, `is_active BOOLEAN NOT NULL DEFAULT true`,
`is_delete BOOLEAN NOT NULL DEFAULT false`, `created_by VARCHAR(255)`,
`created_date TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_date TIMESTAMPTZ`.
`add_data_scope_to_roles.sql` adds
`data_scope VARCHAR(10) NOT NULL DEFAULT 'OWN'`. A partial unique index covers
lower-cased name and tenant schema for non-deleted rows with a non-null scope.
The migration seeds Admin and User role names. Admin is subsequently set to
`ALL` data scope; `TEAM` is explicitly reserved for future use by the script.

#### `livegen.role_form_access`

Created with `id BIGSERIAL PRIMARY KEY`, `record_id UUID NOT NULL DEFAULT
gen_random_uuid() UNIQUE`, `role_id UUID NOT NULL` referencing
`roles(record_id)` with `ON DELETE CASCADE`, `form_code VARCHAR(100) NOT NULL`,
`can_insert`, `can_update`, `can_delete`, `is_active`, `is_delete` boolean
flags, `created_by VARCHAR(255)`, `created_date TIMESTAMPTZ NOT NULL DEFAULT
NOW()`, `updated_date TIMESTAMPTZ`, and `UNIQUE(role_id, form_code)`.
Migrations add `can_show_action_menu`, `can_view_menu`, `can_edit_menu`,
`can_share_menu`, `can_generate_qr_menu`, `can_email_menu`, `can_copy_menu`,
`can_generate_pdf_menu`, `can_export_excel_menu`, `can_export_word_menu`,
`can_export_image_menu`, `can_export_rtf_menu`, and `can_send_to_mobile_menu`
as `BOOLEAN NOT NULL DEFAULT true`.

#### `livegen.form_audit_events`

`id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`,
`event_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE`,
`user_schema_name TEXT NOT NULL`, `form_code TEXT NOT NULL`,
`form_record_id UUID NOT NULL`, `action TEXT NOT NULL` constrained to
`create|update|delete`, `actor_email TEXT`, `source TEXT NOT NULL`,
`occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`,
`before_snapshot JSONB`, `after_snapshot JSONB`. Indexes support
tenant/date, record history, and filters.

#### Workflow tables

`form_workflow_definitions`:
`id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`,
`record_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE`,
`user_schema_name TEXT NOT NULL`, `form_code TEXT NOT NULL`,
`is_enabled`, `start_on_insert`, `start_on_update`, `start_on_delete` booleans
with default false, `stages JSONB NOT NULL DEFAULT '[]'`,
`field_triggers JSONB NOT NULL DEFAULT '[]'`,
`escalation_email TEXT`, `created_by TEXT NOT NULL`,
`created_date TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_by TEXT`,
`updated_date TIMESTAMPTZ`, `is_delete BOOLEAN NOT NULL DEFAULT false`,
unique `(user_schema_name, form_code)`.

`form_workflow_instances`:
`id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`,
`record_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE`,
`user_schema_name TEXT NOT NULL`, `form_code TEXT NOT NULL`,
`form_record_id UUID NOT NULL`,
`request_type TEXT CHECK IN ('create','update','delete')`,
`operation_data JSONB`, `operation_in_progress BOOLEAN NOT NULL DEFAULT false`,
`status TEXT NOT NULL CHECK IN ('pending','approved','rejected')`,
`current_stage INTEGER NOT NULL`, `stage_name TEXT NOT NULL`,
`current_assignees TEXT[] NOT NULL`,
`stages_snapshot JSONB NOT NULL DEFAULT '[]'`,
`escalation_email_snapshot TEXT`, `due_at TIMESTAMPTZ`,
`escalated_at TIMESTAMPTZ`, `started_by TEXT NOT NULL`,
`created_date TIMESTAMPTZ NOT NULL DEFAULT NOW()`,
`updated_date TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
There is a partial unique index allowing one pending workflow per scoped form
record, and a GIN index on pending assignees.

`form_workflow_actions`:
`id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`,
`record_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE`,
`workflow_instance_id UUID NOT NULL` referencing
`form_workflow_instances(record_id) ON DELETE CASCADE`,
`stage_number INTEGER NOT NULL`, `actor_email TEXT NOT NULL`,
`action TEXT NOT NULL`, `comments TEXT`,
`created_date TIMESTAMPTZ NOT NULL DEFAULT NOW()`. An index orders actions by
instance/date.

#### Employee document tables

`employee_document_categories`: `record_id UUID PRIMARY KEY`,
`user_schema_name TEXT NOT NULL`, `name TEXT NOT NULL`,
`is_required BOOLEAN NOT NULL DEFAULT FALSE`,
`requires_expiry BOOLEAN NOT NULL DEFAULT FALSE`,
`is_active BOOLEAN NOT NULL DEFAULT TRUE`, `created_by TEXT NOT NULL`,
`created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`. Unique index:
tenant plus `LOWER(name)`.

`employee_document_category_seed_state`:
`user_schema_name TEXT PRIMARY KEY`,
`seeded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`.

`employee_documents`: `record_id UUID PRIMARY KEY`,
`user_schema_name TEXT NOT NULL`, `document_group_id UUID NOT NULL`,
`version INTEGER NOT NULL`, `employee_email TEXT NOT NULL`,
`category_id UUID NOT NULL`, `title TEXT NOT NULL`,
`original_file_name TEXT NOT NULL`, `storage_file_name TEXT NOT NULL`,
`content_type TEXT NOT NULL`, `file_size BIGINT NOT NULL`,
`status TEXT NOT NULL DEFAULT 'pending'` constrained to
`pending|approved|rejected`, `review_comment TEXT`, `reviewed_by TEXT`,
`reviewed_at TIMESTAMPTZ`, `uploaded_by TEXT NOT NULL`,
`uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`,
`expiration_type TEXT NOT NULL DEFAULT 'no_expiration_date'`,
`effective_at TIMESTAMPTZ`, `expires_at TIMESTAMPTZ`,
`is_current BOOLEAN NOT NULL DEFAULT TRUE`,
`is_deleted BOOLEAN NOT NULL DEFAULT FALSE`. Unique version constraint on
`(user_schema_name, document_group_id, version)`. Partial indexes for active
employee documents and current expiries.

`employee_document_events`: `id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY
KEY`, `user_schema_name TEXT NOT NULL`, `document_id UUID`, `employee_email
TEXT`, `actor_email TEXT NOT NULL`, `action TEXT NOT NULL`, `details TEXT NOT
NULL`, `occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`. Index on
tenant and descending event date.

#### Leave management tables

`leave_types`: `record_id UUID PRIMARY KEY`, `user_schema_name TEXT NOT NULL`,
`name TEXT NOT NULL`, `is_active BOOLEAN NOT NULL DEFAULT TRUE`,
`created_by TEXT NOT NULL`, `created_at` and `updated_at` as
`TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`. Unique case-insensitive name
per tenant.

`leave_balances`: `record_id UUID PRIMARY KEY`,
`user_schema_name TEXT NOT NULL`, `employee_email TEXT NOT NULL`,
`leave_type_id UUID NOT NULL` FK to `leave_types(record_id) ON DELETE RESTRICT`,
`leave_year INTEGER NOT NULL`, `granted_days INTEGER NOT NULL CHECK >= 0`,
`updated_by TEXT NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT
CURRENT_TIMESTAMP`. Unique per tenant/employee/type/year.

`leave_requests`: `record_id UUID PRIMARY KEY`,
`user_schema_name TEXT NOT NULL`, `employee_email TEXT NOT NULL`,
`leave_type_id UUID NOT NULL` FK to `leave_types(record_id) ON DELETE RESTRICT`,
`start_date DATE NOT NULL`, `end_date DATE NOT NULL`,
`requested_days INTEGER NOT NULL CHECK > 0`, `reason TEXT`,
`status TEXT NOT NULL DEFAULT 'pending'` constrained to
`pending|approved|rejected|cancelled`, `review_comment TEXT`,
`reviewed_by TEXT`, `reviewed_at TIMESTAMPTZ`,
`created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`,
and `CHECK(end_date >= start_date)`. Indexes support employee/date and
tenant/status/date lookups.

### Other explicitly defined tables

#### `livegen.notifications`

| Columns | Types |
| --- | --- |
| `id` | `BIGINT` identity primary key |
| `item_level`, `parent_level`, `task_level`, `client_code`, `form_name`, `form_code`, `form_version`, `user_email`, `user_first_name`, `user_last_name`, `created_by`, `updated_by`, `notification_id`, `notification_type`, `notification_title`, `notification_message`, `notification_status`, `notification_sent_to`, `reference_table_record_id`, `form_document_table_record_id`, `email_job_record_id`, `email_notification_user_for_filter` | `TEXT` |
| `client_id` | `INTEGER` |
| `latitude`, `longitude` | `NUMERIC(10,6)` |
| `request_start_time`, `request_complete_time`, `created_date`, `updated_date`, `notification_sent_at`, `notification_read_date_time`, `remind_at` | `TIMESTAMP WITHOUT TIME ZONE` |
| `process_time` | `BIGINT` |
| `record_id` | `UUID DEFAULT uuid_generate_v4()` |
| `is_active`, `is_delete`, `notification_is_read` | `BOOLEAN` (active defaults true, deleted/read default false) |

The table has an identity primary key and a partial index on
`email_notification_user_for_filter` for rows where `is_delete = false`.
- `livegen.background_job_settings`: `job_name TEXT PRIMARY KEY`,
  `run_time_utc TIME WITHOUT TIME ZONE NOT NULL DEFAULT TIME '00:00:00'`,
  `last_run_utc_date DATE NULL`. The cleanup worker also creates this table if
  absent.
- `:schema_name.calendar_events` (template placeholder, not a literal schema):
  `id BIGSERIAL PRIMARY KEY`, `record_id UUID NOT NULL`,
  `event_title TEXT NOT NULL`, `event_description TEXT`,
  `event_location TEXT`, `event_email VARCHAR(320)`,
  `event_mobile_number VARCHAR(50)`, `event_date DATE NOT NULL`,
  `start_time TIME`, `end_time TIME`, `event_color VARCHAR(30) DEFAULT
  '#3b82f6'`, `is_all_day BOOLEAN NOT NULL DEFAULT FALSE`,
  `is_recurring_yearly BOOLEAN NOT NULL DEFAULT FALSE`,
  `recurrence_type VARCHAR(20)`, `recurring_month SMALLINT`,
  `recurring_day SMALLINT`, `is_active BOOLEAN NOT NULL DEFAULT TRUE`,
  `is_delete BOOLEAN NOT NULL DEFAULT FALSE`, `created_by VARCHAR(255)`,
  `created_date TIMESTAMP NOT NULL DEFAULT NOW()`,
  `updated_by VARCHAR(255)`, `updated_date TIMESTAMP NOT NULL DEFAULT NOW()`.
  Unique index on `record_id`, indexes on event date and recurrence.
- `"{{USER_SCHEMA}}".live_meeting_settings` (seed template): `id BIGSERIAL
  PRIMARY KEY`, `record_id UUID NOT NULL`,
  `features_json TEXT NOT NULL`, `is_active BOOLEAN NOT NULL DEFAULT TRUE`,
  `is_delete BOOLEAN NOT NULL DEFAULT FALSE`, `created_by VARCHAR(255)`,
  `created_date TIMESTAMP NOT NULL DEFAULT NOW()`, `updated_by VARCHAR(255)`,
  `updated_date TIMESTAMP NOT NULL DEFAULT NOW()`. Unique index on
  `record_id` and index on descending `updated_date`.

## Core tables referenced but not fully defined

Application code and scripts refer to these existing shared tables. The list
is evidence of references, not a complete schema catalog:

| Table | What repository proves | Missing from repository |
| --- | --- | --- |
| `livegen.client` | Runtime client/config lookup; settings include JSON/fields such as `livegen_ai_settings`, JWT settings, upload settings and cloud-drive configuration. `update_client_record_template.sql` updates client/contact/config columns. | Full table DDL, every column/type/constraint and full client bootstrap |
| `livegen.user_registration` | Role migration FK, AI account/token columns, storage quota; user services query user/schema/email data. | Base table DDL, complete identity/index constraints |
| `livegen.form_controls` | Referenced by form builder/AI; scripts insert control label/value/icon/group/web and add icon/group columns. | Base DDL and all live rows |
| `livegen.validation_patterns` | Referenced by AI and scripts populate type/pattern/error message. | Base DDL and actual installed catalog |
| `livegen.data_type` | Script truncates/seeds type name, sample label, active flag. | Base DDL and full current data |
| `livegen.form_css` | Migration adds AI/action-button and report styling columns. | Base DDL and all pre-existing fields |
| `livegen.email_jobs` | Email workers, notification sync and OTP migration use it. | Base DDL and complete field set |
| `livegen.mobile_users` | Mobile services and QR-secret migration refer to it. | Base DDL and complete field set |
| `livegen.form_document_details` | Upload/cleanup code references file metadata and soft-delete flags. | Base DDL and complete file relationship/index model |
| Tenant-generated form tables | Form creation and dynamic operation code address tenant schema/table and record columns at runtime. | Concrete schema names, all per-form tables and their columns |

## Script catalog

Use the scripts as targeted migrations/seeds; no repository evidence establishes
a safe universal execution order. Important groups:

- Tables: `create_form_workflows.sql`,
  `create_employee_document_management.sql`, `create_leave_management.sql`,
  `create_form_audit_events.sql`, `create_notifications_table.sql`,
  `create_calendar_events_table.sql`, `create_cors_allowed_origins_table.sql`,
  `form_document_details_cleanup_job.sql`, `create_and_seed_sample_forms.sql`.
- Roles and settings: `role_system_migration.sql`,
  `add_data_scope_to_roles.sql`, `20260825_add_can_show_action_menu.sql`,
  `add_storage_size_to_user_registration.sql`,
  `add_ai_account_token_to_user_registration.sql`,
  `add_otp_column_to_email_jobs.sql`, `add_qr_secrate_key_to_mobile_users.sql`.
- Form catalog data: `update-data-types-to-postgresql.sql`,
  `update-form-controls.sql`, `insert_new_form_controls.sql`,
  `insert_signature_control.sql`, `update-validation-patterns.sql`,
  `update_control_icons_to_emoji.sql`, and sample form scripts.
- Styling/operations: `form_css_action_button_styles.sql`,
  `form_document_details_cleanup_job.sql`,
  `update_client_record_template.sql`.

The similarly named `create_and_seed_sample_forms copy.sql` is a second copy;
inspect both before using either. The SQL files may be destructive to catalog
rows: some use `TRUNCATE ... CASCADE`, so review their contents and target
database carefully before execution.
