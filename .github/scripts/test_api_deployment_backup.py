import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("api-deployment-backup.sh")
SERVICES = ("livegen7301.service", "livegen-dnya-7301.service", "livegen7303.service")


class ApiDeploymentBackupTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.publish = self.root / "publish"
        self.deploy = self.root / "deploy"
        self.units = self.root / "units"
        self.bin = self.root / "bin"
        self.backup = self.root / "livegen-api-backup-dnya-123-1"
        for path in (self.publish, self.deploy, self.units, self.bin):
            path.mkdir()
        (self.publish / "app.dll").write_text("new binary")
        (self.publish / "added.json").write_text("new file")
        (self.publish / "wwwroot").mkdir()
        (self.publish / "wwwroot" / "index.html").write_text("frontend")
        (self.deploy / "app.dll").write_text("old binary")
        (self.deploy / "App_Data").mkdir()
        (self.deploy / "App_Data" / "document").write_text("user data")
        (self.units / SERVICES[0]).write_text("old unit")
        (self.units / SERVICES[2]).write_text("old extra unit")
        self.state = self.root / "state.json"
        self.write_state({
            SERVICES[0]: {"active": True, "enabled": True, "loaded": True},
            SERVICES[1]: {"active": False, "enabled": False, "loaded": False},
            SERVICES[2]: {"active": True, "enabled": True, "loaded": True},
        })
        mock = self.bin / "systemctl"
        mock.write_text(
            """#!/usr/bin/env python3
import json, os, sys
path = os.environ["FAKE_SYSTEMCTL_STATE"]
with open(path) as f:
    state = json.load(f)
args = sys.argv[1:]
command = args[0]
if command == "daemon-reload":
    sys.exit(0)
service = args[-1]
entry = state[service]
if command == "show":
    print("loaded" if entry["loaded"] else "not-found")
    sys.exit(0)
if command == "is-active":
    sys.exit(0 if entry["active"] else 3)
if command == "is-enabled":
    if not os.path.exists(os.path.join(os.environ["FAKE_UNIT_ROOT"], service)):
        sys.exit(1)
    sys.exit(0 if entry["enabled"] else 1)
if command in ("stop", "restart"):
    entry["active"] = command == "restart"
if command in ("enable", "disable"):
    entry["enabled"] = command == "enable"
with open(path, "w") as f:
    json.dump(state, f)
"""
        )
        mock.chmod(0o755)
        curl = self.bin / "curl"
        curl.write_text("#!/bin/sh\nprintf '%s\\n' '{\"Status\":\"Healthy\"}'\n")
        curl.chmod(0o755)
        self.env = dict(os.environ, PATH=f"{self.bin}{os.pathsep}{os.environ['PATH']}",
                        FAKE_SYSTEMCTL_STATE=str(self.state), FAKE_UNIT_ROOT=str(self.units))

    def tearDown(self):
        self.temp.cleanup()

    def write_state(self, state):
        self.state.write_text(json.dumps(state))

    def run_script(self, action):
        return subprocess.run(
            ["bash", str(SCRIPT), action, str(self.publish), str(self.deploy),
             str(self.backup), str(self.units), *SERVICES],
            env=self.env, text=True, capture_output=True,
        )

    def test_restores_files_units_and_service_states_without_touching_data(self):
        backup = self.run_script("backup")
        self.assertEqual(backup.returncode, 0, backup.stderr)
        deployed = self.run_script("deploy")
        self.assertEqual(deployed.returncode, 0, deployed.stderr)
        self.assertEqual((self.deploy / "app.dll").read_text(), "new binary")
        self.assertEqual((self.deploy / "added.json").read_text(), "new file")
        (self.units / SERVICES[0]).write_text("new unit")
        (self.units / SERVICES[1]).write_text("new legacy unit")
        self.write_state({
            SERVICES[0]: {"active": False, "enabled": False, "loaded": True},
            SERVICES[1]: {"active": True, "enabled": True, "loaded": True},
            SERVICES[2]: {"active": False, "enabled": False, "loaded": True},
        })

        restored = self.run_script("restore")
        self.assertEqual(restored.returncode, 0, restored.stderr)
        self.assertEqual((self.deploy / "app.dll").read_text(), "old binary")
        self.assertFalse((self.deploy / "added.json").exists())
        self.assertEqual((self.deploy / "App_Data" / "document").read_text(), "user data")
        self.assertEqual((self.units / SERVICES[0]).read_text(), "old unit")
        self.assertFalse((self.units / SERVICES[1]).exists())
        state = json.loads(self.state.read_text())
        self.assertTrue(state[SERVICES[0]]["active"])
        self.assertTrue(state[SERVICES[0]]["enabled"])
        self.assertFalse(state[SERVICES[1]]["active"])
        self.assertFalse(state[SERVICES[1]]["enabled"])
        self.assertTrue(state[SERVICES[2]]["active"])
        self.assertTrue(state[SERVICES[2]]["enabled"])
        cleanup = self.run_script("cleanup")
        self.assertEqual(cleanup.returncode, 0, cleanup.stderr)
        self.assertFalse(self.backup.exists())

    def test_does_not_overwrite_a_file_changed_after_deployment(self):
        self.assertEqual(self.run_script("backup").returncode, 0)
        (self.deploy / "app.dll").write_text("unexpected change")
        restored = self.run_script("restore")
        self.assertNotEqual(restored.returncode, 0)
        self.assertIn("changed after backup", restored.stdout)
        self.assertEqual((self.deploy / "app.dll").read_text(), "unexpected change")
        self.assertTrue((self.backup / "ready").exists())

    def test_interrupted_file_copy_leaves_rollback_possible(self):
        self.assertEqual(self.run_script("backup").returncode, 0)
        mock_cp = self.bin / "cp"
        mock_cp.write_text(
            "#!/bin/sh\n"
            "for last; do :; done\n"
            "printf partial > \"$last\"\n"
            "exit 1\n"
        )
        mock_cp.chmod(0o755)
        deployed = self.run_script("deploy")
        self.assertNotEqual(deployed.returncode, 0)
        self.assertEqual((self.deploy / "app.dll").read_text(), "old binary")
        self.assertEqual(list(self.deploy.glob(".livegen-api.*")), [])
        mock_cp.unlink()
        restored = self.run_script("restore")
        self.assertEqual(restored.returncode, 0, restored.stderr)
        self.assertEqual((self.deploy / "app.dll").read_text(), "old binary")

    def test_deploy_requires_a_completed_backup(self):
        deployed = self.run_script("deploy")
        self.assertNotEqual(deployed.returncode, 0)
        self.assertEqual((self.deploy / "app.dll").read_text(), "old binary")

    def test_rejects_a_published_path_that_escapes_via_symlink(self):
        (self.publish / "nested").mkdir()
        (self.publish / "nested" / "file").write_text("new")
        outside = self.root / "outside"
        outside.mkdir()
        (self.deploy / "nested").symlink_to(outside, target_is_directory=True)
        backup = self.run_script("backup")
        self.assertNotEqual(backup.returncode, 0)
        self.assertIn("escapes", backup.stdout)
        self.assertFalse((outside / "file").exists())


if __name__ == "__main__":
    unittest.main()
