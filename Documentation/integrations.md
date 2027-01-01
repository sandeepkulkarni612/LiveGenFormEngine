# Integrations, AI and feature status

## AI / Ollama architecture

The browser calls authenticated ASP.NET endpoints; the browser does **not**
call Ollama directly. `AIController` gets its provider settings from the
singleton `AppSettingUtilityService`. That service reads `livegen.client` for
client ID `1001` and parses the `LiveGenAISettings` JSON object. The required
fields are `BaseUrl`, `Model`, numeric `Temperature`, and integer `MaxTokens`;
`ApiKey` is optional. The model endpoint is formed as
`{BaseUrl}/chat/completions`, with an optional Bearer API key. The named
`LiveGenAI` HTTP client has a 60-minute timeout.

The existing [`LiveGenAI/README.md`](../LiveGenAI/README.md) documents a
local Ollama-compatible default (`http://127.0.0.1:11434/v1/models`) and
`qwen3-coder:30b`. Treat those as documented defaults/examples, not as proof
that every database or production instance uses that model. The checked-in SQL
client-record template also includes the JSON setting field, but uses
placeholders rather than credentials.

### Form generation lifecycle

1. `AIFormBuilderComponent` submits a description to
   `POST /api/AI/generate-form`. If the user is modifying a result, it submits
   the existing schema as well.
2. The controller loads allowed control types from `livegen.form_controls`,
   validation patterns from `livegen.validation_patterns`, and active
   `livegen.sample_forms` schemas.
3. Missing reference data is logged and returned as `503`; no unsupported
   control catalog is silently invented.
4. The server prompts the configured model with allowed controls, exact
   validation patterns, schema examples and nested-container structures.
5. It strips a Markdown fence if present, parses the response as a JSON object,
   normalizes resolvable control labels/aliases through
   `AIFormSchemaRepair`, and validates field names, labels, control types,
   patterns and nested section/repeater shapes with
   `AIFormSchemaValidator`.
6. Schema parse or compatibility errors trigger one retry with corrective
   prompt context. Unsuccessful model calls return a gateway error; invalid
   generated schema returns a 502 with an error/details payload.
7. The Angular client normalizes `optionItems` for renderer expectations,
   displays a preview, and can open the main designer by placing the schema in
   session storage. The separate “add to sample forms” action calls
   `SampleFormsService` to persist to the sample catalog. Generation by itself
   does not establish a saved tenant form/table.

Other active AI functions: suggest values, smart validation, grid-command
interpretation (input rows are capped at 50), chat with supplied history,
document generation and document editing. Document endpoints return structured
text/title/filename output; PDF/DOCX formats are described in the controller as
client-side export formats, not server-side AI file rendering.

### AI endpoints and state

| Endpoint | State / behavior |
| --- | --- |
| `GET /api/AI/ping` | Anonymous configuration check; reports configured model/provider, does not call model |
| `POST /api/AI/generate-form` | Authenticated; reads control/pattern/sample catalogs; validates schema |
| `POST /api/AI/suggest-values` | Authenticated; returns JSON key/value suggestions |
| `POST /api/AI/validate-form` | Authenticated; returns `isValid`, `issues`, optional suggestions |
| `POST /api/AI/grid-command` | Authenticated; returns typed intent and possible match/field data |
| `POST /api/AI/chat` | Authenticated; returns short assistant reply |
| `POST /api/AI/generate-document` | Authenticated; returns title, safe filename and text |
| `POST /api/AI/edit-document` | Authenticated; returns edited title, filename and text |

These are prompt/model calls. No local model training, embeddings, vector
database, retrieval-augmented generation service, or persisted conversation
history is evidenced by the files reviewed.

## Authentication, authorization and tenant boundaries

- `Program.cs` configures JWT Bearer validation (issuer, audience, lifetime,
  signing key) using client configuration read during startup. The
  `JwtTokenGenerationService` creates tokens with `UserId` and `UserEmail`,
  optionally `UserSchemaName`, `TenantCode`, and `RoleName`.
- The Angular `AuthGuard` only checks whether local-storage key `authGuard`
  exists. This is a user-experience gate, not server-side authorization.
- API controllers/actions apply explicit `[Authorize]`/`[AllowAnonymous]`
  attributes; domain-specific checks include role-to-form permissions and
  employee/admin/HR access rules.
- Role migrations attach a role to a user and form-level permission rows to a
  role. `data_scope` supports `OWN` and `ALL`; `TEAM` is described as future.
  Additional role-form columns govern action-menu visibility.
- Tenant-aware records are scoped by `user_schema_name`, token schema claims,
  and/or dynamically selected schema/table names. Some catalog/config data is
  shared under `livegen`. The project does not provide complete tenant
  provisioning or end-to-end proof of isolation for every legacy endpoint.
- Mobile QR/registration token routines have separate claims and public
  endpoint flows. An anonymous endpoint's narrow action allowlist is not a
  general authenticated-user session.

For table relations and tenant-specific caveats see
[PostgreSQL architecture](database.md).

## Company details and branding

The Company Details entry in the profile menu opens
`/dashboard/company-settings`. `GET` and `PUT /api/company-settings`
require an authenticated active user in the token tenant whose email matches
the active, non-deleted `livegen.client` owner email. The email is displayed
read-only. `GET /api/company-settings/branding` permits active tenant users
to retrieve the organization name and logo.

Login and registration display the organization name and logo through anonymous
`GET /api/company-settings/public-branding`. It resolves the request host using
the active `livegen.tenant_domain_mapping` entry, following login's domain
lookup, and returns only the name and logo. An unmapped host returns 404 and the
pages retain LiveGen branding. Each public site must have a matching mapping and
its proxy must pass the site host to the API. In development, when the frontend
uses a separate API origin, the API sees the API host rather than the frontend
host. The live mappings and deployed proxy configuration require verification.

The browser accepts PNG or JPEG files up to 5 MB and generates transparent
512×512 and 64×64 PNGs, preserving the original aspect ratio. The API
validates both images and stores them in the configured client-icons directory;
`client.logo` holds the 512-pixel filename. The sidebar loads the 64-pixel
companion, while existing PDF generation uses `client.logo`. Existing logo
files are retained. The API process needs write access to this directory,
and shared or replicated deployments must make the files available to every
instance that serves branding or PDFs. If the configured logo file is missing,
the sidebar shows its default icon and the API logs a warning; restore the file
or upload a new logo in Company Details. The settings page shows the current
saved logo when it is available.

The form updates `session_time_in_minute`, but the existing application settings
service loads its value from client ID `1001` into memory. Changes for other
clients may therefore not affect the effective timeout, and changes do not
necessarily update existing sessions or a running process immediately.
Actual database column types and constraints, and end-to-end PostgreSQL/PDF
behavior, still require verification against the target deployment.

## Other integrations and external dependencies

| Integration | Code/package evidence | Status boundary |
| --- | --- | --- |
| PostgreSQL | Npgsql `10.0.0`, `SqlConnectionService`, `PgSqlQueryExecutor`, repositories | Required for API settings and data. A running database and schema are external prerequisites. |
| Ollama/OpenAI-compatible endpoint | `AIController`, `LiveGenAISettings`, named `HttpClient`, `LiveGenAI/README.md` | Implemented when DB client AI settings and reachable model endpoint exist. |
| Email | MailKit `4.14.1`, MimeKit `4.14.0`, email services and hosted send/bounce workers | SMTP/provider configuration is external; no working credentials or SMTP server can be inferred from code. |
| Cloud file operations | `CloudFileController`, `CloudFileService`, upload/storage settings, configured storage paths and quota | Feature exists; actual storage backend/path/permissions depend on deployment config. |
| Zoho WorkDrive | `ZohoWorkDriveService`, `ZohoWorkDriveController` file | Service class exists, but controller route attributes are commented out; active API integration is not established by that controller. |
| PDF/document conversion | Adobe.PDFServicesSDK `4.3.1`, PDFsharp `6.2.3`, QuestPDF `2025.12.0`, DocumentFormat.OpenXml `3.3.0`, plus report controller | Export/document code is present. Adobe credentials and provider availability are external; do not assume all paths use Adobe. |
| File encryption/storage | AES and text encryption services; encrypted file cleanup; SSH.NET package | Application encryption/storage code exists. No universal storage deployment or key lifecycle is derivable. |
| Frontend export/scanning | jsPDF, docx, xlsx, file-saver, qrcode, ZXing | Client libraries are declared; individual screen usage is feature-specific. |
| REST/HTTP | RestSharp `113.0.0`, `IHttpClientFactory`, typed/named clients | Use is present in selected services; endpoint credentials and reachability are deployment-specific. |
| Notifications/collaboration | ASP.NET WebSockets, notification repository and workers | Implemented in API; network proxy and WebSocket upgrade behavior depend on active Nginx configuration. |

`LiveGenAISettings` and client configuration may contain secrets; use deployment
environment/secret storage and do not put actual values in documentation,
source, commits, or logs.

## Implementation status summary

| Capability | Status indicated by repository |
| --- | --- |
| Dynamic forms and record operations | Implemented across designer, form metadata and operation controllers; actual form catalog/schema depends on DB. |
| Roles/form access | Implemented with RBAC migration and role service; complete live role/data state is external. |
| Workflow approvals and audit | Services/controllers/schema are present, including deferred operations and escalation worker; must apply corresponding SQL and configure forms/assignees. |
| Sample forms | Implemented; sample catalog seed exists and AI reads active sample structures. |
| Employee docs / leave management | Implemented controller/service/model/SQL feature sets; requires scripts, tenant employees and file storage. |
| AI form builder and assistant endpoints | Implemented with validation/repair; provider settings/reference data/model access are prerequisites. |
| Calendar, live meeting, notes, brainstorm, whiteboard | Implemented UI/API code; some table schemas are tenant templates and must exist for the tenant. |
| Zoho WorkDrive controller endpoint | Partially present; controller route code is commented out. |
| Team-scoped role data | Proposed/reserved by migration comment (`TEAM`); no complete team membership model is established there. |
| Full PostgreSQL bootstrap and live schema | Not provided in repository; deployment-time verification required. |
