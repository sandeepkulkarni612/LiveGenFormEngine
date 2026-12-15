import os
from pathlib import Path
import subprocess
import tempfile
import textwrap
import unittest


ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github" / "workflows"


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

    def test_demo_workflow_matches_each_environment_to_its_branch(self):
        workflow = (WORKFLOWS / "deploy_livegen_demo_reusable.yml").read_text()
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
        self.assertIn('service="livegen-${CLIENT_ID}-${port}.service"', script)
        self.assertIn('legacy_service="livegen${port}.service"', script)
        self.assertIn('/etc/systemd/system/$service.d/livegen-environment.conf', script)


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
            with self.subTest(workflow=filename), tempfile.TemporaryDirectory() as temp:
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
                env = dict(os.environ, CLIENT_ID=client, START_PORT=str(port),
                           INSTANCE_COUNT="2", RUNNER_TEMP=temp, TEST_LOG=str(log),
                           SUDO_PASSWORD="unused", DEPLOY_PATH="/tmp/livegen-test",
                           ENV_FILE="/tmp/livegen-test.env", STORAGE_PATH="/tmp/livegen-storage")
                result = subprocess.run(
                    ["bash", "-e", "-o", "pipefail", "-s"], input=script,
                    env=env, text=True, capture_output=True,
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                commands = log.read_text()
                for current in (port, port + 1):
                    named = f"livegen-{client}-{current}.service"
                    self.assertIn(f"install /etc/systemd/system/{named}\n", commands)
                    self.assertIn(f"systemctl restart {named}\n", commands)
                    self.assertIn(f"systemctl disable --now livegen{current}.service\n", commands)
                    self.assertIn(f"remove /etc/systemd/system/{named}.d/livegen-environment.conf\n", commands)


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
        return subprocess.run(["bash", "-e", "-o", "pipefail", "-c", script],
                              env=dict(self.env, MOCK_TRANSIENT="1" if transient else "0"),
                              text=True, capture_output=True)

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

    def test_client_nginx_recovery_keeps_backup_until_reload_succeeds(self):
        config = self.root / "nginx.conf"
        backup = self.root / "nginx.conf.livegen-backup.ABC123"
        state = self.root / "livegen-client-nginx-dnya-123-1.state"
        config.write_text("new configuration")
        backup.write_text("previous configuration")
        state.write_text(str(backup))
        script = without_sudo(step_script(
            "deploy_livegen_client_reusable.yml", "Restore Client Nginx on Failure"
        ))
        script = script.replace("/etc/nginx/nginx.conf", str(config))
        script = script.replace(
            "^/etc/nginx/nginx[.]conf[.]livegen-backup[.][a-zA-Z0-9]{6}$",
            r"^.+[.]livegen-backup[.][a-zA-Z0-9]{6}$",
        )
        script = script.replace("/usr/sbin/nginx", "mock_nginx")
        script = script.replace("/usr/bin/systemctl", "mock_systemctl")
        script = 'mock_nginx() { return "${NGINX_RESULT:-0}"; }\nmock_systemctl() { return 0; }\n' + script
        failed = subprocess.run(
            ["bash", "-e", "-o", "pipefail", "-c", script],
            env=dict(self.env, NGINX_RESULT="1"), text=True, capture_output=True,
        )
        self.assertNotEqual(failed.returncode, 0)
        self.assertTrue(backup.exists())
        self.assertTrue(state.exists())
        recovered = subprocess.run(
            ["bash", "-e", "-o", "pipefail", "-c", script],
            env=self.env, text=True, capture_output=True,
        )
        self.assertEqual(recovered.returncode, 0, recovered.stderr)
        self.assertEqual(config.read_text(), "previous configuration")
        self.assertFalse(backup.exists())
        self.assertFalse(state.exists())

    def test_existing_client_nginx_can_be_safely_updated(self):
        source = os.environ.get("TEST_LIVE_NGINX_CONFIG")
        initial = Path(source).read_text() if source else (ROOT / "nginx.conf").read_text()
        inventory = os.environ.get("TEST_LIVE_NGINX_INVENTORY")
        script = without_sudo(step_script(
            "deploy_livegen_client_reusable.yml", "Validate and Reload Nginx"
        ))
        script = script.replace("nginx_config=/etc/nginx/nginx.conf", 'nginx_config="$TEST_CONFIG"')
        script = script.replace("/usr/sbin/nginx", "mock_nginx")
        script = script.replace("/usr/bin/systemctl", "mock_systemctl")
        script = script.replace("/usr/bin/curl", "mock_curl")
        script = script.replace("/usr/bin/chmod", "mock_true")
        script = script.replace("/usr/bin/chown", "mock_true")
        script = script.replace('"/etc/systemd/system/$service"', '"$TEST_UNIT_DIR/$service"')
        script = """mock_nginx() {
  if [ "$1" = -T ]; then cat "$TEST_INVENTORY"; fi
}
mock_systemctl() { return 0; }
mock_curl() { printf 'App Started'; }
mock_true() { return 0; }
""" + script
        for client, port in (("dnya", 7301), ("sand", 7311), ("sart", 7321),
                             ("sneh", 7331), ("vasu", 7341), ("shri", 7351)):
            with self.subTest(client=client):
                config = self.root / f"{client}-nginx.conf"
                config.write_text(initial)
                env = dict(
                    self.env, CLIENT_ID=client, HOSTNAME=f"{client}.livegentechnologies.com",
                    DEPLOY_PATH=f"/var/www/livegen_{client}_prod", START_PORT=str(port),
                    INSTANCE_COUNT="2", GITHUB_WORKSPACE=str(ROOT), TEST_CONFIG=str(config),
                    TEST_INVENTORY=inventory or str(config), TEST_UNIT_DIR=str(self.root / "units"),
                )
                result = subprocess.run(
                    ["bash", "-e", "-o", "pipefail", "-c", script],
                    env=env, text=True, capture_output=True,
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                state = self.root / f"livegen-client-nginx-{client}-123-1.state"
                backup = Path(state.read_text().strip())
                self.assertEqual(backup.read_text(), initial)
                upstream = config.read_text().split(f"upstream livegen_{client}_api {{", 1)[1].split("}", 1)[0]
                self.assertEqual(upstream.count("server 127.0.0.1:"), 2)
                self.assertIn(f"127.0.0.1:{port}", upstream)
                self.assertIn(f"127.0.0.1:{port + 1}", upstream)

    def run_demo_nginx(self, config, client, hostname, deploy, port):
        script = without_sudo(step_script(
            "deploy_livegen_demo_reusable.yml", "Validate and Reload Nginx"
        ))
        script = script.replace("nginx_config=/etc/nginx/nginx.conf", 'nginx_config="$TEST_CONFIG"')
        script = script.replace("/usr/sbin/nginx", "mock_nginx")
        script = script.replace("/usr/bin/systemctl", "mock_systemctl")
        script = script.replace("/usr/bin/curl", "mock_curl")
        script = script.replace("/usr/bin/chmod", "mock_true")
        script = script.replace("/usr/bin/chown", "mock_true")
        script = script.replace('"/etc/systemd/system/$service"', '"$TEST_UNIT_DIR/$service"')
        script = """mock_nginx() {
  if [ "$1" = -T ]; then cat "$TEST_CONFIG"; fi
}
mock_systemctl() { return 0; }
mock_curl() { printf 'App Started'; }
mock_true() { return 0; }
""" + script
        env = dict(
            self.env, CLIENT_ID=client, HOSTNAME=hostname, DEPLOY_PATH=deploy,
            START_PORT=str(port), INSTANCE_COUNT="2", GITHUB_WORKSPACE=str(ROOT),
            TEST_CONFIG=str(config), TEST_UNIT_DIR=str(self.root / "units"),
        )
        return subprocess.run(["bash", "-e", "-o", "pipefail", "-s"],
                              input=script, env=env, text=True, capture_output=True)

    def test_demo_nginx_updates_existing_environment_upstreams(self):
        initial = (ROOT / "nginx.conf").read_text()
        targets = (
            ("dev", "dev.livegentechnologies.com", "/var/www/livegen_demo_dev", 7261, "dev"),
            ("qa", "qa.livegentechnologies.com", "/var/www/livegen_demo_qa", 7271, "qa"),
            ("uat", "uat.livegentechnologies.com", "/var/www/livegen_demo_uat", 7281, "uat"),
            ("prod", "livegentechnologies.com", "/var/www/livegen_demo_prod", 7291, "prd"),
        )
        for client, hostname, deploy, port, upstream_name in targets:
            with self.subTest(client=client):
                config = self.root / f"{client}-nginx.conf"
                config.write_text(initial)
                result = self.run_demo_nginx(config, client, hostname, deploy, port)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                upstream = config.read_text().split(
                    f"upstream livegen_{upstream_name}_api {{", 1
                )[1].split("}", 1)[0]
                self.assertEqual(upstream.count("server 127.0.0.1:"), 2)
                self.assertIn(f"127.0.0.1:{port}", upstream)
                self.assertIn(f"127.0.0.1:{port + 1}", upstream)

    def test_demo_nginx_rejects_duplicate_upstream_without_changing_config(self):
        config = self.root / "nginx.conf"
        initial = (ROOT / "nginx.conf").read_text()
        initial += "\nupstream livegen_prd_api {\n}\n"
        config.write_text(initial)
        result = self.run_demo_nginx(
            config, "prod", "livegentechnologies.com", "/var/www/livegen_demo_prod", 7291
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(config.read_text(), initial)

    def test_demo_production_frontend_link_targets_release_directory(self):
        script = step_script("deploy_livegen_demo_reusable.yml", "Activate Frontend")
        self.assertIn('link="$DEPLOY_PATH/frontend/current"', script)
        self.assertIn('link_target="$DEPLOY_PATH/frontend/releases/${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"', script)

    def run_demo_frontend(self):
        script = without_sudo(step_script("deploy_livegen_demo_reusable.yml", "Activate Frontend"))
        script = script.replace("/usr/bin/curl", "mock_curl")
        script = 'sleep() { :; }\nmock_curl() { cat "$MOCK_RESPONSE_FILE"; }\n' + script
        return subprocess.run(
            ["bash", "-e", "-o", "pipefail", "-s"], input=script,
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
            ["bash", "-e", "-o", "pipefail", "-s"],
            input=script, env=dict(self.env, CLIENT_ID="prod"), text=True, capture_output=True,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual((self.deploy / "frontend" / "current").resolve(), self.release.parent)


if __name__ == "__main__":
    unittest.main()
