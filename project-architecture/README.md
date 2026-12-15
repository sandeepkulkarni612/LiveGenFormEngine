# LiveGen Form Engine — technical documentation

This documentation is an evidence-based guide to the repository at the time it
was inspected. It is based on the checked-in application code, Angular source,
SQL scripts, configuration and CI/CD workflows. It does not claim to represent
the live database or deployed infrastructure where those are not included in
the repository.

## Documentation map

1. [Architecture, stack and source layout](architecture.md)
2. [Angular frontend](frontend.md)
3. [Backend modules and complete active API route inventory](backend-api.md)
4. [PostgreSQL structure and known schema](database.md)
5. [Integrations, AI and feature status](integrations.md)
6. [Deployment, Nginx and CI/CD](deployment.md)

The documents include Mermaid diagrams for system architecture, frontend,
backend, database relationships, API request flow and deployment.

## How to interpret implementation status

- **Implemented** means there is active source code, endpoint code, SQL, or a
  workflow implementing the behavior described.
- **Partial/configuration-dependent** means code exists, but operation depends
  on external credentials, tenant data, services, tables, or environment
  configuration not supplied by this repository.
- **Not established** means the checked-in files do not prove that the feature
  is deployed or fully implemented. It is not a claim that the feature is
  absent from a running installation.

## Important limitations

- The repository contains incremental SQL scripts, not a complete ordered
  PostgreSQL bootstrap or schema dump. The live schema, dynamic tenant schemas,
  exact installed columns, and server version cannot be fully determined from
  source alone.
- The source contains multiple deployment workflows and examples. A workflow
  or configuration file documents intended automation, not the current
  production host state.
- No source, SQL structure, package manifest, or runtime configuration was
  modified to create this documentation.

## Primary source references

- API startup and middleware: [`Program.cs`](../Program.cs),
  [`RegisterServices.cs`](../RegisterServices.cs)
- Backend project and package versions:
  [`LiveGenFormEngineServer.csproj`](../LiveGenFormEngineServer.csproj)
- Angular workspace and package versions:
  [`ClientApplicationV3/angular.json`](../ClientApplicationV3/angular.json),
  [`ClientApplicationV3/package.json`](../ClientApplicationV3/package.json)
- PostgreSQL scripts: [`DBScripts/`](../DBScripts/)
- Deployment workflows: [`.github/workflows/`](../.github/workflows/)
- Existing product overview: [`README.md`](../README.md)
