# LiveGen Form Engine

LiveGen Form Engine is a web application for designing and using dynamic forms.
It combines an Angular frontend, an ASP.NET Core API, and PostgreSQL-backed
configuration and data.

## Features

- Design forms and work with form records, grids, themes, and reports.
- Use sample forms, approval workflows, and form audit trails.
- Manage portal users, roles, permissions, and mobile forms.
- Work with documents, cloud storage, notifications, and calendars.
- Generate forms with the optional LiveGenAI integration.

Available functionality depends on the configured database, integrations, and
user permissions.

## Application modules

The paths below are Angular routes. Dashboard routes use the `/dashboard`
prefix and are protected by the frontend authentication guard. Individual API
operations may have additional authorization and configuration requirements.
See [application routes](ClientApplicationV3/src/app/app.routes.ts) for route
definitions and redirects.

### Forms and data

| Module | Purpose | Routes under `/dashboard` |
| --- | --- | --- |
| Dashboard | Entry point for the signed-in application | `/` |
| Form designer | Create and edit forms with the form builder | `/form-designer`, `/create-form` |
| Form records and grids | Display and work with records for a form | `/forms/:id` |
| Sample forms | Browse and use sample forms | `/sample-forms` |
| Form, field, grid, and group settings | Configure forms, fields, grids, and form groups | `/form-setting`, `/field-setting`, `/grid-setting`, `/form-group-management` |
| Form, grid, and report themes | Configure presentation styles | `/form-css-designer`, `/grid-theams`, `/report-theams` |
| Bulk upload | Upload data in bulk | `/bulk-upload` |
| AI form builder | Use the AI integration to help build forms | `/ai-form-builder` |
| Approval workflow | Configure workflows and review requests | `/approval-workflow/setup`, `/approval-workflow/review-requests` |
| Audit trail | View form audit information | `/audit-trail` |

The guarded `/form-grid-popup/:id` route also opens a form grid. Form designer,
bulk upload, and AI form builder routes use an exit guard to warn about
unsaved work.

### Users and access

| Module | Purpose | Routes under `/dashboard` |
| --- | --- | --- |
| Profile and account settings | Manage the signed-in user's profile and account settings | `/profile`, `/account-settings` |
| Portal users | Manage portal user creation | `/portal-user-creation` |
| Mobile users | Manage mobile user registration | `/mobile-user-registration` |
| Roles and permissions | Manage roles, user-role assignments, and form permissions | `/role-management`, `/role-management/user-role-assignments`, `/role-management/form-permission` |

Login and registration are available at `/login` and `/register`.

### Documents, work, and collaboration

| Module | Purpose | Routes under `/dashboard` |
| --- | --- | --- |
| Cloud drive | Work with cloud files | `/cloud-drive` |
| Employee documents | Manage employee documents | `/employee-documents` |
| Leave management | Work with employee leave | `/leave-management` |
| Job board | Access the job board | `/job-board` |
| Calendar events | Manage calendar events | `/calendar-event-management` |
| Live meetings | Access live meeting functionality | `/live-meetings` |
| Sticky notes | Work with notes | `/sticky-notes` |
| Brainstorming | Work with ideas | `/brainstorm-ideas` |
| Whiteboard | Use the whiteboard | `/whiteboard` |
| Knowledge hub and help | Access knowledge content and application help | `/knowledge-hub`, `/application-help` |

### Other entry points

| Module | Purpose | Route |
| --- | --- | --- |
| Home | Application landing page | `/home` |
| Mobile forms | Mobile form entry point | `/mobile-form` |
| Public booking | Booking entry point | `/public-booking` |
| Record view | Record viewing entry point | `/view-record` |
| Article view | Article viewing entry point | `/article-view/:id` |
| Developer tools | Developer tools page | `/developer-tools` |

The lack of a frontend route guard on an entry point does not imply that every
API operation or record is publicly accessible.

## Backend modules and integrations

The API is organized around controllers, services, repositories, and models.
The table groups all current controllers by responsibility; controller names
are relative to [`Controllers/`](Controllers/). Use development Swagger for
the current API operations and request shapes.

| Area | Controllers | Responsibility |
| --- | --- | --- |
| Forms and data | `FormGeneration`, `FormOperations`, `FormFieldSetting`, `FormGridSettings`, `FormCSS`, `CheckBoxList`, `SampleForms`, `CommonDataUpdate`, `Database` | Form definitions, form data, field and grid configuration, styles, options, samples, and database operations |
| Workflows and audit | `FormWorkflow`, `FormAuditTrail` | Form approvals and audit events |
| Reports | `Report` | Report operations |
| Identity and access | `Login`, `Security`, `UserRegistration`, `Role`, `Client` | Authentication, users, roles, and client configuration |
| Mobile | `MobileUsers`, `MobileDataOperation` | Mobile users and mobile data operations |
| Files and documents | `FileUpload`, `FileConvertToBase64`, `CloudFile`, `EmployeeDocuments`, `Sharing`, `ZohoWorkDrive` | File handling, cloud storage, employee documents, sharing, and Zoho WorkDrive integration |
| Communication | `Email`, `Notifications` | Email and notifications |
| Planning and collaboration | `CalendarEvents`, `LiveMeeting`, `LeaveManagement`, `Brainstorm`, `StickyNotes`, `Whiteboard` | Calendar, meetings, leave, ideas, notes, and whiteboards |
| Knowledge and public information | `KnowledgeHub`, `PublicStats` | Knowledge content and public statistics |
| AI | `AI` | Backend AI endpoints; see [LiveGenAI setup](LiveGenAI/README.md) |

Controller names in the table omit the `Controller` suffix. External services,
storage, email, and AI features require their respective configuration; enabling
the application does not automatically configure those integrations.

## Project layout

| Path | Purpose |
| --- | --- |
| `ClientApplicationV3/` | Angular application and frontend tests |
| `Controllers/`, `Services/`, `Repository/`, `Models/` | API endpoints, application logic, data access, and models |
| `Connections/`, `UtilityHelper/` | Database connection and shared configuration helpers |
| `DBScripts/` | Individual database setup and update scripts |
| `LiveGenAI/` | AI integration documentation |
| `.github/workflows/` | Demo, production, and reusable client deployment workflows |
| `nginx.conf` | Repository reference configuration for Nginx |

## Prerequisites

- .NET SDK 10.
- Node.js 24.15.0 (see `ClientApplicationV3/.nvmrc`) and npm.
- A reachable PostgreSQL database provisioned with the application's schema,
  configuration, and reference data. The scripts in `DBScripts/` are individual
  changes; they are not documented as a complete, ordered database bootstrap.
- A database connection string and the required client configuration. At
  startup, the API reads client `1001` from `livegen.client`, including JWT
  settings; a missing or unreachable database can prevent startup.

Do not commit passwords, tokens, connection strings, or client-specific
secrets. Use local environment variables or a suitable secret store.

## Local development

The following commands use PowerShell and start from the repository root.

1. Install frontend dependencies:

   ```powershell
   Set-Location ClientApplicationV3
   npm ci --legacy-peer-deps
   Set-Location ..
   ```

2. Set `ConnectionStrings__DefaultConnection` in your local environment to the
   PostgreSQL connection string supplied by your administrator. Configure the
   database's client settings and any integration-specific settings separately.

3. If running Angular separately, disable the backend's automatically started
   development server and start the API:

   ```powershell
   $env:AngularDevServer__Enabled = "false"
   dotnet run --launch-profile https
   ```

   The `https` profile listens on `https://localhost:7257` and
   `http://localhost:5290`. Development Swagger is available at
   `https://localhost:7257/swagger`. Trust the local .NET development
   certificate if necessary (`dotnet dev-certs https --trust`).

4. In another terminal, start the frontend:

   ```powershell
   Set-Location ClientApplicationV3
   npm start
   ```

   Open `http://localhost:4200`. The development frontend currently points to
   `https://localhost:44383` (IIS Express). To use the `https` project profile
   above, configure `siteUrl` in
   `ClientApplicationV3/src/app/environments/environment.ts` to
   `https://localhost:7257`. Cross-origin frontend URLs must be enabled in
   `livegen.cors_allowed_origins`; review
   `DBScripts/create_cors_allowed_origins_table.sql` before applying it.

Alternatively, in Development the API can start Angular automatically when
`AngularDevServer:Enabled` is true. Do not start a second Angular server on the
same port.

## Build and test

From `ClientApplicationV3/`:

```powershell
npm run build
npm test
```

From the repository root, `dotnet build` builds the API. A Release publish also
builds the Angular application and includes it in `wwwroot`:

```powershell
dotnet publish -c Release
```

The deployment workflows can instead publish the API with
`-p:SkipAngularBuild=true` and build the frontend separately. Production
frontend builds use `window.location.origin` for API requests, so each deployed
site uses its own origin.

## Deployment and operations

GitHub Actions uses self-hosted Linux runners and environment-specific secrets.
The DEV, QA, and UAT workflows call
`.github/workflows/deploy_livegen_demo_reusable.yml`; pushes to the corresponding
environment branch or manual dispatch trigger their deployment. Client
production workflows call
`.github/workflows/deploy_livegen_client_reusable.yml` and are manually
dispatched from `main`. The main production workflow is also manually
dispatched from `main`.

The workflows deploy to environment-specific directories and use systemd and
Nginx. Review their inputs, GitHub environment secrets, environment files,
database and storage configuration, and deployment logs before running them.
Client workflows configure two API instances per client. The repository
`nginx.conf` is a reference; inspect the active server configuration before
making operational changes.

For a Cloudflare Tunnel targeting Nginx's TLS listener, use an HTTPS origin and
the matching hostname as the Origin Server Name. Keep certificate validation
enabled. Sending plain HTTP to an HTTPS port produces an Nginx 400 response.

Useful checks after deployment:

- `/api/status` should return `App Started`.
- `/health` is the API health endpoint; the workflows also perform local Nginx
  and frontend checks.
- Check the public frontend and API for each intended hostname, since local
  Nginx checks do not verify external tunnel routing.

## Further documentation

- [Angular application](ClientApplicationV3/README.md)
- [LiveGenAI and Ollama setup](LiveGenAI/README.md)
- [Live meetings samples](LIVE_MEETINGS_RUN_SAMPLE.md)
- [Mobile form license integration](MOBILE_FORM_LICENSE_CODE_INTEGRATION.md)
