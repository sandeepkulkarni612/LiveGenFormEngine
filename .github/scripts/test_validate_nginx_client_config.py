import os
from pathlib import Path
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("validate-nginx-client-config.sh")


def bash_path(path):
    value = str(path)
    if os.name == "nt":
        drive, tail = os.path.splitdrive(value)
        if drive:
            return f"/{drive[0].lower()}{tail.replace(os.sep, '/')}"
    return value.replace("\\", "/")


class ValidateNginxClientConfigTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.config = self.root / "nginx.conf"
        self.client_dir = self.root / "livegen-clients"
        self.client_dir.mkdir()
        self.bin = self.root / "bin"
        self.bin.mkdir()
        self.log = self.root / "nginx.log"
        nginx = self.bin / "nginx"
        nginx.write_text(
            "#!/usr/bin/env bash\n"
            "printf '%s\\n' \"$*\" >> \"$NGINX_LOG\"\n"
            "[ \"${FAIL_NGINX:-0}\" != 1 ]\n"
        )
        nginx.chmod(0o755)
        self.env = dict(
            os.environ,
            PATH=f"{bash_path(self.bin)}:/usr/bin:/bin",
            NGINX_LOG=bash_path(self.log),
        )

    def tearDown(self):
        self.temp.cleanup()

    def run_script(self, env=None):
        return subprocess.run(
            ["bash", bash_path(SCRIPT), bash_path(self.config), bash_path(self.client_dir)],
            env=env or self.env, text=True, capture_output=True,
        )

    def test_requires_exact_main_config_include_before_validation(self):
        self.config.write_text(
            "http {\n"
            f"    include {bash_path(self.client_dir)}/*.conf;\n"
            "}\n"
        )
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.log.read_text().splitlines(), ["-t"])

        self.config.write_text("http {\n}\n")
        self.log.unlink()
        rejected = self.run_script()
        self.assertNotEqual(rejected.returncode, 0)
        self.assertIn("one-time client-config migration", rejected.stderr)
        self.assertFalse(self.log.exists())

    def test_rejects_duplicate_include_or_invalid_nginx_configuration(self):
        directive = f"include {bash_path(self.client_dir)}/*.conf;\n"
        self.config.write_text(f"http {{\n{directive}{directive}}}\n")
        duplicate = self.run_script()
        self.assertNotEqual(duplicate.returncode, 0)
        self.assertIn("one-time client-config migration", duplicate.stderr)

        self.config.write_text(f"http {{\n{directive}}}\n")
        invalid = self.run_script(dict(self.env, FAIL_NGINX="1"))
        self.assertNotEqual(invalid.returncode, 0)


if __name__ == "__main__":
    unittest.main()
