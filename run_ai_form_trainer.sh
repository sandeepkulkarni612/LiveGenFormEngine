#!/usr/bin/env bash

set -Eeuo pipefail

usage() {
  cat <<'EOF'
Usage:
  [JWT_TOKEN_FILE='~/.livegen/auth_guard_token'] [API_URL='https://shri.livegentechnologies.com'] \
  [CURL_INSECURE=1] [POLL_INTERVAL_SECONDS=5] [MAX_WAIT_SECONDS=14400] \
  ./run_ai_form_trainer.sh

Environment variables:
  JWT_TOKEN_FILE          Token file (default: ~/.livegen/auth_guard_token).
                          JWT_TOKEN environment variable remains supported as an override.
  API_URL                 Backend base URL (default: https://shri.livegentechnologies.com).
                         Override for another environment or local profile.
  CURL_INSECURE           Set to 1 for a self-signed local certificate (default: 1).
  POLL_INTERVAL_SECONDS   Status poll interval (default: 5).
  MAX_WAIT_SECONDS        Maximum wait time (default: 14400).

The script starts POST /api/AIFormTrainer/build-all, polls
GET /api/AIFormTrainer/automation-status, and exits nonzero if any prompt fails.
EOF
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi

JWT_TOKEN_FILE="${JWT_TOKEN_FILE:-${HOME}/.livegen/auth_guard_token}"

if [[ -n "${JWT_TOKEN:-}" ]]; then
  JWT_TOKEN="${JWT_TOKEN}"
elif [[ -f "$JWT_TOKEN_FILE" ]]; then
  JWT_TOKEN=$(<"$JWT_TOKEN_FILE")
else
  echo "JWT token file not found: $JWT_TOKEN_FILE" >&2
  echo "Create it with: mkdir -p \"$(dirname "$JWT_TOKEN_FILE")\"; chmod 700 \"$(dirname "$JWT_TOKEN_FILE")\"; printf '%s' '<jwt>' > \"$JWT_TOKEN_FILE\"; chmod 600 \"$JWT_TOKEN_FILE\"" >&2
  usage >&2
  exit 2
fi

JWT_TOKEN="${JWT_TOKEN//$'\r'/}"
JWT_TOKEN="${JWT_TOKEN//$'\n'/}"
JWT_TOKEN="${JWT_TOKEN#"${JWT_TOKEN%%[![:space:]]*}"}"
JWT_TOKEN="${JWT_TOKEN%"${JWT_TOKEN##*[![:space:]]}"}"

if [[ -z "$JWT_TOKEN" ]]; then
  echo "The JWT token is empty." >&2
  exit 2
fi

API_URL="${API_URL:-https://shri.livegentechnologies.com}"
API_URL="${API_URL%/}"
CURL_INSECURE="${CURL_INSECURE:-1}"
POLL_INTERVAL_SECONDS="${POLL_INTERVAL_SECONDS:-5}"
MAX_WAIT_SECONDS="${MAX_WAIT_SECONDS:-14400}"

if ! [[ "$POLL_INTERVAL_SECONDS" =~ ^[0-9]+$ ]] ||
   ! [[ "$MAX_WAIT_SECONDS" =~ ^[0-9]+$ ]] ||
   (( POLL_INTERVAL_SECONDS < 1 || MAX_WAIT_SECONDS < 1 ));
then
  echo "POLL_INTERVAL_SECONDS and MAX_WAIT_SECONDS must be positive integers." >&2
  exit 2
fi

POLL_INTERVAL_SECONDS=$((10#$POLL_INTERVAL_SECONDS))
MAX_WAIT_SECONDS=$((10#$MAX_WAIT_SECONDS))

for command_name in curl python3; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Required command not found: $command_name" >&2
    exit 2
  fi
done

temporary_directory=$(mktemp -d)
curl_config="${temporary_directory}/curl.conf"
response_file="${temporary_directory}/response.json"
status_file="${temporary_directory}/status.json"

cleanup() {
  rm -rf -- "$temporary_directory"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

chmod 0700 "$temporary_directory"
printf 'header = "Authorization: Bearer %s"\n' "$JWT_TOKEN" > "$curl_config"
chmod 0600 "$curl_config"

curl_options=(--silent --show-error --location --config "$curl_config")
if [[ "$CURL_INSECURE" == "1" ]]; then
  curl_options+=(--insecure)
fi

http_code=$(
  curl "${curl_options[@]}" \
    --request POST \
    --output "$response_file" \
    --write-out '%{http_code}' \
    "$API_URL/api/AIFormTrainer/build-all"
)

case "$http_code" in
  202)
    echo "Automatic AI form trainer started."
    ;;
  409)
    echo "Automatic AI form trainer is already running."
    ;;
  *)
    echo "Could not start automatic AI form trainer (HTTP $http_code)." >&2
    if [[ -s "$response_file" ]]; then
      cat "$response_file" >&2
      echo >&2
    fi
    exit 1
    ;;
esac

start_time=$(date +%s)

while true; do
  http_code=$(
    curl "${curl_options[@]}" \
      --request GET \
      --output "$status_file" \
      --write-out '%{http_code}' \
      "$API_URL/api/AIFormTrainer/automation-status"
  )

  if [[ "$http_code" != "200" ]]; then
    echo "Could not read automatic AI form trainer status (HTTP $http_code)." >&2
    if [[ -s "$status_file" ]]; then
      cat "$status_file" >&2
      echo >&2
    fi
    exit 1
  fi

  if ! python3 -m json.tool "$status_file" >/dev/null; then
    echo "The automation status endpoint returned invalid JSON." >&2
    exit 1
  fi

  status_summary=$(
    python3 - "$status_file" <<'PY'
import json
import sys

with open(sys.argv[1], encoding="utf-8") as status_file:
    status = json.load(status_file)

completed = int(status.get("completedPrompts", 0))
failed = int(status.get("failedPrompts", 0))
total = int(status.get("totalPrompts", 0))
current = status.get("currentPromptId") or "-"
running = bool(status.get("isRunning"))
finished = bool(status.get("isCompleted"))
print(f"{completed}|{failed}|{total}|{current}|{int(running)}|{int(finished)}")
PY
  )

  IFS='|' read -r completed failed total current running finished <<< "$status_summary"
  echo "Progress: ${completed}/${total} completed, ${failed} failed, current=${current}"

  if [[ "$finished" == "1" ]]; then
    echo
    echo "Final automation status:"
    python3 -m json.tool "$status_file"

    if (( failed > 0 )); then
      echo "Automatic AI form trainer completed with ${failed} failed prompt(s)." >&2
      exit 1
    fi

    if (( completed != total || total == 0 ));
    then
      echo "Automatic AI form trainer did not complete every prompt." >&2
      exit 1
    fi

    echo "Automatic AI form trainer completed successfully."
    exit 0
  fi

  elapsed=$(( $(date +%s) - start_time ))
  if (( elapsed >= MAX_WAIT_SECONDS ));
  then
    echo "Timed out waiting for automatic AI form trainer." >&2
    exit 1
  fi

  sleep "$POLL_INTERVAL_SECONDS"
done
