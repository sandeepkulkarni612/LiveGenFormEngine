import os
from pathlib import Path
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("api-deployment-backup.sh")
SERVICES = ("livegen7301.service", "livegen-dnya-7301.service", "livegen7303.service")


def bash_path(path):
    value = str(path)
    if os.name == "nt":
        drive, tail = os.path.splitdrive(value)
        if drive:
            return f"/{drive[0].lower()}{tail.replace(os.sep, '/')}"
    return value.replace("\\", "/")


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
        bash_env = self.root / "bash-env.sh"
        bash_env.write_text(
            f"PATH={bash_path(self.bin)}:$PATH\n"
            "curl() { printf '{\"Status\":\"Healthy\"}'; }\n"
        )
        mkdir = self.bin / "mkdir"
        mkdir.write_text(
            "#!/usr/bin/env bash\n"
            "if [ \"$1\" = -m ]; then shift 2; fi\n"
            "exec /usr/bin/mkdir -p \"$@\"\n"
        )
        mkdir.chmod(0o755)
        mock = self.bin / "systemctl"
        mock.write_text(
            """#!/usr/bin/env bash
state_file=$FAKE_SYSTEMCTL_STATE
command=$1
if [ "$command" = daemon-reload ]; then exit 0; fi
if [ "$command" = list-unit-files ]; then
  printf '%s\\n' livegen-dnya-7301.service livegen-dnya-7302.service
  exit 0
fi
service=${@: -1}
get_field() {
  awk -v service="$service" -v column="$1" '$1 == service { print $column; exit }' "$state_file"
}
set_field() {
  column=$1
  value=$2
  awk -v service="$service" -v column="$column" -v value="$value" '
    BEGIN { OFS = " " }
    $1 == service { $column = value }
    { print }
  ' "$state_file" > "$state_file.tmp"
  mv -f "$state_file.tmp" "$state_file"
}
case "$command" in
  show)
    if [ "$(get_field 4)" = true ]; then echo loaded; else echo not-found; fi
    ;;
  is-active)
    [ "$(get_field 2)" = true ]
    ;;
  is-enabled)
    [ -f "$FAKE_UNIT_ROOT/$service" ] && [ "$(get_field 3)" = true ]
    ;;
  stop) set_field 2 false ;;
  restart) set_field 2 true ;;
  enable) set_field 3 true ;;
  disable) set_field 3 false ;;
esac
"""
        )
        mock.chmod(0o755)
        curl = self.bin / "curl"
        curl.write_text("#!/bin/sh\nprintf '%s\\n' '{\"Status\":\"Healthy\"}'\n")
        curl.chmod(0o755)
        self.env = dict(
            os.environ,
            PATH=f"{bash_path(self.bin)}:/usr/bin:/bin",
            FAKE_SYSTEMCTL_STATE=bash_path(self.state),
            FAKE_UNIT_ROOT=bash_path(self.units),
            BASH_ENV=bash_path(bash_env),
        )

    def tearDown(self):
        self.temp.cleanup()

    def write_state(self, state):
        lines = []
        for service, values in state.items():
            lines.append(
                f"{service} {str(values['active']).lower()} "
                f"{str(values['enabled']).lower()} {str(values['loaded']).lower()}"
            )
        self.state.write_text("\n".join(lines) + "\n", newline="\n")

    def read_state(self):
        state = {}
        for line in self.state.read_text().splitlines():
            service, active, enabled, loaded = line.split()
            state[service] = {
                "active": active == "true",
                "enabled": enabled == "true",
                "loaded": loaded == "true",
            }
        return state

    def run_script(self, action):
        return subprocess.run(
            ["bash", bash_path(SCRIPT), action, bash_path(self.publish),
             bash_path(self.deploy), bash_path(self.backup), bash_path(self.units),
             *SERVICES],
            env=self.env, text=True, capture_output=True,
        )

    def test_restores_files_units_and_service_states_without_touching_data(self):
        backup = self.run_script("backup")
        self.assertEqual(backup.returncode, 0, backup.stderr)
        verified = self.run_script("verify-backup")
        self.assertEqual(verified.returncode, 0, verified.stderr)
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
        state = self.read_state()
        self.assertTrue(state[SERVICES[0]]["active"])
        self.assertTrue(state[SERVICES[0]]["enabled"])
        self.assertFalse(state[SERVICES[1]]["active"])
        self.assertFalse(state[SERVICES[1]]["enabled"])
        self.assertTrue(state[SERVICES[2]]["active"])
        self.assertTrue(state[SERVICES[2]]["enabled"])
        cleanup = self.run_script("cleanup")
        self.assertEqual(cleanup.returncode, 0, cleanup.stderr)
        self.assertFalse(self.backup.exists())

    def test_paused_restore_stays_down_until_verification_then_resumes_previous_services(self):
        self.assertEqual(self.run_script("backup").returncode, 0)
        self.assertEqual(self.run_script("verify-backup").returncode, 0)
        self.assertEqual(self.run_script("deploy").returncode, 0)
        (self.units / SERVICES[0]).write_text("new unit")
        (self.units / SERVICES[1]).write_text("new legacy unit")
        self.write_state({
            SERVICES[0]: {"active": False, "enabled": False, "loaded": True},
            SERVICES[1]: {"active": True, "enabled": True, "loaded": True},
            SERVICES[2]: {"active": False, "enabled": False, "loaded": True},
        })

        stopped = self.run_script("stop")
        self.assertEqual(stopped.returncode, 0, stopped.stderr)
        restored = self.run_script("restore-paused")
        self.assertEqual(restored.returncode, 0, restored.stderr)
        self.assertEqual((self.deploy / "app.dll").read_text(), "old binary")
        self.assertFalse((self.deploy / "added.json").exists())
        self.assertEqual((self.units / SERVICES[0]).read_text(), "old unit")
        self.assertFalse((self.units / SERVICES[1]).exists())
        state = self.read_state()
        self.assertFalse(state[SERVICES[0]]["active"])
        self.assertFalse(state[SERVICES[1]]["active"])
        self.assertFalse(state[SERVICES[2]]["active"])

        verified = self.run_script("verify")
        self.assertEqual(verified.returncode, 0, verified.stderr)
        self.assertTrue(self.backup.exists())
        resumed = self.run_script("resume")
        self.assertEqual(resumed.returncode, 0, resumed.stderr)
        state = self.read_state()
        self.assertTrue(state[SERVICES[0]]["active"])
        self.assertFalse(state[SERVICES[1]]["active"])
        self.assertTrue(state[SERVICES[2]]["active"])
        self.assertTrue(self.backup.exists())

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
