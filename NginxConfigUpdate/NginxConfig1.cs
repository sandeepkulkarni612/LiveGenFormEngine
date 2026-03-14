namespace LiveGenFormEngineServer.NginxConfigUpdate
{
    public class NginxConfig1
    {
        public static string firstPart = @"

# -------------------------
# Worker Processes
# -------------------------
worker_processes auto;   # Automatically set the number of worker processes
                         # Nginx will match the number of available CPU cores
                         # Example: 8-core CPU → 8 worker processes

# -------------------------
# Events Block
# -------------------------
events {
    worker_connections 1024;   # Max simultaneous connections per worker process
                               # Total max = worker_processes × worker_connections
                               # Example: 8 workers × 1024 = 8192 concurrent connections
}

# -------------------------
# HTTP Block (Main Configuration)
# -------------------------
http {
    include       mime.types;                 # Load MIME type definitions (maps file extensions to MIME types)
    default_type  application/octet-stream;   # Default type if file extension is unknown (binary stream)

    sendfile on;                # Enable zero-copy file transfer for efficiency
    keepalive_timeout 65;       # Keep idle connections alive for 65 seconds before closing

    # -------------------------
    # Global Upload Settings
    # -------------------------
    client_max_body_size 100M;      # Maximum upload size allowed (100 MB)
    client_body_buffer_size 10M;    # Buffer size allocated for client request body
    proxy_request_buffering off;    # Disable buffering of client request bodies (send immediately to backend)
    proxy_buffering off;            # Disable proxy response buffering (useful for APIs/real-time apps)

    # -------------------------
    # Load Balancer for .NET API
    # -------------------------
    upstream dotnet_api {
        # Multiple backend servers can be defined here
        ";
    }
}
