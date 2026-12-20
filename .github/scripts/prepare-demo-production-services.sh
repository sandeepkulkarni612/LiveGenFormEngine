#!/usr/bin/env bash
set -euo pipefail

unit_dir=${1:?The systemd unit directory is required.}
deploy_path=${2:?The Demo PROD deployment directory is required.}
env_file=${3:?The Demo PROD environment file is required.}
start_port=${4:?The Demo PROD starting port is required.}
instance_count=${5:?The Demo PROD API instance count is required.}
curl_bin=${LIVEGEN_CURL_BIN:-curl}
work_dir=''
migration_started=false

if [[ -L "$unit_dir" || ! -d "$unit_dir" ]] ||
   [[ ! "$start_port" =~ ^[0-9]{4,5}$ ]] ||
   [[ ! "$instance_count" =~ ^([1-9]|10)$ ]] ||
   (( start_port < 1024 || start_port + 9 > 65526 )); then
  echo "Demo PROD service preparation inputs are invalid." >&2
  exit 1
fi

if [[ ! -r "$env_file" ]]; then
  echo "Demo PROD environment file is missing or unreadable: $env_file" >&2
  exit 1
fi

work_dir=$(/usr/bin/mktemp -d "$unit_dir/.demo-service-migration.XXXXXX")
declare -a old_services=()
declare -a old_units=()
declare -a old_active=()
declare -a old_enabled=()
declare -a staged_units=()
declare -a staged_services=()
declare -a new_services=()
declare -a created_units=()

rollback() {
  local failed=false index service unit backup
  for service in "${created_units[@]}"; do
    if systemctl is-active --quiet "$service"; then
      systemctl stop "$service" || failed=true
    fi
    if systemctl is-enabled --quiet "$service"; then
      systemctl disable "$service" || failed=true
    fi
    /usr/bin/rm -f -- "$unit_dir/$service" || failed=true
  done
  for ((index = 0; index < ${#old_units[@]}; index++)); do
    unit=${old_units[index]}
    backup="$work_dir/original-${old_services[index]}"
    if [[ -f "$backup" ]]; then
      /usr/bin/cp -p -- "$backup" "$unit" || failed=true
    fi
  done
  systemctl daemon-reload || failed=true
  for ((index = 0; index < ${#old_services[@]}; index++)); do
    service=${old_services[index]}
    if [[ "${old_enabled[index]}" == true ]]; then
      systemctl enable "$service" || failed=true
    fi
    if [[ "${old_active[index]}" == true ]]; then
      systemctl restart "$service" || failed=true
    fi
  done
  if [[ "$failed" == true ]]; then
    echo "Demo PROD service migration rollback was incomplete; manual recovery is required." >&2
  else
    echo "Demo PROD service migration failed; restored the original prod service units." >&2
  fi
}

finish() {
  local result=$?
  trap - EXIT
  if [[ "$migration_started" == true && "$result" -ne 0 ]]; then
    rollback
  fi
  if [[ -n "$work_dir" && -d "$work_dir" ]]; then
    /usr/bin/rm -f -- "$work_dir"/*
    /usr/bin/rmdir -- "$work_dir"
  fi
  exit "$result"
}
trap finish EXIT

for ((index = 0; index < 10; index++)); do
  port=$((start_port + index))
  old_service="livegen-prod-${port}.service"
  new_service="livegen-demo-${port}.service"
  old_unit="$unit_dir/$old_service"
  new_unit="$unit_dir/$new_service"
  old_exists=false
  new_exists=false
  [[ -e "$old_unit" || -L "$old_unit" ]] && old_exists=true
  [[ -e "$new_unit" || -L "$new_unit" ]] && new_exists=true

  if [[ "$old_exists" == true && "$new_exists" == true ]]; then
    echo "Both $old_service and $new_service exist; refusing to choose a Demo PROD service." >&2
    exit 1
  fi
  if [[ "$old_exists" != true && "$new_exists" != true ]]; then
    continue
  fi

  unit=$new_unit
  service=$new_service
  if [[ "$old_exists" == true ]]; then
    unit=$old_unit
    service=$old_service
  fi
  if [[ -L "$unit" || ! -f "$unit" ]] ||
     ! /usr/bin/grep -Fxq "WorkingDirectory=$deploy_path" "$unit" ||
     ! /usr/bin/grep -Fxq \
       "ExecStart=/usr/bin/dotnet $deploy_path/LiveGenFormEngineServer.dll --urls=http://127.0.0.1:$port" \
       "$unit"; then
    echo "Service $service is not owned by Demo PROD; refusing to change it." >&2
    exit 1
  fi

  environment_file_count=$(/usr/bin/awk '/^[[:space:]]*EnvironmentFile=/ { count++ } END { print count+0 }' "$unit")
  if [[ "$environment_file_count" -ne 1 ]]; then
    echo "Service $service must have exactly one EnvironmentFile setting." >&2
    exit 1
  fi
  if ! /usr/bin/grep -Fxq "EnvironmentFile=$env_file" "$unit" &&
     ! /usr/bin/grep -Fxq "EnvironmentFile=/etc/livegen/prod.env" "$unit"; then
    echo "Service $service does not reference the expected Demo PROD environment file." >&2
    exit 1
  fi

  if [[ "$old_exists" == true ]]; then
    /usr/bin/cp -p -- "$old_unit" "$work_dir/original-$old_service"
    if (( index < instance_count )); then
      staged="$work_dir/$new_service"
      /usr/bin/sed \
        -e 's|livegen-prod|livegen-demo|g' \
        -e 's|LiveGen prod API|LiveGen demo API|g' \
        -e "s|^EnvironmentFile=/etc/livegen/prod\\.env$|EnvironmentFile=$env_file|" \
        "$old_unit" > "$staged"
      /usr/bin/chmod --reference="$old_unit" "$staged"
      staged_units+=("$staged")
      staged_services+=("$new_service")
      new_services+=("$new_service")
      created_units+=("$new_service")
    fi
    old_services+=("$old_service")
    old_units+=("$old_unit")
    if systemctl is-active --quiet "$old_service"; then
      old_active+=(true)
    else
      old_active+=(false)
    fi
    if systemctl is-enabled --quiet "$old_service"; then
      old_enabled+=(true)
    else
      old_enabled+=(false)
    fi
  else
    if ! /usr/bin/grep -Fxq "EnvironmentFile=$env_file" "$new_unit"; then
      echo "Service $new_service must already use the Demo PROD environment file." >&2
      exit 1
    fi
  fi
done

if [[ ${#old_services[@]} -eq 0 ]]; then
  echo "No legacy prod API service units remain; Demo PROD already uses demo service names."
  exit 0
fi

migration_started=true
for ((index = 0; index < ${#staged_units[@]}; index++)); do
  service=${staged_services[index]}
  /usr/bin/mv -- "${staged_units[index]}" "$unit_dir/$service"
done

for service in "${old_services[@]}"; do
  if systemctl is-active --quiet "$service"; then
    systemctl stop "$service"
  fi
  if systemctl is-enabled --quiet "$service"; then
    systemctl disable "$service"
  fi
done

systemctl daemon-reload
for service in "${new_services[@]}"; do
  [[ "$service" =~ ([0-9]+)[.]service$ ]]
  port=${BASH_REMATCH[1]}
  systemctl enable "$service"
  if ! systemctl restart "$service"; then
    echo "Could not restart Demo PROD API service $service." >&2
    exit 1
  fi

  healthy=false
  for ((attempt = 0; attempt < 30; attempt++)); do
    if systemctl is-active --quiet "$service" &&
       "$curl_bin" --noproxy '*' --fail --silent --show-error \
         --connect-timeout 2 --max-time 3 \
         -H 'X-Forwarded-Proto: https' "http://127.0.0.1:$port/health" |
         /usr/bin/grep -Eq '"[Ss]tatus"[[:space:]]*:[[:space:]]*"Healthy"'; then
      healthy=true
      break
    fi
    sleep 2
  done
  if [[ "$healthy" != true ]]; then
    echo "Demo PROD API service $service did not become healthy on port $port." >&2
    exit 1
  fi
done

for service in "${old_services[@]}"; do
  /usr/bin/rm -f -- "$unit_dir/$service"
done
systemctl daemon-reload
migration_started=false

echo "Demo PROD API services now use demo names and $env_file; active instances passed health checks."
