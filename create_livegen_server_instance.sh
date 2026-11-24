#!/usr/bin/env bash

set -Eeuo pipefail

readonly PRODUCTION_PORT_MIN=7257
readonly PRODUCTION_PORT_MAX=7267
readonly MAX_INSTANCE_COUNT=11
readonly APP_DIR="/var/www/livegen_demo_prod"
readonly DLL_PATH="${APP_DIR}/LiveGenFormEngineServer.dll"
readonly ENV_FILE="/etc/livegen/prod.env"
readonly NGINX_CONF="/etc/nginx/nginx.conf"
readonly CLOUD_STORAGE_PATH="/mnt/CloudStorage/DB_Files"

usage() {
    echo "Usage: sudo bash create_livegen_server_instance.sh <instance_count> [start_port]" >&2
    echo "instance_count must be between 1 and ${MAX_INSTANCE_COUNT}." >&2
    echo "start_port must be between ${PRODUCTION_PORT_MIN} and ${PRODUCTION_PORT_MAX} (default: ${PRODUCTION_PORT_MIN})." >&2
}

if [[ $# -lt 1 || $# -gt 2 || ! "$1" =~ ^[0-9]{1,2}$ ]]; then
    usage
    exit 1
fi

instance_count=$((10#$1))
if (( instance_count < 1 || instance_count > MAX_INSTANCE_COUNT )); then
    usage
    exit 1
fi

start_port=${2:-$PRODUCTION_PORT_MIN}
if [[ ! "$start_port" =~ ^[0-9]{4}$ ]]; then
    usage
    exit 1
fi
start_port=$((10#$start_port))
last_port=$((start_port + instance_count - 1))
if (( start_port < PRODUCTION_PORT_MIN || last_port > PRODUCTION_PORT_MAX )); then
    echo "The requested production instance ports must remain within ${PRODUCTION_PORT_MIN}-${PRODUCTION_PORT_MAX}." >&2
    exit 1
fi

if (( EUID != 0 )); then
    echo "Run this script as root (for example: sudo bash $0 $instance_count $start_port)." >&2
    exit 1
fi

for command_name in awk cat chmod chown grep install mktemp mv nginx rm systemctl; do
    if ! command -v "$command_name" >/dev/null 2>&1; then
        echo "Required command not found: $command_name" >&2
        exit 1
    fi
done

if [[ ! -r "$ENV_FILE" ]]; then
    echo "Required production environment file is missing or unreadable: $ENV_FILE" >&2
    echo "Create it with the production settings before running this script." >&2
    exit 1
fi

if [[ ! -f "$DLL_PATH" || ! -f "${APP_DIR}/wwwroot/index.html" ]]; then
    echo "Production API or frontend files are missing from $APP_DIR." >&2
    exit 1
fi

if [[ ! -f "$NGINX_CONF" ]]; then
    echo "Nginx configuration not found: $NGINX_CONF" >&2
    exit 1
fi

if ! grep -Fq "root ${APP_DIR}/wwwroot;" "$NGINX_CONF"; then
    echo "Production Nginx root must be set to ${APP_DIR}/wwwroot in $NGINX_CONF." >&2
    exit 1
fi

echo "Configuring ${instance_count} production API instances starting at port ${start_port}."

for directory in \
    "$CLOUD_STORAGE_PATH" \
    "${CLOUD_STORAGE_PATH}/uploaded_files" \
    "${CLOUD_STORAGE_PATH}/report_files" \
    "${CLOUD_STORAGE_PATH}/shared_files" \
    "${CLOUD_STORAGE_PATH}/cloud_file_server" \
    "${CLOUD_STORAGE_PATH}/client_icons" \
    "${CLOUD_STORAGE_PATH}/temp_files"; do
    install -d -o www-data -g www-data -m 0750 "$directory"
done

for ((port = PRODUCTION_PORT_MIN; port <= PRODUCTION_PORT_MAX; port++)); do
    service_name="livegen${port}.service"
    service_file="/etc/systemd/system/${service_name}"

    if (( port < start_port || port > last_port )); then
        if [[ -f "$service_file" ]]; then
            systemctl disable --now "$service_name"
            rm -f -- "$service_file"
        fi
        continue
    fi

    cat > "$service_file" <<EOF
[Unit]
Description=LiveGen Production API ${port}
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${APP_DIR}
ExecStart=/usr/bin/dotnet ${DLL_PATH} --urls=http://127.0.0.1:${port}
Restart=always
RestartSec=5
KillSignal=SIGINT
TimeoutStopSec=20
SyslogIdentifier=${service_name%.service}
User=www-data
Group=www-data
EnvironmentFile=${ENV_FILE}
Environment=ASPNETCORE_ENVIRONMENT=Production
Environment=ASPNETCORE_URLS=http://127.0.0.1:${port}
Environment=DOTNET_PRINT_TELEMETRY_MESSAGE=false
Environment="LiveGenAI__BaseUrl=http://127.0.0.1:11434/v1"
Environment="LiveGenAI__Model=qwen3-coder:30b"
Environment=CLOUD_STORAGE_PATH=${CLOUD_STORAGE_PATH}
Environment=TMPDIR=/tmp
Environment=TEMP=/tmp
Environment=TMP=/tmp
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

    chmod 0644 "$service_file"
done

systemctl daemon-reload

for ((index = 0; index < instance_count; index++)); do
    port=$((start_port + index))
    service_name="livegen${port}.service"
    systemctl enable "$service_name"
    systemctl restart "$service_name"
    systemctl is-active --quiet "$service_name" || {
        echo "Production API service failed to start: $service_name" >&2
        exit 1
    }
done

temporary_nginx_conf=$(mktemp "${NGINX_CONF}.XXXXXX")
cleanup() {
    rm -f -- "$temporary_nginx_conf"
}
trap cleanup EXIT

if ! awk -v start_port="$start_port" -v instance_count="$instance_count" '
    /^[[:space:]]*upstream[[:space:]]+livegen_prd_api[[:space:]]*\{/ {
        if (found) {
            duplicate = 1
            exit 2
        }
        found = 1
        in_upstream = 1
        print
        for (i = 0; i < instance_count; i++) {
            printf "        server 127.0.0.1:%d max_fails=3 fail_timeout=30s;\n", start_port + i
        }
        next
    }
    in_upstream && /^[[:space:]]*server[[:space:]]+/ {
        next
    }
    in_upstream && /^[[:space:]]*\}/ {
        in_upstream = 0
    }
    { print }
    END {
        if (duplicate) {
            exit 2
        }
        if (!found) {
            exit 3
        }
    }
' "$NGINX_CONF" > "$temporary_nginx_conf"; then
    echo "Could not safely update the livegen_prd_api upstream in $NGINX_CONF." >&2
    exit 1
fi

chmod --reference="$NGINX_CONF" "$temporary_nginx_conf"
chown --reference="$NGINX_CONF" "$temporary_nginx_conf"
nginx -t -c "$temporary_nginx_conf"
mv -f -- "$temporary_nginx_conf" "$NGINX_CONF"
systemctl reload nginx

echo "Production API instances and Nginx upstream updated successfully."
