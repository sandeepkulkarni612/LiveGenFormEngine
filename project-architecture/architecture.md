# Architecture, stack and source layout

## System architecture

The Angular single-page application calls the ASP.NET Core API over HTTP. The
API uses PostgreSQL through Npgsql/raw SQL and, where configured, calls Ollama's
OpenAI-compatible HTTP API. Nginx terminates the public site and proxies to one
or more loopback-bound API instances. WebSocket endpoints share the API host.

```mermaid
flowchart LR
    User[Browser / mobile client] -->|HTTPS, Angular SPA| Nginx[Nginx reverse proxy]
    Nginx -->|HTTP loopback / upstream| Api[ASP.NET Core API]
    Api -->|Npgsql / SQL| Pg[(PostgreSQL)]
    Api -->|HTTP OpenAI-compatible API| Ollama[Ollama / configured AI endpoint]
    Api -->|SMTP / MailKit| Mail[Email server]
    Api -->|configured external APIs| External[Zoho WorkDrive / Adobe PDF / other configured services]
    Api -->|WebSocket| User
    Nginx -->|static SPA files| User
```

External services in the diagram are conditional integrations, not guaranteed
to be enabled in every deployment. See [Integrations](integrations.md).

## Technology stack and declared versions

| Layer | Declared technology / version | Evidence and notes |
| --- | --- | --- |
| Backend runtime | ASP.NET Core / .NET `net10.0` | Project target in [`LiveGenFormEngineServer.csproj`](../LiveGenFormEngineServer.csproj). SDK patch version is runner/environment-dependent. |
| Backend language | C#; nullable and implicit usings enabled | Same project file. |
| API | ASP.NET Core controllers, built-in authentication/authorization, NSwag OpenAPI | [`Program.cs`](../Program.cs). Swagger/OpenAPI middleware is enabled only in Development. |
| Database | PostgreSQL, accessed using Npgsql `10.0.0` and EF Core PostgreSQL provider `10.0.0` | Package references. The application largely uses direct Npgsql commands; no active EF `DbContext` registration is present in `RegisterServices.cs`. PostgreSQL server version is not specified. |
| Frontend | Angular packages `22.1.1`; CDK and Material `^22.2.5` | [`ClientApplicationV3/package.json`](../ClientApplicationV3/package.json). |
| Frontend language | TypeScript `~6.0.3` | Frontend package manifest. |
| Frontend build | Angular CLI/build `22.1.1`; Tailwind CSS `^4.1.12` | Frontend package manifest/config. |
| Frontend runtime | Node.js `>=22.22.3 <23`, `>=24.15.0 <25`, or `>=26.0.0`; npm package manager `11.17.0` | Frontend package `engines` and `packageManager`. CI selects Node `24.15.0`. |
| Unit/browser testing | Angular test builder / Vitest `^4.0.8`; Playwright `^1.65.1` | Frontend and root package manifests; browser suite in `e2e/`. |
| Reverse proxy | Nginx | [`nginx.conf`](../nginx.conf), deploy workflows, and instance-creation script. |
| CI/CD | GitHub Actions; self-hosted Linux x64 for deployment | [`.github/workflows/`](../.github/workflows/) |

### Backend package inventory

The project directly references: Adobe.PDFServicesSDK `4.3.1`, Cake.Powershell
`4.0.0`, Cronos `0.11.1`, DocumentFormat.OpenXml `3.3.0`, MailKit `4.14.1`,
Microsoft.AspNetCore.Authentication.JwtBearer `10.0.1`,
Microsoft.AspNetCore.OpenApi `10.0.1`,
Microsoft.AspNetCore.SpaServices.Extensions `10.0.1`,
Microsoft.EntityFrameworkCore.Design `10.0.1` (private assets), MimeKit
`4.14.0`, Newtonsoft.Json `13.0.4`, Npgsql `10.0.0`,
Npgsql.EntityFrameworkCore.PostgreSQL `10.0.0`, Npgsql.Json.NET `10.0.0`,
NSwag.AspNetCore `14.6.3`, PDFsharp `6.2.3`, QuestPDF `2025.12.0`, RestSharp
`113.0.0`, SSH.NET `2025.1.0`, Swashbuckle.AspNetCore.SwaggerUI `10.0.1`,
System.Net.Http `4.3.4`, and System.Text.RegularExpressions `4.3.1`.

## Backend request/data lifecycle

```mermaid
sequenceDiagram
    participant B as Browser / Angular
    participant N as Nginx
    participant A as ASP.NET Core middleware
    participant C as Controller
    participant S as Service
    participant R as Repository / query executor
    participant D as PostgreSQL
    B->>N: HTTP request + optional Bearer JWT
    N->>A: Proxy request; forwarded headers
    A->>A: CORS, authentication, authorization, routing
    A->>C: Bind route/query/body and dispatch
    C->>S: Validate/coordinate operation
    S->>R: Domain/data request
    R->>D: Parameterized SQL via Npgsql
    D-->>R: Rows/result
    R-->>S: Converted data
    S-->>C: Result / exception
    C-->>B: HTTP status + JSON/file response
```

The exact path varies by controller: some controllers call service classes,
some use repositories directly, and several legacy operations route through
`FormOperationsService` and `FormOperationsRepository`. WebSockets use mapped
endpoints in `Program.cs`, not MVC controller routes. Details are in
[Backend modules and API](backend-api.md).

## Repository structure

```text
LiveGenFormEngine/
├── ClientApplicationV3/       Angular app, tests, static assets and build config
│   ├── public/                 Static files copied by Angular build
│   ├── scripts/                Frontend publish/build helper
│   └── src/                    App bootstrap, styles and app source
│       └── app/                Components, layouts, pages, services, utilities
├── Controllers/                ASP.NET Core HTTP API controllers
├── Services/                   Application services, interfaces, security, AI helpers
├── Repository/                 SQL/data-access classes and repository interfaces
├── Models/                     Request/response DTOs and shared model types
├── Connections/                PostgreSQL connection and query execution
├── UtilityHelper/              Configuration, conversion and SQL helpers
├── Background_Workers/         Hosted email, notification, cleanup and socket workers
├── DBScripts/                  Incremental PostgreSQL migrations, seed and repair scripts
├── LiveGenAI/                  AI/Ollama setup notes
├── NginxConfigUpdate/          C# utilities and SQL for Nginx/client setup
├── Enum/                       Shared operation and process enums
├── Properties/                 .NET launch settings
├── wwwroot/                    Published Angular browser output destination
├── e2e/                        Playwright end-to-end tests
├── .github/workflows/          CI, reusable deploy workflows and environment wrappers
├── Program.cs                  API host, middleware, auth, WebSockets and health endpoints
├── RegisterServices.cs         Dependency-injection registrations
├── LiveGenFormEngineServer.csproj / .sln
├── nginx.conf                  Nginx reference configuration
└── create_livegen_server_instance.sh
```

Generated `bin/`, `obj/`, `node_modules/`, and `dist/` are excluded from this
guide. The folder tree records repository source/configuration, not generated
publish output.

## Architectural patterns and important relationships

- **Angular feature UI → Angular service → `/api/...`**: route components use
  feature services that create HTTP requests using `EnvService`/the configured
  API origin. The auth interceptor attaches the stored Bearer token for normal
  API requests.
- **Controller → service → repository**: the prevalent backend layering.
  Repositories depend on `SqlConnectionService`, `PgSqlQueryExecutor`, or raw
  Npgsql. DI and hosted-worker registrations live in
  [`RegisterServices.cs`](../RegisterServices.cs).
- **Dynamic form records**: metadata is held in shared `livegen` catalog tables;
  operational form tables are generated or tenant-specific. Their complete
  definitions are not checked in as a full schema dump.
- **Tenant context**: the token and service layer carry `UserSchemaName` and
  often user email/role; some modules use `livegen` shared tables plus
  `user_schema_name` scope columns. This is tenant-aware data access, not
  evidence of a separate database per tenant.
- **Async side effects**: email jobs, notification synchronization, workflow
  escalation and document cleanup run in hosted services. WebSocket events
  deliver notification counts and collaboration room messages.

The related feature inventories and implementation boundaries are documented in
[Frontend](frontend.md), [Backend/API](backend-api.md), and
[Database](database.md).
