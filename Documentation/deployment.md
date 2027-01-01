# Deployment, Nginx and CI/CD

## Deployment topology

```mermaid
flowchart TB
    Internet[User HTTPS request] --> N[Nginx :443<br/>TLS + static files + reverse proxy]
    N -->|/api/| Upstream[Nginx upstream pool]
    Upstream --> ApiA[ASP.NET Core systemd instance A<br/>127.0.0.1:port]
    Upstream --> ApiB[ASP.NET Core systemd instance B<br/>127.0.0.1:port]
    N -->|SPA routes/assets| Frontend[Angular browser build<br/>wwwroot or frontend/current/browser]
    ApiA --> Pg[(PostgreSQL)]
    ApiB --> Pg
    ApiA --> AI[Ollama / configured model endpoint]
    ApiB --> AI
    ApiA --> Disk[Configured files / shared storage]
    ApiB --> Disk
    Runner[GitHub Actions self-hosted Linux x64] -->|publish, deploy, systemd restart, nginx validation| ApiA
    Runner -->|frontend release/symlink| Frontend
```

Nginx is configured to proxy `/api/` to upstream pools and serve the Angular
SPA. The .NET Release project target also builds Angular and includes
`dist/DynamicFormEngineProject/browser` in published `wwwroot` unless
`SkipAngularBuild=true`. The production and client deployment workflows build
frontend and API separately in at least some pipelines.

## Nginx layout evidenced in repository

The checked-in [`nginx.conf`](../nginx.conf) is a deployment reference, not a
guarantee that it matches a live host. It configures:

- HTTP port 80 redirecting supported hostnames to HTTPS.
- TLS listeners on 443 with HTTP/2 and configured certificate paths.
- Shared API upstreams: DEV `127.0.0.1:7251`, QA `:7253`, UAT `:7255`.
- Demo PROD upstream `livegen_demo_api` with `least_conn` and API instances
  `:7291` and `:7292`.
- Client upstreams: dnya `7301/7302`, sand `7311/7312`, sart `7321/7322`,
  sneh `7331/7332`, vasu `7341/7342`, shri `7351/7352`.
- Host-specific static roots and `/api/` proxy routes for demo, production and
  client domains, plus SPA index fallback and long-cache static asset rules.

The Nginx reference sets a large request body limit (1,000 MB). ASP.NET Kestrel
and multipart limits in `Program.cs` are 500 MB; the employee document upload
action applies a 26 MiB endpoint-specific limit. Effective limits are therefore
dependent on the particular endpoint and all proxy/server layers.

**WebSocket caveat:** the client production environment configures
`/api/ws/notifications`, while `Program.cs` maps `/ws/notifications`. The
checked-in Nginx API location proxies `/api/` to the upstream and does not
demonstrate a prefix rewrite for that path. Its proxy headers include
`Upgrade`, but configure `Connection` as `"keep-alive"` rather than a WebSocket
upgrade token. Verify the active Nginx location/proxy behavior before
considering production WebSockets operational; this repository does not prove
the public route will upgrade successfully.

## GitHub Actions workflows

### Frontend CI

[`frontend-tests.yml`](../.github/workflows/frontend-tests.yml) runs on pushes
and pull requests using `ubuntu-latest`. It installs Node `24.15.0`, runs
`npm ci` for `ClientApplicationV3` and the root Playwright project, installs
Chromium, runs Angular unit tests, builds the frontend, then runs Playwright
E2E tests.

### Demo DEV / QA / UAT

The `deploy_livegen_demo_dev.yml`, `deploy_livegen_demo_qa.yml`, and
`deploy_livegen_demo_uat.yml` wrappers run on their respective branch pushes
and manual dispatch, then call
[`deploy_livegen_demo_reusable.yml`](../.github/workflows/deploy_livegen_demo_reusable.yml).
The reusable workflow:

1. Uses a self-hosted Linux x64 runner, selects Node using
   `ClientApplicationV3/.nvmrc`, and validates dotnet/node/npm.
2. Publishes the API with the embedded frontend build skipped and builds a
   versioned Angular release separately.
3. Requires the environment's `/etc/livegen/*.env` file to specify its
   dedicated database using `ConnectionStrings__DefaultConnection`. Demo PROD
   uses `/etc/livegen/demo.env`.
4. Backs up the API and service configuration, deploys to
   `/var/www/livegen_demo_*`, configures two systemd instances, and checks
   `/health`.
5. Validates and reloads Nginx, switches the frontend release symlink, and
   checks `/api/status` and the frontend for the target hostname.

The demo reusable workflow accepts optional `database_script` and
`database_verify_script` inputs as well as `database_postdeploy_script`. DEV,
QA, UAT and demo production wrappers
expose these inputs for manual runs. The workflow backs up the selected demo
database when either change script is supplied, optionally applies
`database_script` before deployment, then optionally applies
`database_postdeploy_script` after the API restart. It runs the verification
SQL after both changes, restores the database on failure and removes the backup
on success.

After the QA deployment succeeds, `deploy_livegen_demo_qa.yml` runs the
repository's Playwright browser suite against `https://qa.livegentechnologies.com`.
This includes a regression pass over the active forms visible to the QA user:
it opens each form's add dialog and verifies that dynamic fields render, without
submitting records. Configure the repository secrets `QA_E2E_EMAIL` and
`QA_E2E_PASSWORD` with a dedicated QA account that can insert records for every
form in the tenant. Without both secrets, this authenticated test is skipped and
the workflow emits a warning; the unauthenticated status and application smoke
checks still run. Playwright traces and the per-form JSON report are uploaded as
the `qa-playwright-results` artifact, and failures create or update a GitHub
issue. This checks form loading/rendering, not persisted submission behavior.

Client and demo API instances use systemd units named
`livegen-<client-code>-<port>.service` (for example,
`livegen-dnya-7301.service` or `livegen-dev-7261.service`). Deployments check
ownership and back up these units alongside legacy `livegen<port>.service`
units so they can migrate and roll back existing deployments safely.

For an existing Angular frontend directory, activation retains its contents in
the new release without overwriting newly built files and moves the original
directory to a uniquely named backup under `frontend/`. It restores the
directory if activation fails. Directories with symlinks, special files, or
mount points require manual inspection; previous release files are also retained
in subsequent releases.

The configured API ports are DEV `7261`-`7262`, QA `7271`-`7272`, and UAT
`7281`-`7282`. Manual runs must use the corresponding branch.

### Demo production

[`deploy_livegen_demo_prod.yml`](../.github/workflows/deploy_livegen_demo_prod.yml)
is manually dispatched and only deploys `main` through the same reusable
workflow. It deploys to `/var/www/livegen_demo_prod`, manages
`livegen-demo-7291.service` and `livegen-demo-7292.service`, updates the
`livegen_demo_api` Nginx upstream, and switches `frontend/current` to the new
release after API health checks. The workflow retains `prod` as its client ID
for `main` branch gating, the production database, storage, and deployment path;
its runtime Nginx, upstream, and service identifiers use `demo`. The deployment
validates and migrates legacy `livegen-prod-*` service units and the
`livegen_prd_api` reference before taking backups, and refuses to proceed if
both legacy and `demo` resources exist.

### Client production

`deploy_livegen_dnya_prod.yml`, `deploy_livegen_sand_prod.yml`,
`deploy_livegen_sart_prod.yml`, `deploy_livegen_sneh_prod.yml`,
`deploy_livegen_vasu_prod.yml`, and `deploy_livegen_shri_prod.yml` are manual
wrappers around
[`deploy_livegen_client_reusable.yml`](../.github/workflows/deploy_livegen_client_reusable.yml).
The reusable workflow requires `main`, uses a client-specific GitHub
environment, deployment directory, hostname, dedicated database name,
environment file, storage path, and starting port. It publishes the API with
the embedded frontend build skipped; separately builds Angular, creates two
API service instances, checks the environment file's database name, validates
Nginx ownership/configuration, reloads it and performs health checks.

Client production wrappers accept optional `database_script`,
`database_postdeploy_script` and `database_verify_script` workflow inputs.
Each value is a repository-relative SQL path under `DBScripts`. The change and
verification scripts must be supplied together. For a post-deployment-only
change, leave `database_script` empty, and supply both
`database_postdeploy_script` and `database_verify_script`. The workflow:

1. Validates the client database connection and SQL paths.
2. Creates a custom-format backup of the dedicated client database.
3. Optionally runs `database_script` in a transaction before deploying the API.
4. Deploys and restarts the client API instances.
5. Optionally runs `database_postdeploy_script` in a transaction, restarts the
   API instances again, and checks their health.
6. Runs `database_verify_script` after all requested changes.
7. Restores the database and restarts the API if deployment fails; removes the
   backup after successful deployment.

For the LiveGenAI settings update, set the manual run inputs to:

```text
database_script: (leave empty unless another pre-deployment SQL change is needed)
database_postdeploy_script: DBScripts/postdeployment_update_livegen_ai_settings.sql
database_verify_script: DBScripts/verify_postdeployment_livegen_ai_settings.sql
```

An optional `database_postdeploy_script` can also run a transactional SQL
update after the API instances restart. The helper restarts and health-checks
those instances again after the update, then runs `database_verify_script`.
For example, the LiveGenAI settings update can use
`DBScripts/postdeployment_update_livegen_ai_settings.sql` together with
`DBScripts/verify_postdeployment_livegen_ai_settings.sql`. That script changes
the selected database's active `client_id = 1001` row to the loopback Ollama
URL and documented Qwen model while preserving the other JSON settings. Its
verification also checks the four-character `client_code` for a client
deployment; demo environment aliases (`dev`, `qa`, `uat`, `prod`) are scoped by
their dedicated database instead.

Both change SQL files must contain `BEGIN` and `COMMIT`. The SQL can use psql
variables `:'client_code'` and `:'db_name'`. The deployment helper derives
`client_code` from the selected environment filename (for example, `dnya.env`
produces `DNYA`) and takes `db_name` from the selected workflow. The SQL still
targets the active row with `client_id = 1001` inside that dedicated database;
the environment-specific `client_code` is the value being assigned and verified.
For backups and SQL execution, the helper converts common Npgsql connection
option names and SSL modes, replaces semicolon separators with libpq-compatible
spaces, and removes Npgsql-only options such as pooling, command timeouts, and
automatic-preparation settings before invoking `pg_dump` or `psql`. It repeats
that filtering so consecutive unsupported options are all removed.
The verification SQL should fail when the required schema or data is not present.
If no database script is supplied, existing deployments
continue without a database change.

Environment-specific values and secrets are workflow inputs/secrets and
host-side environment files; this guide intentionally does not copy secret
values. `RUNNER_SUDO_PASSWORD` is required by deployment workflows.

## Systemd and storage

Deployment instances listen on loopback HTTP; Nginx is the public TLS-facing
proxy. Client/demo service config uses `EnvironmentFile` and sets a production
environment. Client deployments use a client-specific `CLOUD_STORAGE_PATH`.
The helper [`create_livegen_server_instance.sh`](../create_livegen_server_instance.sh)
can configure 1–10 Demo PROD instances in port range 7291–7300, systemd
services, shared storage directories, and the `livegen_demo_api` Nginx upstream.
It requires the environment file, published DLL/frontend files and Nginx
configuration to exist first.

The standalone [`Manage-Nginx.ps1`](../Manage-Nginx.ps1) is a Windows
development helper for starting/reloading a locally installed Nginx binary; it
contains machine-specific path settings and is not the Linux deployment
workflow.

## Operational configuration and validation

Configuration is drawn from `appsettings*.json`, environment variables,
database client settings and deployment environment files. The documentation
does not copy values from `appsettings.json`. Common deployment-time needs:

- `ConnectionStrings__DefaultConnection` and existing database schema/data.
- JWT issuer, audience and signing key as consumed from database settings.
- Allowed browser origins in `livegen.cors_allowed_origins`.
- File upload, report, shared-file, temporary and client storage paths/rights.
- Email provider configuration and any cloud/AI/PDF provider credentials.
- Per-environment systemd service files, Nginx TLS certificates and hostnames.

`/health` is used by deployment workflows as the API process probe;
`/api/status` and the static `<app-root>` check are used for proxy/frontend
verification. Passing local loopback checks does not prove public DNS, firewall,
tunnel, certificate, or external provider health.
