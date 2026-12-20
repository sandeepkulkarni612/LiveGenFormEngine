import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = ROOT / ".github" / "scripts"
DEMO_CONFIG = ROOT / "NginxConfigSettings" / "livegen-clients" / "demo.conf"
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


def bash_path(path):
    value = str(path)
    if os.name == "nt":
        drive, tail = os.path.splitdrive(value)
        if drive:
            return f"/{drive[0].lower()}{tail.replace(os.sep, '/')}"
    return value.replace("\\", "/")


class DemoNginxFilenameMigrationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.config_dir = self.root / "livegen-clients"
        self.config_dir.mkdir()
        self.bin_dir = self.root / "bin"
        self.bin_dir.mkdir()
        (self.bin_dir / "flock").write_text("#!/usr/bin/env bash\nexit 0\n")
        (self.bin_dir / "nginx").write_text(
            "#!/usr/bin/env bash\n"
            "printf '%s\\n' \"$*\" >> \"$NGINX_LOG\"\n"
            "[ \"${NGINX_FAIL:-0}\" != 1 ]\n"
        )
        (self.bin_dir / "flock").chmod(0o755)
        (self.bin_dir / "nginx").chmod(0o755)
        self.nginx_log = self.root / "nginx.log"
        self.env = dict(
            os.environ,
            PATH=f"{bash_path(self.bin_dir)}:/usr/bin:/bin",
            LIVEGEN_NGINX_LOCK_FILE=bash_path(self.root / "nginx.lock"),
            NGINX_LOG=bash_path(self.nginx_log),
        )

    def tearDown(self):
        self.temp.cleanup()

    def run_migration(self, env=None):
        return subprocess.run(
            [
                BASH,
                bash_path(SCRIPTS / "migrate-demo-nginx-config.sh"),
                bash_path(self.config_dir),
                "livegentechnologies.com",
                "/var/www/livegen_demo_prod/frontend/current/browser",
                "livegen_prd_api",
            ],
            env=env or self.env,
            text=True,
            capture_output=True,
        )

    def test_renames_only_matching_demo_configuration(self):
        legacy = self.config_dir / "prod.conf"
        expected = DEMO_CONFIG.read_text()
        legacy.write_text(expected)

        result = self.run_migration()

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertFalse(legacy.exists())
        self.assertEqual((self.config_dir / "demo.conf").read_text(), expected)
        self.assertEqual(self.nginx_log.read_text().splitlines(), ["-t"])

    def test_restores_legacy_filename_if_nginx_validation_fails(self):
        legacy = self.config_dir / "prod.conf"
        expected = DEMO_CONFIG.read_text()
        legacy.write_text(expected)

        result = self.run_migration(dict(self.env, NGINX_FAIL="1"))

        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(legacy.read_text(), expected)
        self.assertFalse((self.config_dir / "demo.conf").exists())

    def test_refuses_unrelated_or_ambiguous_configs(self):
        legacy = self.config_dir / "prod.conf"
        expected = DEMO_CONFIG.read_text()
        legacy.write_text(expected.replace("livegen_prd_api", "livegen_other_api"))

        unrelated = self.run_migration()

        self.assertNotEqual(unrelated.returncode, 0)
        self.assertTrue(legacy.exists())
        self.assertFalse((self.config_dir / "demo.conf").exists())

        (self.config_dir / "demo.conf").write_text(expected)
        ambiguous = self.run_migration()
        self.assertNotEqual(ambiguous.returncode, 0)
        self.assertTrue(legacy.exists())
        self.assertEqual((self.config_dir / "demo.conf").read_text(), expected)

    def test_is_idempotent_after_the_server_file_is_already_renamed(self):
        expected = DEMO_CONFIG.read_text()
        (self.config_dir / "demo.conf").write_text(expected)

        result = self.run_migration()

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertFalse((self.config_dir / "prod.conf").exists())
        self.assertFalse(self.nginx_log.exists())


class DemoProductionServiceEnvironmentTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.unit_dir = self.root / "systemd"
        self.unit_dir.mkdir()
        self.bin_dir = self.root / "bin"
        self.bin_dir.mkdir()
        self.systemctl_log = self.root / "systemctl.log"
        (self.bin_dir / "systemctl").write_text(
            "#!/usr/bin/env bash\n"
            "printf '%s\\n' \"$*\" >> \"$SYSTEMCTL_LOG\"\n"
            "exit 0\n"
        )
        (self.bin_dir / "curl").write_text(
            "#!/usr/bin/env bash\nprintf '{\"status\":\"Healthy\"}'\n"
        )
        (self.bin_dir / "sleep").write_text("#!/usr/bin/env bash\nexit 0\n")
        for name in ("systemctl", "curl", "sleep"):
            (self.bin_dir / name).chmod(0o755)
        self.env_file = self.root / "demo.env"
        self.env_file.write_text("ConnectionStrings__DefaultConnection=test\n")
        self.deploy_path = "/var/www/livegen_demo_prod"
        self.env = dict(
            os.environ,
            PATH=f"{bash_path(self.bin_dir)}:/usr/bin:/bin",
            SYSTEMCTL_LOG=bash_path(self.systemctl_log),
            LIVEGEN_CURL_BIN=bash_path(self.bin_dir / "curl"),
        )

    def tearDown(self):
        self.temp.cleanup()

    def write_unit(self, port, environment_file):
        unit = self.unit_dir / f"livegen-prod-{port}.service"
        unit.write_text(
            "[Service]\n"
            f"WorkingDirectory={self.deploy_path}\n"
            f"ExecStart=/usr/bin/dotnet {self.deploy_path}/LiveGenFormEngineServer.dll "
            f"--urls=http://127.0.0.1:{port}\n"
            f"EnvironmentFile={environment_file}\n"
        )
        return unit

    def run_prepare(self):
        return subprocess.run(
            [
                BASH,
                bash_path(SCRIPTS / "prepare-demo-production-services.sh"),
                bash_path(self.unit_dir),
                self.deploy_path,
                bash_path(self.env_file),
                "7291",
                "2",
            ],
            env=self.env,
            text=True,
            capture_output=True,
        )

    def test_updates_renamed_env_reference_and_recovers_services(self):
        units = [
            self.write_unit(port, "/etc/livegen/prod.env")
            for port in (7291, 7292)
        ]

        result = self.run_prepare()

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        for unit in units:
            self.assertIn(f"EnvironmentFile={bash_path(self.env_file)}", unit.read_text())
        log = self.systemctl_log.read_text()
        self.assertIn("restart livegen-prod-7291.service", log)
        self.assertIn("restart livegen-prod-7292.service", log)

    def test_validates_all_units_before_changing_any(self):
        first = self.write_unit(7291, "/etc/livegen/prod.env")
        second = self.write_unit(7292, "/etc/livegen/other.env")
        original_first = first.read_text()

        result = self.run_prepare()

        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(first.read_text(), original_first)
        self.assertFalse(self.systemctl_log.exists())


if __name__ == "__main__":
    unittest.main()
