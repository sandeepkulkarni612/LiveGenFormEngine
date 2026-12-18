import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).with_name("resolve-nginx-upstream-instance-count.py")


class ResolveNginxUpstreamInstanceCountTests(unittest.TestCase):
    def resolve(self, config_text, upstream="livegen_sand_api", start_port="7311"):
        with tempfile.TemporaryDirectory() as temp:
            config = Path(temp) / "nginx.conf"
            config.write_text(config_text)
            return subprocess.run(
                [sys.executable, str(SCRIPT), str(config), upstream, start_port],
                text=True,
                capture_output=True,
            )

    def test_counts_only_active_servers_and_accepts_three_consecutive_ports(self):
        result = self.resolve(
            "http {\n"
            "  upstream livegen_sand_api {\n"
            "    server 127.0.0.1:7311 max_fails=3;\n"
            "    # server 127.0.0.1:7399;\n"
            "    server 127.0.0.1:7312 max_fails=3;\n"
            "    server 127.0.0.1:7313 max_fails=3;\n"
            "  }\n"
            "}\n"
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), "3")

    def test_accepts_ten_consecutive_ports(self):
        config = "upstream livegen_sand_api {\n" + "".join(
            f" server 127.0.0.1:{7311 + index};\n" for index in range(10)
        ) + "}\n"
        result = self.resolve(config)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), "10")

    def test_rejects_missing_or_duplicate_upstream_blocks(self):
        missing = self.resolve("http {\n}\n")
        self.assertNotEqual(missing.returncode, 0)
        self.assertIn("exactly one upstream block", missing.stderr)

        duplicate = self.resolve(
            "upstream livegen_sand_api {\n"
            " server 127.0.0.1:7311;\n"
            "}\n"
            "upstream livegen_sand_api {\n"
            " server 127.0.0.1:7311;\n"
            "}\n"
        )
        self.assertNotEqual(duplicate.returncode, 0)
        self.assertIn("duplicate upstream blocks", duplicate.stderr)

    def test_rejects_nonconsecutive_or_wrong_start_ports(self):
        result = self.resolve(
            "upstream livegen_sand_api {\n"
            " server 127.0.0.1:7311;\n"
            " server 127.0.0.1:7313;\n"
            "}\n"
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("ports must be consecutive", result.stderr)

        wrong_start = self.resolve(
            "upstream livegen_sand_api {\n"
            " server 127.0.0.1:7311;\n"
            "}\n",
            start_port="7312",
        )
        self.assertNotEqual(wrong_start.returncode, 0)
        self.assertIn("ports must be consecutive", wrong_start.stderr)

    def test_rejects_more_than_ten_servers(self):
        config = "upstream livegen_sand_api {\n" + "".join(
            f" server 127.0.0.1:{7311 + index};\n" for index in range(11)
        ) + "}\n"
        result = self.resolve(config)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("between 1 and 10", result.stderr)


if __name__ == "__main__":
    unittest.main()
