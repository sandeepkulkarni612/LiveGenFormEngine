# Client Nginx Configuration Migration

Client and demo deployments now update only:

```text
/etc/nginx/conf.d/livegen-clients/<client_id>.conf
```

Before using the updated workflows, migrate the existing client routes once. The deployment preflight intentionally fails until the main configuration includes this exact glob inside its `http {}` block:

```nginx
include /etc/nginx/conf.d/livegen-clients/*.conf;
```

## One-time server migration

1. Back up the current main configuration and Nginx configuration directory. Do not edit the live configuration without a recoverable copy.
2. Create the included directory:

   ```bash
   sudo install -d -o root -g root -m 755 /etc/nginx/conf.d/livegen-clients
   ```

3. Add the include directive above inside the `http {}` block of `/etc/nginx/nginx.conf`.
4. Move each existing client's API `upstream`, HTTP-to-HTTPS redirect server block, and HTTPS server block from the main configuration into its own file. Preserve its current hostname, document root, certificates, headers, and proxy settings. Remove those moved blocks from the main configuration.
5. Remove each migrated hostname from any shared HTTP redirect `server_name` list. A client hostname must not remain in the main configuration as well as its client file.
6. Use `<client_id>.conf` as the file name, except Demo PROD uses `demo.conf` while its workflow client ID remains `prod`. The current repository environments are `dev`, `qa`, `uat`, `demo` (Demo PROD), `dnya`, `sand`, `sart`, `sneh`, `vasu`, and `shri`. Demo PROD uses the `livegen_demo_api` upstream, `livegen-demo-<port>.service` units, and `/etc/livegen/demo.env`; `prod` remains only the deployment client's branch-gating and production-data identifier.
7. Validate the complete combined configuration and check that each hostname/upstream is defined only once:

   ```bash
   sudo nginx -t
   sudo nginx -T
   ```

   Only after those checks pass, apply the migration with a graceful reload:

   ```bash
   sudo systemctl reload nginx
   ```

Do not replace the main Nginx configuration with a partially migrated version. If validation or the reload fails, restore the backup and validate it before reloading.

The repository's [`nginx.conf`](../nginx.conf) remains the workflow's source template for creating a missing client file. It still contains the legacy combined routes; do not copy it wholesale over the migrated live main configuration.

For each deployment, the active `server 127.0.0.1:<port>` entries in that repository upstream block determine the API instance count. The entries must be consecutive, start at the wrapper's configured `start_port`, and contain between one and ten servers. The workflow creates, starts, and health-checks the matching API services, and writes the same ports into that client's `livegen-clients/<client_id>.conf`. For example, adding port `7313` to `livegen_sand_api` makes the next SAND deployment create and route to ports `7311`, `7312`, and `7313`. Missing, duplicate, non-consecutive, or over-ten upstream entries fail before backups or deployment changes.

## Editing after migration

The workflows take a per-client backup, check that the file has not changed before installation, and restore only if the live file still matches the version deployed by that run. If a manual edit is detected, deployment or rollback stops and retains the backup rather than overwriting the edit.

The workflow holds the advisory lock during installation, Nginx validation/reload, and its API route check. For manual changes, use the same lock so an edit cannot interleave with that activation:

```bash
sudo flock -x /run/lock/livegen-nginx.lock sudoedit /etc/nginx/conf.d/livegen-clients/<client_id>.conf
```

An advisory lock only coordinates processes that use it. A direct edit by an administrator can bypass the lock; the deployment's content checks are the safeguard against overwriting such a change.
