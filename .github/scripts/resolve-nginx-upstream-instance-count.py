#!/usr/bin/env python3
import argparse
from pathlib import Path
import re
import sys


SERVER_PATTERN = re.compile(
    r"server\s+127\.0\.0\.1:(\d+)(?:\s+[^;]+)?\s*;"
)
UPSTREAM_PATTERN = re.compile(r"upstream\s+([A-Za-z0-9_]+)\s*\{")


def resolve_instance_count(config_path, upstream_name, expected_start_port):
    config_text = Path(config_path).read_text(encoding="utf-8")
    ports = []
    matching_blocks = 0
    in_upstream = False
    matching_upstream_open = False

    for raw_line in config_text.splitlines():
        line = raw_line.split("#", 1)[0].strip()
        if not line:
            continue

        if not in_upstream:
            match = UPSTREAM_PATTERN.fullmatch(line)
            if match:
                in_upstream = True
                matching_upstream_open = match.group(1) == upstream_name
                if matching_upstream_open:
                    matching_blocks += 1
                    if matching_blocks > 1:
                        raise ValueError(
                            f"The Nginx config contains duplicate upstream blocks for {upstream_name}."
                        )
                    ports = []
            continue

        if line == "}":
            in_upstream = False
            matching_upstream_open = False
            continue

        if matching_upstream_open and re.match(r"^server(?:\s|$)", line):
            match = SERVER_PATTERN.fullmatch(line)
            if not match:
                raise ValueError(
                    f"The {upstream_name} upstream must use localhost IPv4 server ports."
                )
            port = int(match.group(1))
            if not 1024 <= port <= 65535:
                raise ValueError(
                    f"The {upstream_name} upstream contains a port outside the valid range."
                )
            if port in ports:
                raise ValueError(f"The {upstream_name} upstream contains a duplicate port.")
            ports.append(port)

    if matching_upstream_open:
        raise ValueError(f"The {upstream_name} upstream block is not closed.")
    if matching_blocks != 1:
        raise ValueError(
            f"The Nginx config must contain exactly one upstream block for {upstream_name}."
        )
    if not 1 <= len(ports) <= 10:
        raise ValueError(
            f"The {upstream_name} upstream must contain between 1 and 10 active server entries."
        )
    if any(
        port != expected_start_port + index
        for index, port in enumerate(ports)
    ):
        raise ValueError(
            f"The {upstream_name} ports must be consecutive and begin at {expected_start_port}."
        )

    return len(ports)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("config_file")
    parser.add_argument("upstream_name")
    parser.add_argument("expected_start_port", type=int)
    args = parser.parse_args()

    if not re.fullmatch(r"[A-Za-z0-9_]+", args.upstream_name):
        parser.error("upstream name contains invalid characters")
    if not 1024 <= args.expected_start_port <= 65526:
        parser.error("expected start port must be between 1024 and 65526")

    try:
        count = resolve_instance_count(
            args.config_file, args.upstream_name, args.expected_start_port
        )
    except (OSError, UnicodeError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1

    print(count)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
