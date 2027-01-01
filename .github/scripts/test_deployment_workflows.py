import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import textwrap
import unittest


ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github" / "workflows"
BASH = shutil.which("bash")
if BASH is None and os.name == "nt":
    BASH = next(
        (
            str(path)
            for path in (
                Path(r"C:\Program Files\Git\bin\bash.exe"),
                Path(r"C:\Program Files\Git\usr\bin\bash.exe"),
            )
            if path.is_file()
        ),
        "bash",
    )
elif BASH is None:
    BASH = "bash"


def step_script(filename, name):
    lines = (WORKFLOWS / filename).read_text().splitlines()
    start = lines.index(f"      - name: {name}")
    run = lines.index("        run: |", start)
    body = []
    for line in lines[run + 1:]:
        if line and not line.startswith("          "):
            break
        body.append(line)
    return textwrap.dedent("\n".join(body)) + "\n"


def step_names(filename):
    return [
        line.strip()[len("- name: "):]
        for line in (WORKFLOWS / filename).read_text().splitlines()
        if line.startswith("      - name: ")
    ]


def bash_path(path):
    value = str(path)
    if os.name == "nt":
        drive, tail = os.path.splitdrive(value)
        if drive:
            return f"/{drive[0].lower()}{tail.replace(os.sep, '/')}"
    return value.replace("\\", "/")


def native_path(path):
    value = str(path)
    if os.name == "nt" and len(value) > 3 and value[0] == "/" and value[2] == "/":
        return Path(f"{value[1].upper()}:{value[2:]}")
    return Path(value)


def without_sudo(script):
    return script.replace(
        """printf '%s\\n' "$SUDO_PASSWORD" | sudo -S -p '' "$@" """.rstrip(),
        '"$@"',
    )


class DemoServiceConfigurationTests(unittest.TestCase):
    def test_environment_callers_use_reusable_workflow(self):
        reusable = "./.github/workflows/deploy_livegen_demo_reusable.yml"
        for name, port in (("dev", 7261), ("qa", 7271), ("uat", 7281), ("prod", 7291)):
            with self.subTest(environment=name):
                caller = (WORKFLOWS / f"deploy_livegen_demo_{name}.yml").read_text()
                if name != "prod":
                    self.assertIn(f"      - {name.upper()}\n", caller)
                self.assertIn("  workflow_dispatch:\n", caller)
                self.assertIn(f"    uses: {reusable}\n", caller)
                self.assertIn(f"      client_id: {name}\n", caller)
                self.assertIn(f'      start_port: "{port}"\n', caller)
                self.assertIn("    secrets: inherit\n", caller)
                if name == "prod":
                    self.assertIn("      env_file: /etc/livegen/demo.env\n", caller)

    def test_demo_workflow_matches_each_environment_to_its_branch(self):
        workflow = (WORKFLOWS / "deploy_livegen_demo_reusable.yml").read_text()
        self.assertIn(
            "RUNTIME_ID: ${{ inputs.client_id == 'prod' && 'demo' || inputs.client_id }}",
            workflow,
        )
        self.assertEqual(workflow.count("${RUNTIME_ID}.conf"), 6)
        self.assertNotIn("${CLIENT_ID}.conf", workflow)
        self.assertTrue((ROOT / "NginxConfigSettings" / "livegen-clients" / "demo.conf").is_file())
        self.assertFalse((ROOT / "NginxConfigSettings" / "livegen-clients" / "prod.conf").exists())
        for name, branch in (("dev", "DEV"), ("qa", "QA"), ("uat", "UAT"), ("prod", "main")):
            with self.subTest(environment=name):
                self.assertIn(
                    f"inputs.client_id == '{name}' && github.ref == 'refs/heads/{branch}'",
                    workflow,
                )
        script = step_script("deploy_livegen_demo_reusable.yml", "Configure and Restart Client APIs")
        self.assertIn("WorkingDirectory=${DEPLOY_PATH}", script)
        self.assertIn("EnvironmentFile=${ENV_FILE}", script)
        self.assertIn("ExecStart=/usr/bin/dotnet ${DEPLOY_PATH}/LiveGenFormEngineServer.dll", script)
        self.assertIn('service="livegen-${RUNTIME_ID}-${port}.service"', script)
        self.assertIn("Description=LiveGen ${RUNTIME_ID} API ${port}", script)
        self.assertIn('legacy_service="livegen${port}.service"', script)
        self.assertIn('/etc/systemd/system/$service.d/livegen-environment.conf', script)
        nginx_migration = step_script("deploy_livegen_demo_reusable.yml", "Migrate Demo PROD Nginx naming")
        self.assertIn("livegen_prd_api livegen_demo_api", nginx_migration)
        service_migration = step_script(
            "deploy_livegen_demo_reusable.yml", "Migrate and Prepare Demo PROD API services"
        )
        self.assertIn("prepare-demo-production-services.sh", service_migration)

        server_setup = (ROOT / "create_livegen_server_instance.sh").read_text()
        self.assertIn('service_name="livegen-demo-${port}.service"', server_setup)
        self.assertIn("livegen_demo_api", server_setup)

    def test_demo_prod_recovery_runs_before_api_backup(self):
        names = step_names("deploy_livegen_demo_reusable.yml")
        prepare_services = names.index("Migrate and Prepare Demo PROD API services")
        migrate_nginx = names.index("Migrate Demo PROD Nginx naming")
        api_backup = names.index("Create Client API Backup")
        self.assertLess(prepare_services, migrate_nginx)
        self.assertLess(migrate_nginx, api_backup)


class QAPostDeploymentWorkflowTests(unittest.TestCase):
    def test_qa_smoke_tests_follow_successful_deployment_and_report_failures(self):
        workflow = (WORKFLOWS / "deploy_livegen_demo_qa.yml").read_text()

        self.assertIn("qa_tests:\n", workflow)
        self.assertIn("    needs: deploy\n", workflow)
        self.assertIn("PLAYWRIGHT_BASE_URL: https://qa.livegentechnologies.com", workflow)
        self.assertIn("QA_E2E_EMAIL: ${{ secrets.QA_E2E_EMAIL }}", workflow)
        self.assertIn("QA_E2E_PASSWORD: ${{ secrets.QA_E2E_PASSWORD }}", workflow)
        self.assertIn("npx playwright test\n", workflow)
        self.assertIn("qa-playwright-results", workflow)
        form_regression = (ROOT / "e2e" / "qa-forms-regression.spec.ts").read_text()
        self.assertIn("/api/FormCSS/ListOfAllFormNames", form_regression)
        self.assertIn("/dashboard/forms/${encodeURIComponent(form.formCode)}", form_regression)
        self.assertIn("button[title=\"Add New Record\"]", form_regression)
        self.assertIn("qa-form-regression-report.json", form_regression)
        self.assertIn("without submitting records", form_regression)
        self.assertIn("report_qa_failure:\n", workflow)
        self.assertIn("needs.qa_tests.outputs.smoke_result == 'failure'", workflow)
        self.assertIn("      issues: write\n", workflow)
        self.assertIn("actions/github-script@v7", workflow)
        self.assertIn("is:open in:title", workflow)

        smoke_test = (ROOT / "e2e" / "qa-smoke.spec.ts").read_text()
        self.assertIn("request.get('/api/status')", smoke_test)
        self.assertIn("page.goto('/')", smoke_test)
        self.assertIn("app-root", smoke_test)


class ClientServiceNamingTests(unittest.TestCase):
    def test_client_uses_client_and_port_service_names_and_preserves_legacy_lookup(self):
        workflow = (WORKFLOWS / "deploy_livegen_client_reusable.yml").read_text()
        self.assertIn('service="livegen-${CLIENT_ID}-${port}.service"', workflow)
        self.assertIn('legacy_service="livegen${port}.service"', workflow)
        self.assertIn('"livegen${port}.service" "livegen-${CLIENT_ID}-${port}.service"', workflow)
        self.assertIn('/etc/systemd/system/$service.d/livegen-environment.conf', workflow)

    def test_both_workflows_install_and_start_named_units(self):
        for filename, client, port in (
            ("deploy_livegen_client_reusable.yml", "shri", 7351),
            ("deploy_livegen_demo_reusable.yml", "dev", 7261),
        ):
            for instance_count in (2, 3, 10):
                with self.subTest(workflow=filename, instance_count=instance_count), tempfile.TemporaryDirectory() as temp:
                    script = without_sudo(step_script(filename, "Configure and Restart Client APIs"))
                    for command in ("install", "rm", "systemctl", "curl"):
                        script = script.replace(f"/usr/bin/{command}", f"mock_{command}")
                    script = """mock_install() { printf 'install %s\\n' "$4" >> "$TEST_LOG"; }
mock_rm() { printf 'remove %s\\n' "$3" >> "$TEST_LOG"; }
mock_systemctl() { printf 'systemctl %s\\n' "$*" >> "$TEST_LOG"; }
systemctl() { return 0; }
mock_curl() { printf '{"Status":"Healthy"}'; }
""" + script
                    log = Path(temp) / "commands"
                    env = dict(os.environ, CLIENT_ID=client, RUNTIME_ID=client, START_PORT=str(port),
                               INSTANCE_COUNT=str(instance_count), RUNNER_TEMP=temp, TEST_LOG=str(log),
                               SUDO_PASSWORD="unused", DEPLOY_PATH="/tmp/livegen-test",
                               ENV_FILE="/tmp/livegen-test.env", STORAGE_PATH="/tmp/livegen-storage")
                    result = subprocess.run(
                        [BASH, "-e", "-o", "pipefail", "-s"], input=script,
                        env=env, text=True, capture_output=True,
                    )
                    self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                    commands = log.read_text()
                    for current in range(port, port + instance_count):
                        named = f"livegen-{client}-{current}.service"
                        self.assertIn(f"install /etc/systemd/system/{named}\n", commands)
                        self.assertIn(f"systemctl restart {named}\n", commands)
                        self.assertIn(f"systemctl disable --now livegen{current}.service\n", commands)
                        self.assertIn(f"remove /etc/systemd/system/{named}.d/livegen-environment.conf\n", commands)
                    extra_port = port + instance_count
                    self.assertNotIn(
                        f"install /etc/systemd/system/livegen-{client}-{extra_port}.service\n",
                        commands,
                    )


class UpstreamInstanceCountWorkflowTests(unittest.TestCase):
    def test_both_workflows_resolve_count_from_repository_upstream(self):
        for filename in (
            "deploy_livegen_client_reusable.yml",
            "deploy_livegen_demo_reusable.yml",
        ):
            with self.subTest(workflow=filename):
                workflow = (WORKFLOWS / filename).read_text()
                step = step_script(filename, "Resolve API Instance Count")
                self.assertIn("resolve-nginx-upstream-instance-count.py", step)
                self.assertIn('"$GITHUB_WORKSPACE/nginx.conf"', step)
                self.assertIn('>> "$GITHUB_ENV"', step)
                self.assertNotIn('INSTANCE_COUNT: "2"', workflow)
                self.assertIn('! [[ "$INSTANCE_COUNT" =~ ^([1-9]|10)$ ]]', workflow)
                self.assertIn("for ((index = 0; index < 10; index++)); do", workflow)
                self.assertIn("for ((index = INSTANCE_COUNT; index < 10; index++)); do", workflow)

        demo_step = step_script(
            "deploy_livegen_demo_reusable.yml", "Resolve API Instance Count"
        )
        self.assertIn('upstream_id="$RUNTIME_ID"', demo_step)
        self.assertIn('"$GITHUB_WORKSPACE/nginx.conf" "livegen_${upstream_id}_api"', demo_step)


class DeploymentSequenceTests(unittest.TestCase):
    def test_client_and_demo_workflows_follow_backup_and_activation_gates(self):
        success_order = (
            "Checkout Source",
            "Resolve API Instance Count",
            "Setup Node.js",
            "Validate Build Tools",
            "Install Frontend Dependencies",
            "Publish API",
            "Verify Publish Output",
            "Check Client Service Ownership",
            "Validate All Deployment Inputs",
            "Validate All Database SQL Paths",
            "Validate Database Connectivity",
            "Validate Rollback Configuration",
            "Create Client Database Backup",
            "Create Client API Backup",
            "Create Client Nginx Backup",
            "Verify All Backups",
            "Pre-deployment Database Change",
            "Deploy Client",
            "Build Frontend In Place",
            "Configure and Restart Client APIs",
            "Post-deployment Database Update",
            "Post-deployment Database Verification",
            "Validate API Health",
            "Validate Frontend Files",
            "Validate and Reload Nginx",
            "Activate Frontend",
            "Deployment Smoke Test",
            "Remove Client Nginx Backup",
            "Remove Client API Backup",
            "Remove Client Database Backup",
            "Deployment Summary",
            "Complete job",
        )
        failure_order = (
            "Identify Deployment Failure",
            "Preserve Deployment Logs",
            "Disable Client Traffic",
            "Restore Client Nginx on Failure",
            "Restore Client API on Failure",
            "Restore Client Database on Failure",
            "Verify Rollback",
            "Restore Client Traffic",
            "Retain All Client Backups",
            "Deployment Failure Summary",
        )
        for filename in (
            "deploy_livegen_client_reusable.yml",
            "deploy_livegen_demo_reusable.yml",
        ):
            with self.subTest(workflow=filename):
                names = step_names(filename)
                positions = [names.index(name) for name in success_order]
                self.assertEqual(positions, sorted(positions))
                if filename == "deploy_livegen_client_reusable.yml":
                    ensure_position = names.index("Ensure Client Deployment Directory")
                    self.assertLess(
                        names.index("Validate Database Connectivity"),
                        ensure_position,
                    )
                    self.assertLess(
                        ensure_position,
                        names.index("Validate Rollback Configuration"),
                    )
                    ensure_directory = step_script(
                        filename, "Ensure Client Deployment Directory"
                    )
                    self.assertIn(
                        'sudo_with_password /usr/bin/mkdir -p -- "$DEPLOY_PATH"',
                        ensure_directory,
                    )
                    self.assertIn(
                        'sudo_with_password /usr/bin/test -d "$DEPLOY_PATH"',
                        ensure_directory,
                    )
                    self.assertIn(
                        'sudo_with_password /usr/bin/chown www-data:www-data -- "$DEPLOY_PATH"',
                        ensure_directory,
                    )
                    self.assertIn(
                        'sudo_with_password /usr/bin/chmod 755 -- "$DEPLOY_PATH"',
                        ensure_directory,
                    )
                failure_positions = [names.index(name) for name in failure_order]
                self.assertEqual(failure_positions, sorted(failure_positions))
                self.assertLess(names.index("Deployment Smoke Test"), failure_positions[0])
                self.assertLess(failure_positions[-1], names.index("Remove Client Nginx Backup"))
                self.assertIn(
                    "if: ${{ inputs.database_script != '' || inputs.database_postdeploy_script != '' }}",
                    (WORKFLOWS / filename).read_text(),
                )
                self.assertIn("steps.deployment_smoke_test.outcome != 'success'", (
                    WORKFLOWS / filename
                ).read_text())


class ClientDatabaseDeploymentTests(unittest.TestCase):
    def test_client_workflow_has_client_database_deployment_steps(self):
        workflow = (WORKFLOWS / "deploy_livegen_client_reusable.yml").read_text()
        self.assertIn("database_script:", workflow)
        self.assertIn("database_verify_script:", workflow)
        self.assertIn("Pre-deployment Database Change", workflow)
        self.assertIn("Post-deployment Database Update", workflow)
        self.assertIn("Post-deployment Database Verification", workflow)
        self.assertIn("Restore Client Database on Failure", workflow)
        self.assertIn("Remove Client Database Backup", workflow)

    def test_demo_workflow_has_client_database_deployment_steps(self):
        workflow = (WORKFLOWS / "deploy_livegen_demo_reusable.yml").read_text()
        self.assertIn("database_script:", workflow)
        self.assertIn("database_verify_script:", workflow)
        self.assertIn("Pre-deployment Database Change", workflow)
        self.assertIn("Post-deployment Database Update", workflow)
        self.assertIn("Post-deployment Database Verification", workflow)
        self.assertIn("Restore Client Database on Failure", workflow)
        self.assertIn("Remove Client Database Backup", workflow)
        database_calls = [
            line.strip()
            for line in workflow.splitlines()
            if '"$START_PORT" "$INSTANCE_COUNT" "$DATABASE_POSTDEPLOY_SCRIPT"' in line
        ]
        self.assertTrue(database_calls)
        self.assertTrue(all(call.endswith('"$RUNTIME_ID"') for call in database_calls))

    def test_client_wrappers_expose_database_script_inputs(self):
        for client in ("dnya", "sand", "sart", "sneh", "vasu", "shri", "test"):
            with self.subTest(client=client):
                caller = (WORKFLOWS / f"deploy_livegen_{client}_prod.yml").read_text()
                self.assertIn("database_script:", caller)
                self.assertIn("database_verify_script:", caller)
                self.assertIn(
                    "      database_script: ${{ inputs.database_script }}\n",
                    caller,
                )
                self.assertIn(
                    "      database_verify_script: ${{ inputs.database_verify_script }}\n",
                    caller,
                )
                self.assertIn(
                    "      database_postdeploy_script: ${{ inputs.database_postdeploy_script }}\n",
                    caller,
                )

    def test_demo_wrappers_expose_database_script_inputs(self):
        for environment in ("dev", "qa", "uat", "prod"):
            with self.subTest(environment=environment):
                caller = (
                    WORKFLOWS / f"deploy_livegen_demo_{environment}.yml"
                ).read_text()
                self.assertIn("database_script:", caller)
                self.assertIn("database_verify_script:", caller)
                self.assertIn(
                    "      database_script: ${{ inputs.database_script }}\n",
                    caller,
                )
                self.assertIn(
                    "      database_verify_script: ${{ inputs.database_verify_script }}\n",
                    caller,
                )
                self.assertIn(
                    "      database_postdeploy_script: ${{ inputs.database_postdeploy_script }}\n",
                    caller,
                )

    def test_database_helper_pre_verifies_restores_and_cleans(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            workspace = root / "workspace"
            scripts = workspace / "DBScripts"
            bin_dir = root / "bin"
            scripts.mkdir(parents=True)
            bin_dir.mkdir()

            # The environment filename supplies client_code, independently of
            # the deployment ID used for service names.
            env_file = root / "sand.env"
            env_file.write_text(
                "ConnectionStrings__DefaultConnection="
                "Host=127.0.0.1;Port=5432;Database=livegen_dnya_prod;"
                "Username=postgres;Password=test;SSL Mode=Prefer;"
                "Timeout=15;Application Name=LiveGen;Pooling=True;"
                "No Reset On Close=True;Command Timeout=30;Max Auto Prepare=10;"
                "Auto Prepare Min Usages=5\n"
            )
            change_script = scripts / "change.sql"
            change_script.write_text("BEGIN;\nSELECT 1;\nCOMMIT;\n")
            verify_script = scripts / "verify.sql"
            verify_script.write_text("SELECT 1;\n")
            post_script = scripts / "post.sql"
            post_script.write_text("BEGIN;\nSELECT 1;\nCOMMIT;\n")

            log = root / "commands"
            bash_env = bin_dir / "bash-env.sh"
            bash_env.write_text(
                f"PATH={bash_path(bin_dir)}:$PATH\n"
                "curl() { printf '{\"Status\":\"Healthy\"}'; }\n"
            )
            (bin_dir / "psql").write_text(
                "#!/usr/bin/env bash\n"
                "printf 'psql %s\\n' \"$*\" >> \"$TEST_LOG\"\n"
                "for arg in \"$@\"; do\n"
                "  if [ \"$arg\" = '--command=SELECT current_database();' ]; then\n"
                "    printf 'livegen_dnya_prod\\n'\n"
                "  fi\n"
                "done\n"
            )
            (bin_dir / "pg_dump").write_text(
                "#!/usr/bin/env bash\n"
                "printf 'pg_dump %s\\n' \"$*\" >> \"$TEST_LOG\"\n"
                "connection=\"\"\n"
                "for arg in \"$@\"; do\n"
                "  case \"$arg\" in\n"
                "    --dbname=*) connection=${arg#--dbname=} ;;\n"
                "    --file=*) printf 'backup' > \"${arg#--file=}\" ;;\n"
                "  esac\n"
                "done\n"
                "case \"$connection\" in\n"
                "  *Pooling=*|*'No Reset On Close='*|*'Command Timeout='*|"
                "*'Max Auto Prepare='*|*'Auto Prepare Min Usages='*)\n"
                "    printf 'Npgsql-only connection options were not filtered.\\n' >&2\n"
                "    exit 1 ;;\n"
                "esac\n"
                "case \"$connection\" in\n"
                "  *';'*)\n"
                "    printf 'Npgsql separators were not converted to libpq format.\\n' >&2\n"
                "    exit 1 ;;\n"
                "esac\n"
            )
            (bin_dir / "pg_restore").write_text(
                "#!/usr/bin/env bash\n"
                "printf 'pg_restore %s\\n' \"$*\" >> \"$TEST_LOG\"\n"
            )
            (bin_dir / "systemctl").write_text(
                "#!/usr/bin/env bash\n"
                "printf 'systemctl %s\\n' \"$*\" >> \"$TEST_LOG\"\n"
                "if [ \"$1\" = list-unit-files ]; then\n"
                "  printf 'livegen-dnya-7301.service\\n'\n"
                "fi\n"
            )
            (bin_dir / "curl").write_text(
                "#!/usr/bin/env bash\n"
                "printf '{\"Status\":\"Healthy\"}'\n"
            )
            for command in ("psql", "pg_dump", "pg_restore", "systemctl", "curl"):
                (bin_dir / command).chmod(0o755)

            helper = ROOT / ".github" / "scripts" / "client-database-deployment.sh"
            state_file = root / "database.state"
            backup_file = root / "livegen-database-backup-dnya-123-1.dump"
            base = [
                BASH, bash_path(helper), "pre", bash_path(env_file), "livegen_dnya_prod",
                "dnya", "DBScripts/change.sql", "DBScripts/verify.sql",
                bash_path(state_file), bash_path(backup_file), bash_path(workspace), "7301", "2",
                "DBScripts/post.sql",
            ]
            env = dict(os.environ, PATH=f"{bash_path(bin_dir)}:/usr/bin:/bin",
                       RUNNER_TEMP=bash_path(root), TEST_LOG=bash_path(log),
                       BASH_ENV=bash_path(bash_env))

            result = subprocess.run(base, env=env, text=True, capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("completed database backup is required", result.stderr)

            validate = base.copy()
            validate[2] = "validate"
            result = subprocess.run(validate, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            for path_index in (6, 7, 13):
                invalid_path = validate.copy()
                invalid_path[path_index] = "DBScripts/missing.sql"
                with self.subTest(sql_argument=path_index):
                    result = subprocess.run(
                        invalid_path, env=env, text=True, capture_output=True
                    )
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn("does not exist under DBScripts", result.stderr)
            missing_verification = validate.copy()
            missing_verification[7] = ""
            result = subprocess.run(
                missing_verification, env=env, text=True, capture_output=True
            )
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("verification SQL file is required", result.stderr)
            self.assertFalse(backup_file.exists())

            connectivity = base.copy()
            connectivity[2] = "connectivity"
            result = subprocess.run(connectivity, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

            backup = base.copy()
            backup[2] = "backup"
            result = subprocess.run(backup, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue(state_file.exists())
            self.assertTrue(backup_file.exists())

            verify_backup = base.copy()
            verify_backup[2] = "verify-backup"
            result = subprocess.run(verify_backup, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

            result = subprocess.run(base, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue(state_file.exists())
            self.assertTrue(backup_file.exists())

            verify = base.copy()
            verify[2] = "verify"
            result = subprocess.run(verify, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

            post = base.copy()
            post[2] = "post"
            post.append("demo")
            result = subprocess.run(post, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue(Path(f"{state_file}.changed").exists())

            restore = base.copy()
            restore[2] = "restore-paused"
            commands_before_restore = log.read_text()
            result = subprocess.run(restore, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertNotIn("systemctl restart", log.read_text()[len(commands_before_restore):])

            verify_rollback = base.copy()
            verify_rollback[2] = "verify-rollback"
            result = subprocess.run(verify_rollback, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

            cleanup = base.copy()
            cleanup[2] = "cleanup"
            result = subprocess.run(cleanup, env=env, text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertFalse(state_file.exists())
            self.assertFalse(backup_file.exists())
            self.assertFalse(Path(f"{state_file}.changed").exists())

            commands = log.read_text()
            self.assertIn("pg_dump", commands)
            self.assertLess(
                commands.index("pg_dump"),
                commands.index("--file=" + bash_path(change_script)),
            )
            self.assertIn(
                "--dbname=host=127.0.0.1 port=5432 dbname=livegen_dnya_prod "
                "user=postgres password=test sslmode=prefer connect_timeout=15 "
                "application_name=LiveGen",
                commands,
            )
            self.assertIn("psql", commands)
            self.assertIn("--set=client_code=SAND", commands)
            self.assertNotIn("--set=client_id=", commands)
            self.assertIn("pg_restore", commands)
            self.assertIn("systemctl restart livegen-demo-7301.service", commands)
            self.assertIn("systemctl restart livegen-demo-7302.service", commands)
            self.assertNotIn("systemctl restart livegen-dnya-7301.service", commands)
            self.assertLess(commands.index("post.sql"), commands.index("systemctl restart"))
            self.assertIn("systemctl is-active --quiet livegen-demo-7301.service", commands)

    def test_predeployment_client_code_sql_is_client_specific(self):
        change = (
            ROOT / "DBScripts" / "predeployment_update_client_code.sql"
        ).read_text()
        verify = (
            ROOT / "DBScripts" / "verify_predeployment_update_client_code.sql"
        ).read_text()

        self.assertIn("BEGIN;", change)
        self.assertIn("COMMIT;", change)
        self.assertIn("set_config('livegen.client_code', :'client_code'", change)
        self.assertIn("set_config('livegen.db_name', :'db_name'", change)
        self.assertIn("current_database() <> target_db", change)
        self.assertIn("length(target_code) <> 4", change)
        self.assertIn("WHERE client_id = 1001", change)
        self.assertIn("SET client_code = target_code", change)
        self.assertIn("GET DIAGNOSTICS affected_rows = ROW_COUNT", change)

        self.assertIn("current_database() <> target_db", verify)
        self.assertIn("set_config('livegen.client_code', :'client_code'", verify)
        self.assertIn("length(target_code) <> 4", verify)
        self.assertIn("WHERE client_id = 1001", verify)
        self.assertIn("AND client_code = target_code", verify)

    def test_postdeployment_ai_settings_sql_is_environment_scoped(self):
        change = (
            ROOT / "DBScripts" / "postdeployment_update_livegen_ai_settings.sql"
        ).read_text()
        verify = (
            ROOT / "DBScripts" / "verify_postdeployment_livegen_ai_settings.sql"
        ).read_text()

        self.assertIn("BEGIN;", change)
        self.assertIn("COMMIT;", change)
        self.assertIn("set_config('livegen.client_code', :'client_code'", change)
        self.assertIn("current_database() <> target_db", change)
        self.assertIn("WHERE client_id = 1001", change)
        self.assertIn("set_config('livegen.db_name', :'db_name'", change)
        self.assertIn("'http://127.0.0.1:11434/v1/models'", change)
        self.assertIn("'qwen2.5-coder:7b'", change)
        self.assertIn("jsonb_set(", change)
        self.assertIn("Temperature", change)
        self.assertIn("MaxTokens", change)
        self.assertIn("!~ '^[0-9]+$'", change)
        self.assertIn("GET DIAGNOSTICS affected_rows = ROW_COUNT", change)
        self.assertIn("current_database() <> target_db", verify)
        self.assertIn("set_config('livegen.client_code', :'client_code'", verify)
        self.assertIn("WHERE client_id = 1001", verify)
        self.assertIn("set_config('livegen.db_name', :'db_name'", verify)
        self.assertIn("AND livegen_ai_settings->>'BaseUrl'", verify)
        self.assertIn("AND livegen_ai_settings->>'Model'", verify)
        self.assertIn("'qwen2.5-coder:7b'", verify)
        self.assertIn("client_code = expected_client_code", verify)
        self.assertIn("('dev', 'qa', 'uat', 'prod')", verify)


class FrontendActivationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.deploy = self.root / "deploy"
        self.release = self.deploy / "frontend" / "releases" / "123-1" / "browser"
        self.release.mkdir(parents=True)
        (self.release / "index.html").write_text("<app-root>new</app-root>")
        self.old = self.deploy / "frontend" / "old" / "browser"
        self.old.mkdir(parents=True)
        (self.old / "index.html").write_text("<app-root>old</app-root>")
        self.response = self.root / "response"
        self.response.write_text((self.release / "index.html").read_text())
        self.env = dict(os.environ, DEPLOY_PATH=str(self.deploy), RUNNER_TEMP=str(self.root),
                        GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="1",
                        CLIENT_ID="dnya", HOSTNAME="dnya.example.test",
                        SUDO_PASSWORD="unused", MOCK_RESPONSE_FILE=str(self.response))
        if os.name == "nt":
            self.env.update(
                DEPLOY_PATH=bash_path(self.deploy),
                RUNNER_TEMP=bash_path(self.root),
                MOCK_RESPONSE_FILE=bash_path(self.response),
            )

    def tearDown(self):
        self.temp.cleanup()

    def run_client(self, transient=False):
        script = without_sudo(step_script("deploy_livegen_client_reusable.yml", "Activate Frontend"))
        script = script.replace("/usr/bin/curl", "mock_curl")
        script = """sleep() { :; }
mock_curl() {
  if [ "${MOCK_TRANSIENT:-0}" = 1 ] && [ ! -f "$RUNNER_TEMP/client-retry" ]; then
    touch "$RUNNER_TEMP/client-retry"
    printf 'stale response'
  else cat "$MOCK_RESPONSE_FILE"; fi
}
""" + script
        return subprocess.run([BASH, "-e", "-o", "pipefail", "-c", script],
                              env=dict(self.env, MOCK_TRANSIENT="1" if transient else "0"),
                              text=True, capture_output=True)

    def run_smoke_test(self, filename, env):
        script = without_sudo(step_script(filename, "Deployment Smoke Test"))
        script = script.replace("/usr/bin/curl", "mock_curl")
        script = """sleep() { :; }
mock_curl() { printf 'unhealthy'; }
""" + script
        return subprocess.run(
            [BASH, "-e", "-o", "pipefail", "-c", script],
            env=env, text=True, capture_output=True,
        )

    def test_client_switches_verified_release_and_preserves_old_release(self):
        link = self.deploy / "wwwroot"
        link.symlink_to(self.old, target_is_directory=True)
        result = self.run_client()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(link.resolve(), self.release)
        self.assertTrue((self.old / "index.html").exists())

    def test_client_verification_failure_restores_old_link(self):
        link = self.deploy / "wwwroot"
        link.symlink_to(self.old, target_is_directory=True)
        self.response.write_text("wrong response")
        result = self.run_client()
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(link.resolve(), self.old)

    def test_client_retries_a_transient_stale_response(self):
        link = self.deploy / "wwwroot"
        link.symlink_to(self.old, target_is_directory=True)
        result = self.run_client(transient=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue((self.root / "client-retry").exists())
        self.assertEqual(link.resolve(), self.release)

    def test_client_refuses_to_delete_an_existing_directory(self):
        directory = self.deploy / "wwwroot"
        directory.mkdir()
        (directory / "important").write_text("keep")
        result = self.run_client()
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((directory / "important").read_text(), "keep")

    def test_client_failure_without_previous_link_removes_only_new_link(self):
        self.response.write_text("wrong response")
        result = self.run_client()
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.deploy / "wwwroot").is_symlink())

    def test_client_smoke_failure_removes_link_when_no_previous_release_exists(self):
        link = self.deploy / "wwwroot"
        link.write_text("new frontend link")
        state = self.root / "livegen-client-frontend-dnya-123-1.state"
        state.write_text("\n", newline="\n")
        result = self.run_smoke_test(
            "deploy_livegen_client_reusable.yml", self.env
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(link.exists())
        self.assertFalse(state.exists())

    def test_demo_smoke_failure_restores_a_migrated_legacy_frontend(self):
        link = self.deploy / "wwwroot"
        link.write_text("new frontend link")
        legacy_backup = self.deploy / "frontend" / "legacy-dev-123-1.ABC123" / "frontend"
        legacy_backup.mkdir(parents=True)
        (legacy_backup / "index.html").write_text("<app-root>old</app-root>")
        state = self.root / "livegen-client-frontend-dev-123-1.state"
        state.write_text(f"\n{bash_path(legacy_backup)}\n", newline="\n")
        result = self.run_smoke_test(
            "deploy_livegen_demo_reusable.yml",
            dict(self.env, CLIENT_ID="dev"),
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertTrue(link.is_dir(), result.stdout + result.stderr)
        self.assertFalse(link.is_symlink())
        self.assertEqual(
            (link / "index.html").read_text(), "<app-root>old</app-root>"
        )
        self.assertFalse(state.exists())

    def test_client_nginx_recovery_keeps_backup_until_reload_succeeds(self):
        config_dir = self.root / "livegen-clients"
        config_dir.mkdir()
        config = config_dir / "dnya.conf"
        state = self.root / "livegen-client-nginx-dnya-123-1.state"
        config.write_text("previous configuration")
        bin_dir = self.root / "bin"
        bin_dir.mkdir()
        (bin_dir / "nginx").write_text(
            "#!/usr/bin/env bash\n"
            "if [ \"${NGINX_RESULT:-0}\" = 1 ]; then exit 1; fi\n"
        )
        (bin_dir / "systemctl").write_text("#!/usr/bin/env bash\nexit 0\n")
        (bin_dir / "flock").write_text("#!/usr/bin/env bash\nexit 0\n")
        (bin_dir / "nginx").chmod(0o755)
        (bin_dir / "systemctl").chmod(0o755)
        (bin_dir / "flock").chmod(0o755)
        nginx_backup_script = ROOT / ".github" / "scripts" / "nginx-deployment-backup.sh"
        lock_file = self.root / "nginx.lock"
        env = dict(
            os.environ,
            PATH=f"{bash_path(bin_dir)}:/usr/bin:/bin",
            LIVEGEN_NGINX_LOCK_FILE=bash_path(lock_file),
        )
        created = subprocess.run(
            [BASH, bash_path(nginx_backup_script), "backup", bash_path(config), bash_path(state)],
            env=env, text=True, capture_output=True,
        )
        self.assertEqual(created.returncode, 0, created.stderr)
        candidate = config_dir / "candidate"
        candidate.write_text("new configuration")
        installed = subprocess.run(
            [BASH, bash_path(nginx_backup_script), "install", bash_path(config),
             bash_path(state), bash_path(candidate)],
            env=env, text=True, capture_output=True,
        )
        self.assertEqual(installed.returncode, 0, installed.stderr)
        backup = native_path(state.read_text().splitlines()[0])
        script = without_sudo(step_script(
            "deploy_livegen_client_reusable.yml", "Restore Client Nginx on Failure"
        ))
        script = script.replace(
            '"/etc/nginx/conf.d/livegen-clients/${CLIENT_ID}.conf"', bash_path(config)
        )
        failed = subprocess.run(
            [BASH, "-e", "-o", "pipefail", "-c", script],
            env=dict(
                self.env, NGINX_RESULT="1", GITHUB_WORKSPACE=bash_path(ROOT),
                RUNNER_TEMP=bash_path(self.root), CLIENT_ID="dnya",
                GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="1",
                LIVEGEN_NGINX_LOCK_FILE=bash_path(lock_file),
                PATH=f"{bash_path(bin_dir)}:/usr/bin:/bin",
            ),
            text=True, capture_output=True,
        )
        self.assertNotEqual(failed.returncode, 0)
        self.assertTrue(backup.exists())
        self.assertTrue(state.exists())
        recovered = subprocess.run(
            [BASH, "-e", "-o", "pipefail", "-c", script],
            env=dict(
                self.env, GITHUB_WORKSPACE=bash_path(ROOT),
                RUNNER_TEMP=bash_path(self.root), CLIENT_ID="dnya",
                GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="1",
                LIVEGEN_NGINX_LOCK_FILE=bash_path(lock_file),
                PATH=f"{bash_path(bin_dir)}:/usr/bin:/bin",
            ),
            text=True, capture_output=True,
        )
        self.assertEqual(recovered.returncode, 0, recovered.stderr)
        self.assertEqual(config.read_text(), "previous configuration")
        self.assertTrue(backup.exists())
        self.assertTrue(state.exists())

    def test_client_nginx_creates_isolated_per_client_configs(self):
        bin_dir = self.root / "bin"
        bin_dir.mkdir()
        (bin_dir / "nginx").write_text(
            "#!/usr/bin/env bash\n"
            "if [ \"$1\" = -T ]; then cat \"$TEST_INVENTORY\"; fi\n"
        )
        (bin_dir / "systemctl").write_text("#!/usr/bin/env bash\nexit 0\n")
        (bin_dir / "curl").write_text("#!/usr/bin/env bash\nprintf 'App Started'\n")
        (bin_dir / "flock").write_text("#!/usr/bin/env bash\nexit 0\n")
        (bin_dir / "nginx").chmod(0o755)
        (bin_dir / "systemctl").chmod(0o755)
        (bin_dir / "curl").chmod(0o755)
        (bin_dir / "flock").chmod(0o755)
        inventory = self.root / "nginx-inventory.conf"
        inventory.write_text("http {\n}\n")
        lock_file = self.root / "nginx.lock"
        nginx_backup_script = ROOT / ".github" / "scripts" / "nginx-deployment-backup.sh"
        helper_env = dict(
            os.environ,
            PATH=f"{bash_path(bin_dir)}:/usr/bin:/bin",
            LIVEGEN_NGINX_LOCK_FILE=bash_path(lock_file),
            LIVEGEN_NGINX_CURL_BIN=bash_path(bin_dir / "curl"),
        )
        script = without_sudo(step_script(
            "deploy_livegen_client_reusable.yml", "Validate and Reload Nginx"
        ))
        script = script.replace(
            'nginx_config="/etc/nginx/conf.d/livegen-clients/${CLIENT_ID}.conf"',
            'nginx_config="$TEST_CONFIG"',
        )
        script = script.replace("/usr/sbin/nginx", "mock_nginx")
        script = script.replace("/usr/bin/systemctl", "mock_systemctl")
        script = script.replace("/usr/bin/chmod", "mock_true")
        script = script.replace("/usr/bin/chown", "mock_true")
        script = script.replace('"/etc/systemd/system/$service"', '"$TEST_UNIT_DIR/$service"')
        script = """mock_nginx() {
  if [ "$1" = -T ]; then
    cat "$TEST_INVENTORY"
    if [ -f "$TEST_CONFIG" ]; then cat "$TEST_CONFIG"; fi
  fi
}
mock_systemctl() { return 0; }
mock_true() { return 0; }
""" + script
        for client, port in (("dnya", 7301), ("sand", 7311), ("sart", 7321),
                             ("sneh", 7331), ("vasu", 7341), ("shri", 7351),
                             ("test", 7361)):
            with self.subTest(client=client):
                config_dir = self.root / f"{client}-configs"
                config_dir.mkdir()
                config = config_dir / f"{client}.conf"
                if client == "test":
                    config.write_text(
                        (ROOT / "NginxConfigSettings" / "livegen-clients" / "test.conf").read_text()
                    )
                state = self.root / f"livegen-client-nginx-{client}-123-1.state"
                created = subprocess.run(
                    [BASH, bash_path(nginx_backup_script), "backup",
                     bash_path(config), bash_path(state)],
                    env=helper_env, text=True, capture_output=True,
                )
                self.assertEqual(created.returncode, 0, created.stderr)
                instance_count = 10 if client == "shri" else 3 if client in ("sand", "test") else 2
                env = dict(
                    self.env, CLIENT_ID=client, HOSTNAME=f"{client}.livegentechnologies.com",
                    DEPLOY_PATH=f"/var/www/livegen_{client}_prod", START_PORT=str(port),
                    INSTANCE_COUNT=str(instance_count), GITHUB_WORKSPACE=bash_path(ROOT), TEST_CONFIG=bash_path(config),
                    TEST_INVENTORY=bash_path(inventory),
                    TEST_UNIT_DIR=bash_path(self.root / "units"), RUNNER_TEMP=bash_path(self.root),
                    GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="1",
                    LIVEGEN_NGINX_LOCK_FILE=bash_path(lock_file),
                    LIVEGEN_NGINX_CURL_BIN=bash_path(bin_dir / "curl"),
                    PATH=f"{bash_path(bin_dir)}:/usr/bin:/bin",
                )
                result = subprocess.run(
                    [BASH, "-e", "-o", "pipefail", "-c", script],
                    env=env, text=True, capture_output=True,
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                upstream = config.read_text().split(f"upstream livegen_{client}_api {{", 1)[1].split("}", 1)[0]
                self.assertEqual(upstream.count("server 127.0.0.1:"), instance_count)
                for instance_port in range(port, port + instance_count):
                    self.assertIn(f"127.0.0.1:{instance_port}", upstream)
                self.assertIn(f"server_name {client}.livegentechnologies.com;", config.read_text())
                expected_state = "present" if client == "test" else "absent"
                self.assertEqual(state.read_text().splitlines()[0], expected_state)

                cleaned = subprocess.run(
                    [BASH, bash_path(nginx_backup_script), "cleanup",
                     bash_path(config), bash_path(state)],
                    env=helper_env, text=True, capture_output=True,
                )
                self.assertEqual(cleaned.returncode, 0, cleaned.stderr)
                update_state = self.root / f"livegen-client-nginx-{client}-124-1.state"
                backed_up = subprocess.run(
                    [BASH, bash_path(nginx_backup_script), "backup",
                     bash_path(config), bash_path(update_state)],
                    env=helper_env, text=True, capture_output=True,
                )
                self.assertEqual(backed_up.returncode, 0, backed_up.stderr)
                updated_port = port + 10
                updated = subprocess.run(
                    [BASH, "-e", "-o", "pipefail", "-c", script],
                    env=dict(env, GITHUB_RUN_ID="124", START_PORT=str(updated_port)),
                    text=True, capture_output=True,
                )
                self.assertEqual(updated.returncode, 0, updated.stdout + updated.stderr)
                updated_upstream = config.read_text().split(
                    f"upstream livegen_{client}_api {{", 1
                )[1].split("}", 1)[0]
                self.assertEqual(updated_upstream.count("server 127.0.0.1:"), instance_count)
                for instance_port in range(updated_port, updated_port + instance_count):
                    self.assertIn(f"127.0.0.1:{instance_port}", updated_upstream)

    def run_demo_nginx(
        self, config, client, hostname, deploy, port,
        inventory_text="http {\n}\n", instance_count=2,
    ):
        config.parent.mkdir(parents=True, exist_ok=True)
        bin_dir = self.root / "demo-nginx-bin"
        bin_dir.mkdir(exist_ok=True)
        (bin_dir / "nginx").write_text(
            "#!/usr/bin/env bash\n"
            "if [ \"$1\" = -T ]; then cat \"$TEST_INVENTORY\"; fi\n"
        )
        (bin_dir / "systemctl").write_text("#!/usr/bin/env bash\nexit 0\n")
        (bin_dir / "curl").write_text("#!/usr/bin/env bash\nprintf 'App Started'\n")
        (bin_dir / "flock").write_text("#!/usr/bin/env bash\nexit 0\n")
        (bin_dir / "nginx").chmod(0o755)
        (bin_dir / "systemctl").chmod(0o755)
        (bin_dir / "curl").chmod(0o755)
        (bin_dir / "flock").chmod(0o755)
        inventory = self.root / "demo-nginx-inventory.conf"
        inventory.write_text(inventory_text)
        state = self.root / f"livegen-client-nginx-{client}-123-1.state"
        lock_file = self.root / "demo-nginx.lock"
        backup_script = ROOT / ".github" / "scripts" / "nginx-deployment-backup.sh"
        created = subprocess.run(
            [BASH, bash_path(backup_script), "backup", bash_path(config), bash_path(state)],
            env=dict(
                os.environ, PATH=f"{bash_path(bin_dir)}:/usr/bin:/bin",
                LIVEGEN_NGINX_LOCK_FILE=bash_path(lock_file),
            ),
            text=True, capture_output=True,
        )
        if created.returncode != 0:
            return created
        script = without_sudo(step_script(
            "deploy_livegen_demo_reusable.yml", "Validate and Reload Nginx"
        ))
        script = script.replace(
            'nginx_config="/etc/nginx/conf.d/livegen-clients/${RUNTIME_ID}.conf"',
            'nginx_config="$TEST_CONFIG"',
        )
        script = script.replace("/usr/sbin/nginx", "mock_nginx")
        script = script.replace("/usr/bin/systemctl", "mock_systemctl")
        script = script.replace("/usr/bin/chmod", "mock_true")
        script = script.replace("/usr/bin/chown", "mock_true")
        script = script.replace('"/etc/systemd/system/$service"', '"$TEST_UNIT_DIR/$service"')
        script = """mock_nginx() {
  if [ "$1" = -T ]; then cat "$TEST_INVENTORY"; fi
}
mock_systemctl() { return 0; }
mock_true() { return 0; }
""" + script
        env = dict(
            self.env, CLIENT_ID=client,
            RUNTIME_ID="demo" if client == "prod" else client,
            HOSTNAME=hostname, DEPLOY_PATH=deploy,
            START_PORT=str(port), INSTANCE_COUNT=str(instance_count), GITHUB_WORKSPACE=bash_path(ROOT),
            TEST_CONFIG=bash_path(config), TEST_INVENTORY=bash_path(inventory),
            TEST_UNIT_DIR=bash_path(self.root / "units"), RUNNER_TEMP=bash_path(self.root),
            GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="1",
            LIVEGEN_NGINX_LOCK_FILE=bash_path(lock_file),
            LIVEGEN_NGINX_CURL_BIN=bash_path(bin_dir / "curl"),
            PATH=f"{bash_path(bin_dir)}:/usr/bin:/bin",
        )
        return subprocess.run([BASH, "-e", "-o", "pipefail", "-s"],
                              input=script, env=env, text=True, capture_output=True)

    def test_demo_nginx_creates_isolated_environment_configs(self):
        targets = (
            ("dev", "dev.livegentechnologies.com", "/var/www/livegen_demo_dev", 7261, "dev", 2),
            ("qa", "qa.livegentechnologies.com", "/var/www/livegen_demo_qa", 7271, "qa", 2),
            ("uat", "uat.livegentechnologies.com", "/var/www/livegen_demo_uat", 7281, "uat", 2),
            ("prod", "livegentechnologies.com", "/var/www/livegen_demo_prod", 7291, "demo", 10),
        )
        for client, hostname, deploy, port, upstream_name, instance_count in targets:
            with self.subTest(client=client):
                config_name = "demo" if client == "prod" else client
                config = self.root / f"{client}-configs" / f"{config_name}.conf"
                result = self.run_demo_nginx(
                    config, client, hostname, deploy, port, instance_count=instance_count
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                upstream = config.read_text().split(
                    f"upstream livegen_{upstream_name}_api {{", 1
                )[1].split("}", 1)[0]
                self.assertEqual(upstream.count("server 127.0.0.1:"), instance_count)
                for instance_port in range(port, port + instance_count):
                    self.assertIn(f"127.0.0.1:{instance_port}", upstream)
                self.assertIn(f"server_name {hostname};", config.read_text())

    def test_demo_nginx_ignores_hostname_substrings_outside_server_name(self):
        config = self.root / "demo-configs" / "demo.conf"
        prod_config = (ROOT / "NginxConfigSettings" / "livegen-clients" / "demo.conf").read_text()
        config.parent.mkdir(parents=True, exist_ok=True)
        config.write_text(prod_config)
        inventory = (
            "# configuration file /etc/nginx/conf.d/livegen-clients/demo.conf:\n"
            f"{prod_config}\n"
            "# Previous certificate note for livegentechnologies.com\n"
        )

        result = self.run_demo_nginx(
            config, "prod", "livegentechnologies.com", "/var/www/livegen_demo_prod", 7291,
            inventory_text=inventory, instance_count=10,
        )

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_demo_nginx_rejects_duplicate_exact_server_name(self):
        config = self.root / "demo-configs" / "demo.conf"
        prod_config = (ROOT / "NginxConfigSettings" / "livegen-clients" / "demo.conf").read_text()
        config.parent.mkdir(parents=True, exist_ok=True)
        config.write_text(prod_config)
        duplicate = (
            "\n# configuration file /etc/nginx/sites-enabled/legacy.conf:\n"
            "    server {\n"
            "        listen 443 ssl;\n"
            "        server_name livegentechnologies.com;\n"
            "    }\n"
        )

        result = self.run_demo_nginx(
            config, "prod", "livegentechnologies.com", "/var/www/livegen_demo_prod", 7291,
            inventory_text=prod_config + duplicate, instance_count=10,
        )

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("2 server_name directive(s) in its client file and 3 across nginx -T", result.stdout)

    def test_demo_nginx_rejects_duplicate_upstream_without_changing_config(self):
        config = self.root / "demo-configs" / "demo.conf"
        result = self.run_demo_nginx(
            config, "prod", "livegentechnologies.com", "/var/www/livegen_demo_prod", 7291,
            "upstream livegen_demo_api {\n}\n",
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(config.exists())

    def test_demo_production_frontend_link_targets_release_directory(self):
        script = step_script("deploy_livegen_demo_reusable.yml", "Activate Frontend")
        self.assertIn('link="$DEPLOY_PATH/frontend/current"', script)
        self.assertIn('link_target="$DEPLOY_PATH/frontend/releases/${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"', script)

    def run_demo_frontend(self):
        script = without_sudo(step_script("deploy_livegen_demo_reusable.yml", "Activate Frontend"))
        script = script.replace("/usr/bin/curl", "mock_curl")
        script = 'sleep() { :; }\nmock_curl() { cat "$MOCK_RESPONSE_FILE"; }\n' + script
        return subprocess.run(
            [BASH, "-e", "-o", "pipefail", "-s"], input=script,
            env=dict(self.env, CLIENT_ID="dev"), text=True, capture_output=True,
        )

    @unittest.skipIf(os.name == "nt", "Native symlink creation requires Windows privileges.")
    def test_demo_migrates_legacy_frontend(self):
        legacy = self.deploy / "wwwroot"
        legacy.mkdir()
        (legacy / "index.html").write_text("<app-root>old</app-root>")
        (legacy / "custom.txt").write_text("preserved")
        result = self.run_demo_frontend()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue(legacy.is_symlink())
        self.assertEqual((legacy / "index.html").read_text(), "<app-root>new</app-root>")
        self.assertEqual((legacy / "custom.txt").read_text(), "preserved")
        backups = list((self.deploy / "frontend").glob("legacy-dev-123-1.*/frontend"))
        self.assertEqual(len(backups), 1)
        self.assertEqual((backups[0] / "index.html").read_text(), "<app-root>old</app-root>")
        self.assertEqual((backups[0] / "custom.txt").read_text(), "preserved")

    @unittest.skipIf(os.name == "nt", "Native symlink creation requires Windows privileges.")
    def test_demo_restores_legacy_frontend_on_failure(self):
        legacy = self.deploy / "wwwroot"
        legacy.mkdir()
        (legacy / "index.html").write_text("<app-root>old</app-root>")
        (legacy / "custom.txt").write_text("preserved")
        self.response.write_text("wrong response")
        result = self.run_demo_frontend()
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(legacy.is_symlink())
        self.assertEqual((legacy / "index.html").read_text(), "<app-root>old</app-root>")
        self.assertEqual((legacy / "custom.txt").read_text(), "preserved")

    @unittest.skipIf(os.name == "nt", "Native symlink creation requires Windows privileges.")
    def test_demo_refuses_legacy_directory_containing_symlinks(self):
        legacy = self.deploy / "wwwroot"
        legacy.mkdir()
        (legacy / "index.html").write_text("<app-root>old</app-root>")
        (legacy / "external").symlink_to(self.old, target_is_directory=True)
        result = self.run_demo_frontend()
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(legacy.is_symlink())
        self.assertTrue((legacy / "external").is_symlink())
        self.assertEqual((legacy / "index.html").read_text(), "<app-root>old</app-root>")

    @unittest.skipIf(os.name == "nt", "Native symlink creation requires Windows privileges.")
    def test_demo_preserves_previous_release_files(self):
        link = self.deploy / "wwwroot"
        link.symlink_to(self.old, target_is_directory=True)
        (self.old / "custom.txt").write_text("preserved")
        result = self.run_demo_frontend()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(link.resolve(), self.release)
        self.assertEqual((link / "custom.txt").read_text(), "preserved")

    @unittest.skipIf(os.name == "nt", "Native symlink creation requires Windows privileges.")
    def test_demo_production_frontend_uses_current_release_link(self):
        script = without_sudo(step_script("deploy_livegen_demo_reusable.yml", "Activate Frontend"))
        script = script.replace("/usr/bin/curl", "mock_curl")
        script = 'mock_curl() { cat "$MOCK_RESPONSE_FILE"; }\n' + script
        result = subprocess.run(
            [BASH, "-e", "-o", "pipefail", "-s"],
            input=script, env=dict(self.env, CLIENT_ID="prod"), text=True, capture_output=True,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual((self.deploy / "frontend" / "current").resolve(), self.release.parent)


if __name__ == "__main__":
    unittest.main()
