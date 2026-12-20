#!/usr/bin/env bash

set -Eeuo pipefail

mode=$1
env_file=$2
db_name=$3
client_id=$4
database_script=$5
verify_script=$6
state_file=$7
backup_path=$8
workspace=$9
start_port=${10}
instance_count=${11}
postdeploy_script=${12:-}
service_id=${13:-$client_id}

if [[ ! "$service_id" =~ ^[a-z0-9]+$ ]]; then
  echo "The service ID is invalid." >&2
  exit 1
fi

env_file_name=${env_file##*/}
if [[ "$env_file_name" != *.env ]]; then
  echo "The client environment file must have a .env filename to derive client_code." >&2
  exit 1
fi
client_code=${env_file_name%.env}
if [[ ! "$client_code" =~ ^[[:alnum:]]{1,4}$ ]]; then
  echo "The environment filename must start with a 1-4 character alphanumeric client code." >&2
  exit 1
fi
client_code=${client_code^^}

connection_string() {
  local connection
  connection=$(/usr/bin/awk -F= '
    /^ConnectionStrings__DefaultConnection=/ {
      sub(/^[^=]*=/, "")
      print
    }
  ' "$env_file")
  connection=${connection#\"}
  connection=${connection%\"}
  if [ -z "$connection" ]; then
    echo "The client environment file does not define ConnectionStrings__DefaultConnection." >&2
    exit 1
  fi
  connection=$(printf '%s\n' "$connection" |
    /usr/bin/sed -E \
      -e 's/(^|;)[[:space:]]*[Hh][Oo][Ss][Tt][[:space:]]*=/\1host=/g' \
      -e 's/(^|;)[[:space:]]*[Pp][Oo][Rr][Tt][[:space:]]*=/\1port=/g' \
      -e 's/(^|;)[[:space:]]*([Dd][Aa][Tt][Aa][Bb][Aa][Ss][Ee]|[Ii][Nn][Ii][Tt][Ii][Aa][Ll][[:space:]]+[Cc][Aa][Tt][Aa][Ll][Oo][Gg])[[:space:]]*=/\1dbname=/g' \
      -e 's/(^|;)[[:space:]]*([Uu][Ss][Ee][Rr][Nn][Aa][Mm][Ee]|[Uu][Ss][Ee][Rr][[:space:]]*[Ii][Dd])[[:space:]]*=/\1user=/g' \
      -e 's/(^|;)[[:space:]]*([Pp][Aa][Ss][Ss][Ww][Oo][Rr][Dd]|[Pp][Ww][Dd])[[:space:]]*=/\1password=/g' \
      -e 's/(^|;)[[:space:]]*[Ss][Ss][Ll][[:space:]]+[Mm][Oo][Dd][Ee][[:space:]]*=/\1sslmode=/g' \
      -e 's/sslmode=[Dd][Ii][Ss][Aa][Bb][Ll][Ee]/sslmode=disable/g' \
      -e 's/sslmode=[Aa][Ll][Ll][Oo][Ww]/sslmode=allow/g' \
      -e 's/sslmode=[Pp][Rr][Ee][Ff][Ee][Rr]/sslmode=prefer/g' \
      -e 's/sslmode=[Rr][Ee][Qq][Uu][Ii][Rr][Ee]/sslmode=require/g' \
      -e 's/sslmode=[Vv][Ee][Rr][Ii][Ff][Yy][[:space:]_-]*[Cc][Aa]/sslmode=verify-ca/g' \
      -e 's/sslmode=[Vv][Ee][Rr][Ii][Ff][Yy][[:space:]_-]*[Ff][Uu][Ll][Ll]/sslmode=verify-full/g' \
      -e 's/(^|;)[[:space:]]*[Tt][Ii][Mm][Ee][Oo][Uu][Tt][[:space:]]*=/\1connect_timeout=/g' \
      -e 's/(^|;)[[:space:]]*[Aa][Pp][Pp][Ll][Ii][Cc][Aa][Tt][Ii][Oo][Nn][[:space:]]+[Nn][Aa][Mm][Ee][[:space:]]*=/\1application_name=/g' \
      -e ':remove_npgsql_options' \
      -e 's/(^|;)[[:space:]]*(Pooling|Min[[:space:]]+Pool[[:space:]]+Size|Max[[:space:]]+Pool[[:space:]]+Size|Minimum[[:space:]]+Pool[[:space:]]+Size|Maximum[[:space:]]+Pool[[:space:]]+Size|Connection[[:space:]]+Lifetime|Connection[[:space:]]+Idle[[:space:]]+Lifetime|Connection[[:space:]]+Pruning[[:space:]]+Interval|No[[:space:]]+Reset[[:space:]]+On[[:space:]]+Close|Command[[:space:]]+Timeout|Cancellation[[:space:]]+Timeout|Internal[[:space:]]+Command[[:space:]]+Timeout|Include[[:space:]]+Error[[:space:]]+Detail|Persist[[:space:]]+Security[[:space:]]+Info|Max[[:space:]]+Auto[[:space:]]+Prepare|Auto[[:space:]]+Prepare[[:space:]]+Min[[:space:]]+Usages|Multiplexing|Enlist|Keepalive|TCP[[:space:]]+Keepalive|Read[[:space:]]+Buffer[[:space:]]+Size|Write[[:space:]]+Buffer[[:space:]]+Size|Socket[[:space:]]+Receive[[:space:]]+Buffer[[:space:]]+Size|Socket[[:space:]]+Send[[:space:]]+Buffer[[:space:]]+Size)[[:space:]]*=[^;]*([;]|$)/\1/Ig' \
      -e 't remove_npgsql_options')
  if ! /usr/bin/grep -Eq "(^|;)dbname=${db_name}(;|$)" <<< "$connection"; then
    echo "The client database connection does not point to $db_name." >&2
    exit 1
  fi
  connection=${connection//;/ }
  printf '%s' "$connection"
}

resolve_sql_file() {
  local relative_path=$1
  local resolved dbscripts_root
  if [ -z "$relative_path" ]; then
    echo "A database SQL file is required." >&2
    exit 1
  fi
  if [[ ! "$relative_path" =~ ^DBScripts/[A-Za-z0-9._/-]+[.]sql$ ]]; then
    echo "Database SQL files must be relative paths under DBScripts." >&2
    exit 1
  fi
  resolved=$(/usr/bin/realpath -m "$workspace/$relative_path")
  dbscripts_root=$(/usr/bin/realpath -m "$workspace/DBScripts")
  if [[ "$resolved" != "$dbscripts_root/"* ]] || [ ! -f "$resolved" ]; then
    echo "The database SQL file does not exist under DBScripts." >&2
    exit 1
  fi
  printf '%s' "$resolved"
}

validate_inputs() {
  local sql_file
  if [ ! -f "$env_file" ]; then
    echo "The client environment file is missing." >&2
    exit 1
  fi
  if [[ ! "$db_name" =~ ^[a-z][a-z0-9_]*$ ]] ||
     [[ ! "$client_id" =~ ^[a-z0-9]+$ ]]; then
    echo "The database name or client ID is invalid." >&2
    exit 1
  fi

  connection_string >/dev/null

  if [ -n "$database_script" ]; then
    sql_file=$(resolve_sql_file "$database_script")
    validate_transaction "$sql_file"
  fi
  if [ -n "$postdeploy_script" ]; then
    sql_file=$(resolve_sql_file "$postdeploy_script")
    validate_transaction "$sql_file"
  fi
  if { [ -n "$database_script" ] || [ -n "$postdeploy_script" ]; } &&
     [ -z "$verify_script" ]; then
    echo "A database verification SQL file is required for database changes." >&2
    exit 1
  fi
  if [ -z "$database_script" ] && [ -z "$postdeploy_script" ] &&
     [ -n "$verify_script" ]; then
    echo "A database change SQL file is required when verification is supplied." >&2
    exit 1
  fi
  if [ -n "$verify_script" ]; then
    resolve_sql_file "$verify_script" >/dev/null
  fi
}

validate_transaction() {
  local sql_file=$1
  if ! /usr/bin/grep -Eq '^[[:space:]]*BEGIN([[:space:]]+TRANSACTION)?;' "$sql_file" ||
     ! /usr/bin/grep -Eq '^[[:space:]]*COMMIT;' "$sql_file"; then
    echo "The database change SQL must contain BEGIN and COMMIT." >&2
    exit 1
  fi
}

connectivity() {
  local connection current_database
  if ! command -v psql >/dev/null; then
    echo "psql is required for database connectivity validation." >&2
    exit 1
  fi
  connection=$(connection_string)
  current_database=$(psql --set=ON_ERROR_STOP=1 --tuples-only --no-align \
    --dbname="$connection" --command='SELECT current_database();')
  if [ "$current_database" != "$db_name" ]; then
    echo "Connected database does not match the selected deployment database." >&2
    exit 1
  fi
}

read_backup_path() {
  local backup
  if [ ! -f "$state_file" ]; then
    return 1
  fi
  backup=$(/usr/bin/cat "$state_file")
  if [ "$backup" != "$backup_path" ] ||
     [[ "$backup" != *"livegen-database-backup-${client_id}-"*".dump" ]]; then
    echo "Invalid database backup path." >&2
    exit 1
  fi
  printf '%s' "$backup"
}

mark_database_changed() {
  printf '%s\n' "$backup_path" > "${state_file}.changed"
}

create_backup() {
  local connection temporary_backup temporary_state
  if ! command -v pg_dump >/dev/null || ! command -v pg_restore >/dev/null; then
    echo "pg_dump and pg_restore are required for database backups." >&2
    exit 1
  fi
  connection=$(connection_string)
  if [ -e "$backup_path" ] || [ -L "$backup_path" ] ||
     [ -e "$state_file" ] || [ -L "$state_file" ]; then
    echo "A database backup path already exists for this run." >&2
    exit 1
  fi
  temporary_backup="${backup_path}.tmp"
  temporary_state="${state_file}.tmp"
  trap 'rm -f -- "$temporary_backup" "$temporary_state"' EXIT
  pg_dump --format=custom --no-owner --no-privileges \
    --dbname="$connection" --file="$temporary_backup"
  pg_restore --list "$temporary_backup" >/dev/null
  /usr/bin/mv -- "$temporary_backup" "$backup_path"
  printf '%s\n' "$backup_path" > "$temporary_state"
  /usr/bin/mv -- "$temporary_state" "$state_file"
  trap - EXIT
}

predeploy() {
  local connection sql_file backup
  if ! command -v psql >/dev/null; then
    echo "psql is required for database deployment." >&2
    exit 1
  fi
  connection=$(connection_string)
  if ! backup=$(read_backup_path) || [ ! -f "$backup" ]; then
    echo "A completed database backup is required before database changes." >&2
    exit 1
  fi
  if [ -n "$database_script" ]; then
    sql_file=$(resolve_sql_file "$database_script")
    validate_transaction "$sql_file"
  fi

  if [ -n "$database_script" ]; then
    psql --set=ON_ERROR_STOP=1 \
      --set=client_code="$client_code" \
      --set=db_name="$db_name" \
      --dbname="$connection" \
      --file="$sql_file"
    mark_database_changed
  fi
}

postdeploy() {
  local connection sql_file backup
  if [ -z "$postdeploy_script" ]; then
    echo "A post-deployment database SQL file is required." >&2
    exit 1
  fi
  if ! command -v psql >/dev/null; then
    echo "psql is required for post-deployment database changes." >&2
    exit 1
  fi
  connection=$(connection_string)
  if ! backup=$(read_backup_path) || [ ! -f "$backup" ]; then
    echo "A completed database backup is required before database changes." >&2
    exit 1
  fi
  sql_file=$(resolve_sql_file "$postdeploy_script")
  validate_transaction "$sql_file"
  psql --set=ON_ERROR_STOP=1 \
    --set=client_code="$client_code" \
    --set=db_name="$db_name" \
    --dbname="$connection" \
    --file="$sql_file"
  mark_database_changed

  for ((index = 0; index < instance_count; index++)); do
    port=$((start_port + index))
    service="livegen-${service_id}-${port}.service"
    systemctl restart "$service"
    healthy=false
    for ((attempt = 0; attempt < 30; attempt++)); do
      if systemctl is-active --quiet "$service" &&
         curl --noproxy '*' --fail --silent --show-error \
           --connect-timeout 2 --max-time 3 \
           -H 'X-Forwarded-Proto: https' "http://127.0.0.1:$port/health" |
           /usr/bin/grep -Eq '"[Ss]tatus"[[:space:]]*:[[:space:]]*"Healthy"'; then
        healthy=true
        break
      fi
      sleep 2
    done
    if [ "$healthy" != true ]; then
      echo "Client API $service did not become healthy after the database settings update." >&2
      exit 1
    fi
  done
}

verify() {
  local connection sql_file
  if ! command -v psql >/dev/null; then
    echo "psql is required for database verification." >&2
    exit 1
  fi
  connection=$(connection_string)
  sql_file=$(resolve_sql_file "$verify_script")
  psql --set=ON_ERROR_STOP=1 \
    --set=client_code="$client_code" \
    --set=db_name="$db_name" \
    --dbname="$connection" \
    --file="$sql_file"
}

restore() {
  local restart_services=$1
  local connection backup
  if ! command -v psql >/dev/null || ! command -v pg_restore >/dev/null; then
    echo "psql and pg_restore are required for database rollback." >&2
    exit 1
  fi
  if ! backup=$(read_backup_path); then
    echo "No database backup was created."
    return 0
  fi
  if [ ! -f "$backup" ]; then
    echo "The database backup file is missing." >&2
    exit 1
  fi
  pg_restore --list "$backup" >/dev/null
  connection=$(connection_string)

  if [ "$restart_services" = true ]; then
    for ((index = 0; index < instance_count; index++)); do
      port=$((start_port + index))
      systemctl stop "livegen-${service_id}-${port}.service"
    done
  fi

  psql --set=ON_ERROR_STOP=1 --dbname="$connection" --command="
    SELECT pg_terminate_backend(pid)
    FROM pg_stat_activity
    WHERE datname = current_database() AND pid <> pg_backend_pid();
  "
  pg_restore --clean --if-exists --exit-on-error --no-owner --no-privileges \
    --dbname="$connection" "$backup"

  if [ "$restart_services" = true ]; then
    for ((index = 0; index < instance_count; index++)); do
      port=$((start_port + index))
      service="livegen-${service_id}-${port}.service"
      if systemctl list-unit-files --type=service --no-legend |
         /usr/bin/grep -Fq "$service"; then
        systemctl restart "$service"
      fi
    done
  fi
}

verify_backup() {
  local backup
  if ! command -v pg_restore >/dev/null; then
    echo "pg_restore is required to validate the database backup." >&2
    exit 1
  fi
  if ! backup=$(read_backup_path) || [ ! -f "$backup" ]; then
    echo "A completed database backup is required." >&2
    exit 1
  fi
  pg_restore --list "$backup" >/dev/null
}

verify_rollback() {
  local connection current_database backup
  if ! command -v psql >/dev/null || ! command -v pg_restore >/dev/null; then
    echo "psql and pg_restore are required to verify database rollback." >&2
    exit 1
  fi
  if ! backup=$(read_backup_path) || [ ! -f "$backup" ]; then
    echo "The database backup required for rollback verification is missing." >&2
    exit 1
  fi
  pg_restore --list "$backup" >/dev/null
  connection=$(connection_string)
  current_database=$(psql --set=ON_ERROR_STOP=1 --tuples-only --no-align \
    --dbname="$connection" --command='SELECT current_database();')
  if [ "$current_database" != "$db_name" ]; then
    echo "Database rollback verification connected to the wrong database." >&2
    exit 1
  fi
}

cleanup() {
  local backup
  if ! backup=$(read_backup_path); then
    return 0
  fi
  /usr/bin/rm -f -- "$backup" "$state_file" "${state_file}.changed"
}

case "$mode" in
  validate) validate_inputs ;;
  connectivity) connectivity ;;
  backup) create_backup ;;
  verify-backup) verify_backup ;;
  pre) predeploy ;;
  post) postdeploy ;;
  verify) verify ;;
  restore) restore true ;;
  restore-paused) restore false ;;
  verify-rollback) verify_rollback ;;
  cleanup) cleanup ;;
  *) echo "Unknown database deployment mode: $mode" >&2; exit 2 ;;
esac
