#!/usr/bin/env bash
set -euo pipefail

action=$1
nginx_config=$2
state_file=$3
lock_file=${LIVEGEN_NGINX_LOCK_FILE:-/run/lock/livegen-nginx.lock}
curl_bin=${LIVEGEN_NGINX_CURL_BIN:-/usr/bin/curl}

fail() {
  echo "$1" >&2
  exit 1
}

acquire_lock() {
  exec 9>"$lock_file"
  flock -x -w 60 9 || fail "Could not acquire the Nginx deployment lock; retry after current Nginx maintenance finishes."
}

write_state() {
  local backup=$1 expected=$2 temporary_state="${state_file}.tmp"
  if [ -e "$temporary_state" ] || [ -L "$temporary_state" ]; then
    fail "An Nginx backup state temporary file already exists."
  fi
  printf '%s\n%s\n' "$backup" "$expected" > "$temporary_state"
  /usr/bin/mv -- "$temporary_state" "$state_file"
}

read_state() {
  local extra suffix
  if [ ! -f "$state_file" ] || [ -L "$state_file" ]; then
    fail "The Nginx backup state file is missing or invalid."
  fi
  {
    IFS= read -r backup || fail "The Nginx backup state file is incomplete."
    IFS= read -r expected || fail "The Nginx backup state file is incomplete."
    if IFS= read -r extra; then
      fail "The Nginx backup state file has unexpected data."
    fi
  } < "$state_file"

  if [ "$backup" = absent ]; then
    :
  else
    case "$backup" in
      "$nginx_config".livegen-backup.*) suffix=${backup#"$nginx_config".livegen-backup.} ;;
      *) fail "Invalid Nginx backup path." ;;
    esac
    if [[ ! "$suffix" =~ ^[[:alnum:]]{6}$ ]] ||
       [ ! -f "$backup" ] || [ -L "$backup" ]; then
      fail "The Nginx backup file is missing or invalid."
    fi
  fi

  case "$expected" in
    -|restored) ;;
    sha256:*)
      if [[ ! "${expected#sha256:}" =~ ^[[:xdigit:]]{64}$ ]]; then
        fail "The expected Nginx configuration hash is invalid."
      fi
      ;;
    *) fail "The Nginx backup state has an invalid deployment marker." ;;
  esac
}

matches_baseline() {
  if [ "$backup" = absent ]; then
    [ ! -e "$nginx_config" ] && [ ! -L "$nginx_config" ]
  else
    [ -f "$nginx_config" ] && [ ! -L "$nginx_config" ] &&
      /usr/bin/cmp -s -- "$nginx_config" "$backup"
  fi
}

current_hash() {
  /usr/bin/sha256sum -- "$nginx_config" | /usr/bin/awk '{ print $1 }'
}

matches_expected_deployment() {
  [ "$expected" != "-" ] &&
    [ "$expected" != restored ] &&
    [ -f "$nginx_config" ] && [ ! -L "$nginx_config" ] &&
    [ "sha256:$(current_hash)" = "$expected" ]
}

restore_locked() {
  if matches_baseline; then
    return 0
  fi
  if ! matches_expected_deployment; then
    fail "The client Nginx configuration changed after deployment; refusing to overwrite it during rollback. The backup was retained."
  fi

  if [ "$backup" = absent ]; then
    /usr/bin/rm -f -- "$nginx_config"
  else
    restore_candidate=$(/usr/bin/mktemp "${nginx_config}.livegen-restore.XXXXXX")
    trap '/usr/bin/rm -f -- "$restore_candidate"' EXIT
    /usr/bin/cp -p -- "$backup" "$restore_candidate"
    /usr/bin/cmp -s -- "$restore_candidate" "$backup" ||
      fail "Could not verify the Nginx rollback candidate."
    /usr/bin/mv -f -- "$restore_candidate" "$nginx_config"
    trap - EXIT
  fi
  write_state "$backup" restored
  nginx -t || fail "The restored Nginx configuration failed validation; the backup was retained."
  systemctl reload nginx || fail "Nginx could not reload the restored configuration; the backup was retained."
}

case "$action" in
  backup)
    acquire_lock
    if [ -L "$nginx_config" ] ||
       { [ -e "$nginx_config" ] && [ ! -f "$nginx_config" ]; } ||
       [ ! -d "$(dirname "$nginx_config")" ]; then
      fail "The client Nginx configuration path is invalid."
    fi
    if [ -e "$state_file" ] || [ -L "$state_file" ] ||
       [ -e "${state_file}.tmp" ] || [ -L "${state_file}.tmp" ]; then
      fail "An Nginx backup state file already exists for this run."
    fi

    if [ -f "$nginx_config" ]; then
      backup=$(/usr/bin/mktemp "${nginx_config}.livegen-backup.XXXXXX")
      temporary_state="${state_file}.tmp"
      trap '/usr/bin/rm -f -- "$backup" "$temporary_state"' EXIT
      /usr/bin/cp -p -- "$nginx_config" "$backup"
      /usr/bin/cmp -s -- "$nginx_config" "$backup" ||
        fail "Could not verify the client Nginx backup."
      write_state "$backup" -
      trap - EXIT
    else
      write_state absent -
    fi
    ;;
  verify)
    read_state
    if matches_baseline || matches_expected_deployment; then
      exit 0
    fi
    fail "The client Nginx configuration changed unexpectedly; preserving it and retaining the backup."
    ;;
  install)
    candidate=${4:?A candidate Nginx configuration is required.}
    acquire_lock
    read_state
    if [ "$expected" != "-" ] || ! matches_baseline; then
      fail "The client Nginx configuration changed after its backup; refusing to overwrite it."
    fi
    if [ ! -f "$candidate" ] || [ -L "$candidate" ] ||
       [ "$(dirname "$candidate")" != "$(dirname "$nginx_config")" ]; then
      fail "The candidate Nginx configuration must be a regular file beside the target."
    fi

    deployed_hash=$(/usr/bin/sha256sum -- "$candidate" | /usr/bin/awk '{ print $1 }')
    write_state "$backup" "sha256:$deployed_hash"
    /usr/bin/mv -f -- "$candidate" "$nginx_config"
    ;;
  activate)
    candidate=${4:?A candidate Nginx configuration is required.}
    hostname=${5:?A client hostname is required.}
    if ! [[ "$hostname" =~ ^[A-Za-z0-9.-]+$ ]]; then
      fail "Invalid client hostname."
    fi
    acquire_lock
    read_state
    if [ "$expected" != "-" ] || ! matches_baseline; then
      fail "The client Nginx configuration changed after its backup; refusing to overwrite it."
    fi
    if [ ! -f "$candidate" ] || [ -L "$candidate" ] ||
       [ "$(dirname "$candidate")" != "$(dirname "$nginx_config")" ]; then
      fail "The candidate Nginx configuration must be a regular file beside the target."
    fi

    deployed_hash=$(/usr/bin/sha256sum -- "$candidate" | /usr/bin/awk '{ print $1 }')
    write_state "$backup" "sha256:$deployed_hash"
    /usr/bin/mv -f -- "$candidate" "$nginx_config"

    if ! nginx -t; then
      restore_locked
      fail "Nginx validation failed; the prior client configuration was restored."
    fi
    if ! systemctl reload nginx; then
      restore_locked
      fail "Nginx reload failed; the prior client configuration was restored."
    fi

    routed=false
    for ((attempt = 0; attempt < 10; attempt++)); do
      if [ "$("$curl_bin" --noproxy '*' --insecure --fail --silent --show-error \
        --connect-timeout 2 --max-time 3 --resolve "$hostname:443:127.0.0.1" \
        "https://$hostname/api/status")" = 'App Started' ]; then
        routed=true
        break
      fi
      sleep 2
    done
    if [ "$routed" != true ]; then
      restore_locked
      fail "The client API did not respond through the updated Nginx upstream; the prior client configuration was restored."
    fi
    ;;
  restore)
    acquire_lock
    read_state
    restore_locked
    ;;
  cleanup)
    acquire_lock
    read_state
    if ! matches_baseline && ! matches_expected_deployment; then
      fail "The client Nginx configuration changed unexpectedly; preserving it and retaining the backup."
    fi
    if [ "$backup" != absent ]; then
      /usr/bin/rm -f -- "$backup"
    fi
    /usr/bin/rm -f -- "$state_file"
    ;;
  *)
    echo "Unknown Nginx backup action: $action" >&2
    exit 2
    ;;
esac
