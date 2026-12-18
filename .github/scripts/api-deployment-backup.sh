#!/usr/bin/env bash
set -euo pipefail

action=$1
publish=$2
deploy=$3
backup=$4
unit_root=$5
shift 5

if [ "$#" -eq 0 ]; then
  echo "At least one service is required."
  exit 1
fi
for service in "$@"; do
  if ! [[ "$service" =~ ^livegen(-[a-z0-9]+-)?[0-9]+[.]service$ ]]; then
    echo "Invalid service name: $service"
    exit 1
  fi
done

deploy=$(realpath -e -- "$deploy")
publish=$(realpath -e -- "$publish")
unit_root=$(realpath -e -- "$unit_root")
if ! [[ "$(basename -- "$backup")" =~ ^livegen-api-backup-[a-z0-9]+-[0-9]+-[0-9]+$ ]]; then
  echo "Invalid API backup path."
  exit 1
fi

check_target() {
  local relative=$1 target resolved
  target="$deploy/$relative"
  resolved=$(realpath -m -- "$target")
  case "$resolved" in
    "$deploy"/*) ;;
    *) echo "Deployment file escapes its deployment directory: $relative"; return 1 ;;
  esac
  if [ -L "$target" ] || { [ -e "$target" ] && [ ! -f "$target" ]; }; then
    echo "Deployment target is not a regular file: $relative"
    return 1
  fi
}

check_unit_target() {
  local relative=$1 resolved
  resolved=$(realpath -m -- "$unit_root/$relative")
  case "$resolved" in
    "$unit_root"/*) ;;
    *) echo "Service configuration escapes its directory: $relative"; return 1 ;;
  esac
  if [ -L "$unit_root/$relative" ] ||
     { [ -e "$unit_root/$relative" ] && [ ! -f "$unit_root/$relative" ]; }; then
    echo "Service configuration is not a regular file: $unit_root/$relative"
    return 1
  fi
}

temporary=''
trap 'if [ -n "$temporary" ]; then rm -f -- "$temporary"; fi' EXIT
atomic_copy() {
  local source=$1 target=$2
  mkdir -p -- "$(dirname -- "$target")"
  temporary=$(mktemp "$(dirname -- "$target")/.livegen-api.XXXXXX")
  cp -p -- "$source" "$temporary"
  mv -fT -- "$temporary" "$target"
  temporary=''
}

case "$action" in
  backup)
    if [ -e "$backup" ] || [ -L "$backup" ]; then
      echo "Backup path already exists: $backup"
      exit 1
    fi
    mkdir -m 0700 -- "$backup"
    mkdir -m 0700 -- "$backup/files" "$backup/units"
    if [ -n "$(cd "$publish" && find . -path ./wwwroot -prune -o -type l -print -quit)" ]; then
      echo "Publish output contains an unsupported symbolic link."
      exit 1
    fi
    (cd "$publish" && find . -path ./wwwroot -prune -o -type f -print0) > "$backup/manifest"
    : > "$backup/present"
    : > "$backup/missing"
    while IFS= read -r -d '' relative; do
      check_target "$relative"
      if [ -f "$deploy/$relative" ]; then
        mkdir -p -- "$backup/files/$(dirname -- "$relative")"
        cp -p -- "$deploy/$relative" "$backup/files/$relative"
        printf '%s\0' "$relative" >> "$backup/present"
      else
        printf '%s\0' "$relative" >> "$backup/missing"
      fi
    done < "$backup/manifest"
    : > "$backup/services"
    for service in "$@"; do
      load_state=$(systemctl show --property=LoadState --value "$service")
      case "$load_state" in
        loaded|not-found) ;;
        *) echo "Cannot safely inspect $service: $load_state"; exit 1 ;;
      esac
      active=false
      enabled=false
      if systemctl is-active --quiet "$service"; then active=true; fi
      if systemctl is-enabled --quiet "$service"; then enabled=true; fi
      printf '%s %s %s\n' "$service" "$active" "$enabled" >> "$backup/services"
      for relative in "$service" "$service.d/livegen-environment.conf"; do
        check_unit_target "$relative"
        if [ -e "$unit_root/$relative" ]; then
          if [ ! -f "$unit_root/$relative" ]; then
            echo "Service configuration is not a regular file: $unit_root/$relative"
            exit 1
          fi
          mkdir -p -- "$backup/units/$(dirname -- "$relative")"
          cp -p -- "$unit_root/$relative" "$backup/units/$relative"
        fi
      done
    done
    touch "$backup/ready"
    ;;
  verify-backup)
    if [ ! -f "$backup/ready" ] ||
       [ ! -f "$backup/manifest" ] ||
       [ ! -f "$backup/present" ] ||
       [ ! -f "$backup/missing" ] ||
       [ ! -f "$backup/services" ]; then
      echo "A complete API backup is required."
      exit 1
    fi
    while IFS= read -r -d '' relative; do
      check_target "$relative"
      if [ ! -f "$backup/files/$relative" ] ||
         [ ! -f "$deploy/$relative" ] ||
         ! cmp -s -- "$backup/files/$relative" "$deploy/$relative"; then
        echo "API backup verification failed for $relative."
        exit 1
      fi
    done < "$backup/present"
    while IFS= read -r -d '' relative; do
      check_target "$relative"
      if [ -e "$deploy/$relative" ]; then
        echo "Expected API file to be absent before deployment: $relative"
        exit 1
      fi
    done < "$backup/missing"
    while read -r service active enabled; do
      for relative in "$service" "$service.d/livegen-environment.conf"; do
        check_unit_target "$relative"
        if [ -f "$backup/units/$relative" ] &&
           { [ ! -f "$unit_root/$relative" ] ||
             ! cmp -s -- "$backup/units/$relative" "$unit_root/$relative"; }; then
          echo "Service backup verification failed for $relative."
          exit 1
        elif [ ! -f "$backup/units/$relative" ] && [ -e "$unit_root/$relative" ]; then
          echo "Service unit was added after the API backup: $relative."
          exit 1
        fi
      done
      current_active=false
      current_enabled=false
      if systemctl is-active --quiet "$service"; then current_active=true; fi
      if systemctl is-enabled --quiet "$service"; then current_enabled=true; fi
      if [ "$current_active" != "$active" ] || [ "$current_enabled" != "$enabled" ]; then
        echo "Service state changed after the API backup: $service."
        exit 1
      fi
    done < "$backup/services"
    ;;
  stop)
    if [ ! -f "$backup/ready" ]; then
      echo "A completed API backup is required before stopping client services."
      exit 1
    fi
    while read -r service active enabled; do
      if systemctl is-active --quiet "$service"; then
        systemctl stop "$service"
      fi
    done < "$backup/services"
    echo "Client API services are stopped for rollback."
    ;;
  deploy)
    if [ ! -f "$backup/ready" ]; then
      echo "A completed API backup is required before deployment."
      exit 1
    fi
    while IFS= read -r -d '' relative; do
      check_target "$relative"
      atomic_copy "$publish/$relative" "$deploy/$relative"
    done < "$backup/manifest"
    ;;
  restore|restore-paused)
    restart_services=true
    if [ "$action" = restore-paused ]; then
      restart_services=false
    fi
    if [ ! -f "$backup/ready" ]; then
      echo "No completed API backup exists; no API deployment was attempted."
      exit 0
    fi
    while IFS= read -r -d '' relative; do
      check_target "$relative"
      if [ -f "$deploy/$relative" ] &&
         ! cmp -s -- "$publish/$relative" "$deploy/$relative" &&
         ! cmp -s -- "$backup/files/$relative" "$deploy/$relative"; then
        echo "Deployment file changed after backup; refusing to overwrite: $relative"
        exit 1
      fi
    done < "$backup/present"
    while IFS= read -r -d '' relative; do
      check_target "$relative"
      if [ -f "$deploy/$relative" ] && ! cmp -s -- "$publish/$relative" "$deploy/$relative"; then
        echo "New deployment file changed; refusing to delete: $relative"
        exit 1
      fi
    done < "$backup/missing"
    while read -r service active enabled; do
      check_unit_target "$service"
      check_unit_target "$service.d/livegen-environment.conf"
    done < "$backup/services"
    while read -r service active enabled; do
      if [ "$active" = false ] && systemctl is-active --quiet "$service"; then
        systemctl stop "$service"
      fi
      if [ "$enabled" = false ] && systemctl is-enabled --quiet "$service"; then
        systemctl disable "$service"
      fi
    done < "$backup/services"
    while IFS= read -r -d '' relative; do
      atomic_copy "$backup/files/$relative" "$deploy/$relative"
    done < "$backup/present"
    while IFS= read -r -d '' relative; do
      if [ -f "$deploy/$relative" ]; then rm -f -- "$deploy/$relative"; fi
    done < "$backup/missing"
    while read -r service active enabled; do
      for relative in "$service" "$service.d/livegen-environment.conf"; do
        check_unit_target "$relative"
        if [ -f "$backup/units/$relative" ]; then
          atomic_copy "$backup/units/$relative" "$unit_root/$relative"
        elif [ -f "$unit_root/$relative" ]; then
          rm -f -- "$unit_root/$relative"
        fi
      done
    done < "$backup/services"
    systemctl daemon-reload
    while read -r service active enabled; do
      if [ "$enabled" = true ]; then
        if ! systemctl is-enabled --quiet "$service"; then systemctl enable "$service"; fi
      elif systemctl is-enabled --quiet "$service"; then
        systemctl disable "$service"
      fi
      if [ "$restart_services" = true ] && [ "$active" = true ]; then
        systemctl restart "$service"
        [[ "$service" =~ ([0-9]+)[.]service$ ]]
        port=${BASH_REMATCH[1]}
        healthy=false
        for ((attempt = 0; attempt < 30; attempt++)); do
          if systemctl is-active --quiet "$service" &&
             curl --noproxy '*' --fail --silent --show-error \
               --connect-timeout 2 --max-time 3 -H 'X-Forwarded-Proto: https' \
               "http://127.0.0.1:$port/health" |
               grep -Eq '"[Ss]tatus"[[:space:]]*:[[:space:]]*"Healthy"'; then
            healthy=true
            break
          fi
          sleep 2
        done
        if [ "$healthy" != true ]; then
          echo "Restored service $service did not become healthy on port $port."
          exit 1
        fi
      elif systemctl is-active --quiet "$service"; then
        systemctl stop "$service"
      fi
    done < "$backup/services"
    if [ "$restart_services" = true ]; then
      echo "Previous API files and service states restored."
    else
      echo "Previous API files restored; services remain stopped."
    fi
    ;;
  verify)
    if [ ! -f "$backup/ready" ]; then
      echo "A completed API backup is required for rollback verification."
      exit 1
    fi
    while IFS= read -r -d '' relative; do
      check_target "$relative"
      if [ ! -f "$deploy/$relative" ] ||
         ! cmp -s -- "$backup/files/$relative" "$deploy/$relative"; then
        echo "Restored API file does not match the backup: $relative"
        exit 1
      fi
    done < "$backup/present"
    while IFS= read -r -d '' relative; do
      check_target "$relative"
      if [ -e "$deploy/$relative" ]; then
        echo "API file absent from the backup still exists after restore: $relative"
        exit 1
      fi
    done < "$backup/missing"
    while read -r service active enabled; do
      for relative in "$service" "$service.d/livegen-environment.conf"; do
        check_unit_target "$relative"
        if [ -f "$backup/units/$relative" ]; then
          if [ ! -f "$unit_root/$relative" ] ||
             ! cmp -s -- "$backup/units/$relative" "$unit_root/$relative"; then
            echo "Restored service unit does not match the backup: $relative"
            exit 1
          fi
        elif [ -e "$unit_root/$relative" ]; then
          echo "Service unit absent from backup still exists after restore: $relative"
          exit 1
        fi
      done
      if systemctl is-active --quiet "$service"; then
        echo "Service $service must remain stopped until rollback is verified."
        exit 1
      fi
      if [ "$enabled" = true ] && ! systemctl is-enabled --quiet "$service"; then
        echo "Restored service $service is not enabled as before deployment."
        exit 1
      fi
      if [ "$enabled" = false ] && systemctl is-enabled --quiet "$service"; then
        echo "Restored service $service is enabled but was not before deployment."
        exit 1
      fi
    done < "$backup/services"
    echo "Previous API files and service configuration verified; services remain stopped."
    ;;
  resume)
    if [ ! -f "$backup/ready" ]; then
      echo "A completed API backup is required to restore client traffic."
      exit 1
    fi
    while read -r service active enabled; do
      if [ "$active" = true ]; then
        systemctl restart "$service"
        [[ "$service" =~ ([0-9]+)[.]service$ ]]
        port=${BASH_REMATCH[1]}
        healthy=false
        for ((attempt = 0; attempt < 30; attempt++)); do
          if systemctl is-active --quiet "$service" &&
             curl --noproxy '*' --fail --silent --show-error \
               --connect-timeout 2 --max-time 3 -H 'X-Forwarded-Proto: https' \
               "http://127.0.0.1:$port/health" |
               grep -Eq '"[Ss]tatus"[[:space:]]*:[[:space:]]*"Healthy"'; then
            healthy=true
            break
          fi
          sleep 2
        done
        if [ "$healthy" != true ]; then
          echo "Restored service $service did not become healthy on port $port."
          exit 1
        fi
      elif systemctl is-active --quiet "$service"; then
        systemctl stop "$service"
      fi
    done < "$backup/services"
    echo "Services that were active before deployment are healthy; client traffic restored."
    ;;
  cleanup)
    if [ ! -f "$backup/ready" ]; then
      echo "Incomplete API backup retained at $backup."
      exit 1
    fi
    while IFS= read -r -d '' relative; do
      rm -f -- "$backup/files/$relative"
    done < "$backup/present"
    for service in "$@"; do
      rm -f -- "$backup/units/$service" "$backup/units/$service.d/livegen-environment.conf"
    done
    rm -f -- "$backup/manifest" "$backup/present" "$backup/missing" "$backup/services" "$backup/ready"
    find "$backup/files" "$backup/units" -depth -type d -empty -delete
    rmdir -- "$backup"
    ;;
  *)
    echo "Unknown API backup action: $action"
    exit 1
    ;;
esac
