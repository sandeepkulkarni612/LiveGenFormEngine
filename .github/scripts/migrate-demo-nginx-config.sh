#!/usr/bin/env bash
set -euo pipefail

config_dir=${1:?The client Nginx configuration directory is required.}
hostname=${2:?The Demo PROD hostname is required.}
document_root=${3:?The Demo PROD document root is required.}
legacy_upstream=${4:?The legacy Demo PROD upstream name is required.}
demo_upstream=${5:?The Demo PROD upstream name is required.}
legacy_config="$config_dir/prod.conf"
demo_config="$config_dir/demo.conf"
lock_file=${LIVEGEN_NGINX_LOCK_FILE:-/run/lock/livegen-nginx.lock}

if [[ -L "$config_dir" || ! -d "$config_dir" ]]; then
  echo "The client Nginx configuration directory is missing or is not a regular directory." >&2
  exit 1
fi

exec 9>"$lock_file"
flock -x 9

if [[ -e "$legacy_config" || -L "$legacy_config" ]]; then
  if [[ -e "$demo_config" || -L "$demo_config" ]]; then
    echo "Both prod.conf and demo.conf exist; refusing to choose a Demo PROD configuration." >&2
    exit 1
  fi
  source_config=$legacy_config
elif [[ -e "$demo_config" || -L "$demo_config" ]]; then
  source_config=$demo_config
else
  echo "No Demo PROD Nginx configuration exists; the deployment will create demo.conf from its template."
  exit 0
fi

if [[ -L "$source_config" || ! -f "$source_config" ]]; then
  echo "The Demo PROD Nginx configuration is not a regular file; refusing to migrate it." >&2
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
' "$source_config" ||
   ! /usr/bin/awk -v expected="$document_root" \
     '$1 == "root" && $2 == expected ";" { found++ } END { exit found != 1 }' \
     "$source_config"; then
  echo "Demo PROD Nginx file does not match the expected hostname and document root." >&2
  exit 1
fi

legacy_upstream_count=$(/usr/bin/awk -v expected="$legacy_upstream" \
  '$1 == "upstream" && $2 == expected && $3 == "{" { found++ } END { print found+0 }' \
  "$source_config")
legacy_proxy_count=$(/usr/bin/awk -v expected="http://$legacy_upstream;" \
  '$1 == "proxy_pass" && $2 == expected { found++ } END { print found+0 }' \
  "$source_config")
demo_upstream_count=$(/usr/bin/awk -v expected="$demo_upstream" \
  '$1 == "upstream" && $2 == expected && $3 == "{" { found++ } END { print found+0 }' \
  "$source_config")
demo_proxy_count=$(/usr/bin/awk -v expected="http://$demo_upstream;" \
  '$1 == "proxy_pass" && $2 == expected { found++ } END { print found+0 }' \
  "$source_config")

if [[ "$legacy_upstream_count" -eq 1 && "$legacy_proxy_count" -eq 1 &&
      "$demo_upstream_count" -eq 0 && "$demo_proxy_count" -eq 0 ]]; then
  upstream_migration_needed=true
elif [[ "$legacy_upstream_count" -eq 0 && "$legacy_proxy_count" -eq 0 &&
        "$demo_upstream_count" -eq 1 && "$demo_proxy_count" -eq 1 ]]; then
  upstream_migration_needed=false
else
  echo "Demo PROD Nginx file must contain one consistent API upstream and proxy target." >&2
  exit 1
fi

if [[ "$source_config" == "$demo_config" && "$upstream_migration_needed" == false ]]; then
  echo "Demo PROD Nginx configuration already uses demo.conf and $demo_upstream."
  exit 0
fi

candidate=$(/usr/bin/mktemp "$config_dir/.demo-prod-candidate.XXXXXX")
backup=$(/usr/bin/mktemp "$config_dir/.demo-prod-original.XXXXXX")
preserve_backup=false
cleanup() {
  /usr/bin/rm -f -- "$candidate"
  if [[ "$preserve_backup" != true ]]; then
    /usr/bin/rm -f -- "$backup"
  fi
}
trap cleanup EXIT

if [[ "$upstream_migration_needed" == true ]]; then
  /usr/bin/sed "s|$legacy_upstream|$demo_upstream|g" "$source_config" > "$candidate"
else
  /usr/bin/cat "$source_config" > "$candidate"
fi
/usr/bin/chmod --reference="$source_config" "$candidate"
/usr/bin/chown --reference="$source_config" "$candidate"

if ! /usr/bin/mv -- "$source_config" "$backup"; then
  echo "Could not preserve the original Demo PROD Nginx configuration." >&2
  exit 1
fi
if ! /usr/bin/mv -- "$candidate" "$demo_config"; then
  if ! /usr/bin/mv -- "$backup" "$source_config"; then
    preserve_backup=true
    echo "Could not install the migrated Nginx file or restore its original; manual recovery is required." >&2
    exit 1
  fi
  echo "Could not install the migrated Demo PROD Nginx configuration." >&2
  exit 1
fi

if ! nginx -t; then
  /usr/bin/rm -f -- "$demo_config"
  if ! /usr/bin/mv -- "$backup" "$source_config"; then
    preserve_backup=true
    echo "Nginx validation failed and the original configuration could not be restored; manual recovery is required." >&2
    exit 1
  fi
  echo "Nginx validation failed; restored the original Demo PROD configuration." >&2
  exit 1
fi

/usr/bin/rm -f -- "$backup"
echo "Demo PROD Nginx configuration now uses demo.conf and $demo_upstream."
