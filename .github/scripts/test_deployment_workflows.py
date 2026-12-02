import os
from pathlib import Path
import shutil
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
        for name in ("dev", "qa", "uat"):
            with self.subTest(environment=name):
                caller = (WORKFLOWS / f"deploy_livegen_demo_{name}.yml").read_text()
                self.assertIn(f"      - {name.upper()}\n", caller)
                self.assertIn("  workflow_dispatch:\n", caller)
                self.assertIn(f"    uses: {reusable}\n", caller)
                self.assertIn(f"      target: {name.upper()}\n", caller)
                self.assertIn("    secrets: inherit\n", caller)

    def test_each_environment_runs_its_own_published_application(self):
        script = step_script("deploy_livegen_demo_reusable.yml", "Deploy and Start API")
        start = script.index('if [ "$TARGET" = DEV ]; then')
        end = script.index('\nfi', start) + len('\nfi')
        bash = shutil.which("bash")
        self.assertIsNotNone(bash, "Bash is required for deployment workflow tests.")
        with tempfile.TemporaryDirectory() as temp:
            for name, port in (("dev", 7251), ("qa", 7253), ("uat", 7255)):
                with self.subTest(environment=name):
                    deploy = f"/var/www/livegen_demo_{name}"
                    env = dict(os.environ, TARGET=name.upper(), ENV_SLUG=name, API_PORT=str(port),
                               RUNNER_TEMP=Path(temp).as_posix(), deploy_path=deploy,
                               env_file=f"/etc/livegen/{name}.env")
                    result = subprocess.run([bash, "-e", "-c", script[start:end]],
                                            env=env, text=True, capture_output=True, timeout=30)
                    self.assertEqual(result.returncode, 0, result.stderr)
                    unit = (Path(temp) / f"livegen-{name}-environment.conf").read_text()
                    self.assertIn(f"EnvironmentFile=/etc/livegen/{name}.env\n", unit)
                    self.assertIn(f"ExecStart=/usr/bin/dotnet {deploy}/LiveGenFormEngineServer.dll "
                                  f"--urls=http://127.0.0.1:{port}\n", unit)
                    self.assertIn("ExecStart=\n", unit)
                    if name != "dev":
                        self.assertIn(f"WorkingDirectory={deploy}\n", unit)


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

    def run_production(self, config, response="good", bad_candidate="0"):
        script = without_sudo(step_script("deploy_livegen_demo_prod.yml", "Update Production Nginx Upstream"))
        script = script.replace("nginx_config=/etc/nginx/nginx.conf", 'nginx_config="$TEST_CONFIG"')
        script = script.replace("/usr/sbin/nginx", "mock_nginx")
        script = script.replace("/usr/bin/systemctl", "mock_systemctl")
        script = script.replace("/usr/bin/curl", "mock_curl")
        script = script.replace("/usr/bin/chmod", "mock_true")
        script = script.replace("/usr/bin/chown", "mock_true")
        script = """mock_nginx() {
  if [ "$1" = -T ]; then cat "$nginx_config"
  elif [ "${MOCK_BAD_CANDIDATE:-0}" = 1 ] && [ "$#" -gt 1 ]; then return 1
  fi
}
mock_systemctl() { return 0; }
mock_curl() {
  for arg in "$@"; do case "$arg" in */api/status) printf 'App Started'; return;; esac; done
  if [ "$MOCK_RESPONSE" = good ]; then cat "$frontend_release/browser/index.html"
  elif [ "$MOCK_RESPONSE" = transient ]; then
    if [ -f "$RUNNER_TEMP/production-retry" ]; then cat "$frontend_release/browser/index.html"
    else touch "$RUNNER_TEMP/production-retry"; printf 'stale response'; fi
  else printf 'wrong response'; fi
}
mock_true() { return 0; }
sleep() { :; }
""" + script
        env = dict(self.env, TEST_CONFIG=str(config), MOCK_RESPONSE=response,
                   MOCK_BAD_CANDIDATE=bad_candidate,
                   FRONTEND_ROOT=str(self.deploy / "frontend" / "current" / "browser"))
        return subprocess.run(["bash", "-e", "-o", "pipefail", "-c", script],
                              env=env, text=True, capture_output=True)

    def production_config(self, root):
        config = (ROOT / "nginx.conf").read_text()
        return config.replace("/var/www/livegen_demo_prod", str(self.deploy)).replace(
            str(self.deploy / "frontend" / "current" / "browser"), str(root)
        )

    def test_production_migrates_root_and_uses_only_two_ports(self):
        config = self.root / "nginx.conf"
        old_root = self.deploy / "frontend" / "browser"
        config.write_text(self.production_config(old_root))
        result = self.run_production(config)
        self.assertEqual(result.returncode, 0, result.stderr)
        current = self.deploy / "frontend" / "current"
        self.assertEqual(current.resolve(), self.release.parent)
        text = config.read_text()
        upstream = text.split("upstream livegen_prd_api {", 1)[1].split("}", 1)[0]
        self.assertIn("127.0.0.1:7257", upstream)
        self.assertIn("127.0.0.1:7258", upstream)
        self.assertEqual(upstream.count("server 127.0.0.1:"), 2)
        self.assertIn(f"root {current / 'browser'};", text)
        repeated = self.run_production(config)
        self.assertEqual(repeated.returncode, 0, repeated.stderr)
        self.assertEqual(config.read_text(), text)

    def test_production_frontend_failure_restores_config_and_link(self):
        current = self.deploy / "frontend" / "current"
        current.symlink_to(self.old.parent, target_is_directory=True)
        config = self.root / "nginx.conf"
        initial = self.production_config(current / "browser")
        config.write_text(initial)
        result = self.run_production(config, response="bad")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(config.read_text(), initial)
        self.assertEqual(current.resolve(), self.old.parent)

    def test_production_retries_a_transient_stale_response(self):
        config = self.root / "nginx.conf"
        config.write_text(self.production_config(self.deploy / "frontend" / "browser"))
        result = self.run_production(config, response="transient")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue((self.root / "production-retry").exists())
        self.assertEqual((self.deploy / "frontend" / "current").resolve(), self.release.parent)

    def test_production_rejects_duplicate_upstream_without_changing_config(self):
        config = self.root / "nginx.conf"
        initial = self.production_config(self.deploy / "frontend" / "browser")
        initial += "\nupstream livegen_prd_api {\n}\n"
        config.write_text(initial)
        result = self.run_production(config)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(config.read_text(), initial)
        self.assertFalse((self.deploy / "frontend" / "current").exists())

    def test_existing_server_config_can_be_safely_migrated(self):
        source = os.environ.get("TEST_LIVE_NGINX_CONFIG")
        if not source:
            self.skipTest("Live Nginx configuration was not supplied.")
        config = self.root / "nginx.conf"
        initial = Path(source).read_text().replace(
            "/var/www/livegen_demo_prod", str(self.deploy)
        )
        config.write_text(initial)
        result = self.run_production(config)
        self.assertEqual(result.returncode, 0, result.stderr)
        upstream = config.read_text().split("upstream livegen_prd_api {", 1)[1].split("}", 1)[0]
        self.assertEqual(upstream.count("server 127.0.0.1:"), 2)
        self.assertIn("127.0.0.1:7257", upstream)
        self.assertIn("127.0.0.1:7258", upstream)


if __name__ == "__main__":
    unittest.main()
