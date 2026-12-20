#!/usr/bin/env bash
set -euo pipefail

unit_dir=${1:?The systemd unit directory is required.}
deploy_path=${2:?The Demo PROD deployment directory is required.}
env_file=${3:?The Demo PROD environment file is required.}
start_port=${4:?The Demo PROD starting port is required.}
instance_count=${5:?The Demo PROD API instance count is required.}
curl_bin=${LIVEGEN_CURL_BIN:-curl}

if [[ -L "$unit_dir" || ! -d "$unit_dir" ]] ||
   [[ ! "$start_port" =~ ^[0-9]{4,5}$ ]] ||
   [[ ! "$instance_count" =~ ^([1-9]|10)$ ]] ||
   (( start_port < 1024 || start_port + instance_count - 1 > 65526 )); then
  echo "Demo PROD service preparation inputs are invalid." >&2
  exit 1
fi

if [[ ! -r "$env_file" ]]; then
  echo "Demo PROD environment file is missing or unreadable: $env_file" >&2
  exit 1
fi

services=()
units=()
for ((index = 0; index < instance_count; index++)); do
  port=$((start_port + index))
  service="livegen-prod-${port}.service"
  unit="$unit_dir/$service"
  if [[ ! -e "$unit" && ! -L "$unit" ]]; then
    continue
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
  services+=("$service")
  units+=("$unit")
done

if [[ ${#services[@]} -eq 0 ]]; then
  echo "No existing Demo PROD API services need environment migration."
  exit 0
fi

for unit in "${units[@]}"; do
  if /usr/bin/grep -Fxq "EnvironmentFile=/etc/livegen/prod.env" "$unit"; then
    /usr/bin/sed -i "s|^EnvironmentFile=/etc/livegen/prod\\.env$|EnvironmentFile=$env_file|" "$unit"
  fi
done

systemctl daemon-reload
for service in "${services[@]}"; do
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
         grep -Eq '"[Ss]tatus"[[:space:]]*:[[:space:]]*"Healthy"'; then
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

echo "Demo PROD API services now use $env_file and passed health checks."
