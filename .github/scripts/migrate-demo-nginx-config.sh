#!/usr/bin/env bash
set -euo pipefail

config_dir=${1:?The client Nginx configuration directory is required.}
hostname=${2:?The Demo PROD hostname is required.}
document_root=${3:?The Demo PROD document root is required.}
upstream=${4:?The Demo PROD upstream name is required.}
legacy_config="$config_dir/prod.conf"
demo_config="$config_dir/demo.conf"
lock_file=${LIVEGEN_NGINX_LOCK_FILE:-/run/lock/livegen-nginx.lock}

if [[ -L "$config_dir" || ! -d "$config_dir" ]]; then
  echo "The client Nginx configuration directory is missing or is not a regular directory." >&2
  exit 1
fi

exec 9>"$lock_file"
flock -x 9

if [[ -L "$demo_config" ]] || { [[ -e "$demo_config" ]] && [[ ! -f "$demo_config" ]]; }; then
  echo "demo.conf is not a regular file; refusing to use it." >&2
  exit 1
fi

if [[ -e "$demo_config" ]]; then
  if [[ -e "$legacy_config" || -L "$legacy_config" ]]; then
    echo "Both prod.conf and demo.conf exist; refusing to choose a Demo PROD configuration." >&2
    exit 1
  fi
  echo "Demo PROD Nginx configuration is already named demo.conf."
  exit 0
fi

if [[ ! -e "$legacy_config" && ! -L "$legacy_config" ]]; then
  echo "No legacy prod.conf exists; the deployment will create demo.conf from its template."
  exit 0
fi

if [[ -L "$legacy_config" || ! -f "$legacy_config" ]]; then
  echo "Legacy prod.conf is not a regular file; refusing to rename it." >&2
  exit 1
fi

if ! /usr/bin/awk -v hostname="$hostname" '
  {
    line = $0
    sub(/#.*/, "", line)
    if (!in_names) {
      if (line !~ /^[[:space:]]*server_name([[:space:]]|$)/) next
      sub(/^[[:space:]]*server_name[[:space:]]*/, "", line)
      in_names = 1
      matches_hostname = 0
    }
    gsub(/;/, " ; ", line)
    count = split(line, names, /[[:space:]]+/)
    for (i = 1; i <= count; i++) {
      if (names[i] == hostname) matches_hostname = 1
      if (names[i] == ";") {
        if (matches_hostname) hostname_count++
        in_names = 0
        matches_hostname = 0
      }
    }
  }
  END { if (in_names || hostname_count != 2) exit 1 }
' "$legacy_config" ||
   ! /usr/bin/awk -v expected="$document_root" \
     '$1 == "root" && $2 == expected ";" { found++ } END { exit found != 1 }' \
     "$legacy_config" ||
   ! /usr/bin/awk -v expected="http://$upstream;" \
     '$1 == "proxy_pass" && $2 == expected { found++ } END { exit found != 1 }' \
     "$legacy_config"; then
  echo "Legacy prod.conf does not match the Demo PROD hostname, document root, and upstream." >&2
  exit 1
fi

if ! /usr/bin/mv -- "$legacy_config" "$demo_config"; then
  echo "Could not atomically rename prod.conf to demo.conf." >&2
  exit 1
fi

if ! nginx -t; then
  if ! /usr/bin/mv -- "$demo_config" "$legacy_config"; then
    echo "Nginx validation failed and prod.conf could not be restored; manual recovery is required." >&2
    exit 1
  fi
  echo "Nginx validation failed; restored the original prod.conf filename." >&2
  exit 1
fi

echo "Renamed the validated Demo PROD Nginx file from prod.conf to demo.conf."
