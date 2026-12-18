import os
from pathlib import Path
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("nginx-deployment-backup.sh")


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


class NginxDeploymentBackupTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.bin = self.root / "bin"
        self.bin.mkdir()
        self.config_dir = self.root / "livegen-clients"
        self.config_dir.mkdir()
        self.config = self.config_dir / "dnya.conf"
        self.config.write_text("previous configuration\n")
        self.state = self.root / "nginx.state"
        self.lock = self.root / "nginx.lock"
        (self.bin / "nginx").write_text(
            "#!/usr/bin/env bash\n"
            "[ \"${FAIL_NGINX:-0}\" != 1 ]\n"
        )
        (self.bin / "systemctl").write_text(
            "#!/usr/bin/env bash\n"
            "printf '%s\\n' \"$*\" >> \"$COMMAND_LOG\"\n"
        )
        (self.bin / "curl").write_text("#!/usr/bin/env bash\nprintf 'App Started'\n")
        (self.bin / "flock").write_text("#!/usr/bin/env bash\nexit 0\n")
        (self.bin / "nginx").chmod(0o755)
        (self.bin / "systemctl").chmod(0o755)
        (self.bin / "curl").chmod(0o755)
        (self.bin / "flock").chmod(0o755)
        self.log = self.root / "commands"
        self.env = dict(
            os.environ,
            PATH=f"{bash_path(self.bin)}:/usr/bin:/bin",
            COMMAND_LOG=bash_path(self.log),
            LIVEGEN_NGINX_LOCK_FILE=bash_path(self.lock),
            LIVEGEN_NGINX_CURL_BIN=bash_path(self.bin / "curl"),
        )

    def tearDown(self):
        self.temp.cleanup()

    def run_script(self, action, config=None, state=None, candidate=None, env=None, extra_args=()):
        arguments = [
            "bash",
            bash_path(SCRIPT),
            action,
            bash_path(config or self.config),
            bash_path(state or self.state),
        ]
        if candidate is not None:
            arguments.append(bash_path(candidate))
        arguments.extend(str(argument) for argument in extra_args)
        return subprocess.run(
            arguments, env=env or self.env, text=True, capture_output=True,
        )

    def backup_path(self, state=None):
        state_file = state or self.state
        return native_path(state_file.read_text().splitlines()[0])

    def test_manual_edit_after_backup_is_preserved_and_rollback_refused(self):
        created = self.run_script("backup")
        self.assertEqual(created.returncode, 0, created.stderr)
        backup = self.backup_path()
        self.assertTrue(backup.is_file())
        self.assertEqual(self.run_script("verify").returncode, 0)

        self.config.write_text("manual edit\n")
        rejected = self.run_script("verify")
        self.assertNotEqual(rejected.returncode, 0)
        self.assertIn("changed unexpectedly", rejected.stderr)

        restore = self.run_script("restore")
        self.assertNotEqual(restore.returncode, 0)
        self.assertIn("refusing to overwrite", restore.stderr)
        self.assertEqual(self.config.read_text(), "manual edit\n")
        self.assertTrue(backup.is_file())
        self.assertTrue(self.state.is_file())
        self.assertFalse(self.log.exists())

    def test_install_restore_and_cleanup_are_verified(self):
        self.assertEqual(self.run_script("backup").returncode, 0)
        backup = self.backup_path()
        candidate = self.config_dir / "candidate"
        candidate.write_text("deployed configuration\n")

        installed = self.run_script("install", candidate=candidate)
        self.assertEqual(installed.returncode, 0, installed.stderr)
        self.assertFalse(candidate.exists())
        self.assertEqual(self.config.read_text(), "deployed configuration\n")
        self.assertEqual(self.run_script("verify").returncode, 0)

        restored = self.run_script("restore")
        self.assertEqual(restored.returncode, 0, restored.stderr)
        self.assertEqual(self.config.read_text(), "previous configuration\n")
        self.assertEqual(self.state.read_text().splitlines()[1], "restored")
        self.assertTrue(backup.is_file())
        self.assertEqual(self.log.read_text().splitlines(), ["reload nginx"])
        self.assertEqual(self.run_script("verify").returncode, 0)

        cleanup = self.run_script("cleanup")
        self.assertEqual(cleanup.returncode, 0, cleanup.stderr)
        self.assertFalse(backup.exists())
        self.assertFalse(self.state.exists())

    def test_activate_validates_reloads_and_checks_health(self):
        self.assertEqual(self.run_script("backup").returncode, 0)
        candidate = self.config_dir / "candidate"
        candidate.write_text("deployed configuration\n")

        activated = self.run_script(
            "activate", candidate=candidate, extra_args=("dnya.example.test",)
        )
        self.assertEqual(activated.returncode, 0, activated.stderr)
        self.assertEqual(self.config.read_text(), "deployed configuration\n")
        self.assertEqual(self.run_script("verify").returncode, 0)
        self.assertEqual(self.log.read_text().splitlines(), ["reload nginx"])

    def test_new_client_config_is_removed_on_rollback(self):
        config = self.config_dir / "new-client.conf"
        state = self.root / "new-client.state"
        self.assertEqual(self.run_script("backup", config, state).returncode, 0)
        self.assertEqual(state.read_text().splitlines()[0], "absent")
        candidate = self.config_dir / "new-client-candidate"
        candidate.write_text("new client configuration\n")

        installed = self.run_script("install", config, state, candidate)
        self.assertEqual(installed.returncode, 0, installed.stderr)
        self.assertTrue(config.exists())

        restored = self.run_script("restore", config, state)
        self.assertEqual(restored.returncode, 0, restored.stderr)
        self.assertFalse(config.exists())
        self.assertTrue(state.exists())

    def test_install_refuses_to_replace_edit_made_after_backup(self):
        self.assertEqual(self.run_script("backup").returncode, 0)
        self.config.write_text("manual edit\n")
        candidate = self.config_dir / "candidate"
        candidate.write_text("new deployment\n")

        result = self.run_script("install", candidate=candidate)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("refusing to overwrite", result.stderr)
        self.assertEqual(self.config.read_text(), "manual edit\n")
        self.assertTrue(candidate.exists())

    def test_rollback_refuses_to_overwrite_edit_after_install(self):
        self.assertEqual(self.run_script("backup").returncode, 0)
        candidate = self.config_dir / "candidate"
        candidate.write_text("deployed configuration\n")
        self.assertEqual(self.run_script("install", candidate=candidate).returncode, 0)
        self.config.write_text("manual edit after deployment\n")

        result = self.run_script("restore")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("changed after deployment", result.stderr)
        self.assertEqual(self.config.read_text(), "manual edit after deployment\n")
        self.assertTrue(self.backup_path().is_file())

    def test_restore_failure_retains_the_backup_for_manual_recovery(self):
        self.assertEqual(self.run_script("backup").returncode, 0)
        backup = self.backup_path()
        candidate = self.config_dir / "candidate"
        candidate.write_text("deployed configuration\n")
        self.assertEqual(self.run_script("install", candidate=candidate).returncode, 0)

        failed = self.run_script("restore", env=dict(self.env, FAIL_NGINX="1"))
        self.assertNotEqual(failed.returncode, 0)
        self.assertEqual(self.config.read_text(), "previous configuration\n")
        self.assertTrue(backup.is_file())
        self.assertTrue(self.state.is_file())
        self.assertFalse(self.log.exists())


if __name__ == "__main__":
    unittest.main()
