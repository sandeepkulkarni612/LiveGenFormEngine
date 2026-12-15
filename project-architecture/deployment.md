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
- Production upstream `livegen_prd_api` with `least_conn` and API instances
  `:7257` and `:7258`.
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
2. Runs Release `dotnet publish` (the project target builds and embeds Angular).
3. Checks the API DLL/settings and Angular `wwwroot/index.html`.
4. Requires an environment file under `/etc/livegen/` containing
   `ConnectionStrings__DefaultConnection`, deploys to an environment-specific
   `/var/www/livegen_demo_*` path, configures/restarts the matching systemd
   service, and health-checks `/health`.
5. Validates/reloads Nginx and probes `/api/status` and the frontend locally
   with the target hostname.

Configured ports in the reusable workflow are DEV `7251`, QA `7253`, UAT
`7255`.

### Demo production

[`deploy_livegen_demo_prod.yml`](../.github/workflows/deploy_livegen_demo_prod.yml)
is manually dispatched and only deploys `main`. It publishes the API with
`SkipAngularBuild=true`, builds a versioned frontend release separately, deploys
to `/var/www/livegen_demo_prod`, and manages `livegen7257.service` and
`livegen7258.service`. It creates/updates `frontend/current` and the Nginx
upstream with validation/backup logic, restarts services and checks health.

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

Environment-specific values and secrets are workflow inputs/secrets and
host-side environment files; this guide intentionally does not copy secret
values. `RUNNER_SUDO_PASSWORD` is required by deployment workflows.

## Systemd and storage

Deployment instances listen on loopback HTTP; Nginx is the public TLS-facing
proxy. Client/demo service config uses `EnvironmentFile` and sets a production
environment. Client deployments use a client-specific `CLOUD_STORAGE_PATH`.
The helper [`create_livegen_server_instance.sh`](../create_livegen_server_instance.sh)
can configure 1–11 production instances in port range 7257–7267, systemd
services, shared storage directories, and the production Nginx upstream.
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
