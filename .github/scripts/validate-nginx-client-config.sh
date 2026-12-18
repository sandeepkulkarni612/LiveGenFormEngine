#!/usr/bin/env bash
set -euo pipefail

nginx_root_config=${1:?The main Nginx configuration path is required.}
client_config_dir=${2:?The client configuration directory is required.}

if [ ! -f "$nginx_root_config" ] || [ -L "$nginx_root_config" ]; then
  echo "The main Nginx configuration is missing or is not a regular file." >&2
  exit 1
fi
if [ ! -d "$client_config_dir" ] || [ -L "$client_config_dir" ]; then
  echo "Create the client Nginx configuration directory before deployment: $client_config_dir" >&2
  exit 1
fi

if ! /usr/bin/awk -v expected="include $client_config_dir/*.conf;" '
  {
    line = $0
    sub(/#.*/, "", line)
    sub(/^[[:space:]]+/, "", line)
    sub(/[[:space:]]+$/, "", line)
    if (line == expected) count++
  }
  END { if (count != 1) exit 1 }
' "$nginx_root_config"; then
  echo "The main Nginx configuration must include exactly: include $client_config_dir/*.conf; Complete the one-time client-config migration first." >&2
  exit 1
fi

nginx -t
