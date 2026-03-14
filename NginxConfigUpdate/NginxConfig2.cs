namespace LiveGenFormEngineServer.NginxConfigUpdate
{
    public class NginxConfig2
    {
        public static string secondPart = @"
                                       
            }  # Closing previous server/config block (if any)

	# ------------------------------------
    # HTTP SERVER (port 80) — Redirect to HTTPS:443
    # ------------------------------------
    server {
        listen       80;
        server_name  livegenformengine.com www.livegenformengine.com;

        return 301 https://$host$request_uri;
    }
	# ------------------------------------
    # HTTPS SERVER (port 443)
    # ------------------------------------
    server {
        listen 443 ssl;
        http2 on;
        server_name livegenformengine.com www.livegenformengine.com;

        ssl_certificate     ""F:/LiveGenFormEngineServer/nginx-1.29.1/certs/livegenformengine.com-chain.pem"";
        ssl_certificate_key ""F:/LiveGenFormEngineServer/nginx-1.29.1/certs/livegenformengine.com-key.pem"";

        ssl_session_cache    shared:SSL:10m;
        ssl_session_timeout  10m;
        ssl_protocols        TLSv1.2 TLSv1.3;
        ssl_ciphers          HIGH:!aNULL:!MD5;
        ssl_prefer_server_ciphers on;

        root   F:/LiveGenFormEngineServer/nginx-1.29.1/html/ClientApplicationV3/browser/;
        index  index.html index.htm;

        location /api/ {
            set $cors_origin """";
            if ($http_origin ~* ""^https://(www\\.)?livegenformengine\\.com$"") {
                set $cors_origin $http_origin;
            }
            proxy_pass         https://dotnet_api;
            proxy_ssl_verify   off;
            proxy_http_version 1.1;
            client_max_body_size 1000M;
            client_body_buffer_size 100M;
            proxy_request_buffering off;
            proxy_buffering off;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection ""keep-alive"";
            proxy_set_header Host $host;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_set_header Authorization $http_authorization;
            proxy_pass_header Authorization;
            add_header Access-Control-Allow-Origin $cors_origin always;
            add_header Access-Control-Allow-Methods ""GET, POST, PUT, DELETE, OPTIONS"" always;
            add_header Access-Control-Allow-Headers ""Origin, X-Requested-With, Content-Type, Accept, Authorization"" always;
            add_header Access-Control-Allow-Credentials ""true"" always;

            if ($request_method = OPTIONS) {
                add_header Access-Control-Allow-Origin $cors_origin;
                add_header Access-Control-Allow-Methods ""GET, POST, PUT, DELETE, OPTIONS"";
                add_header Access-Control-Allow-Headers ""Origin, X-Requested-With, Content-Type, Accept, Authorization"";
                add_header Access-Control-Allow-Credentials ""true"";
                add_header Content-Length 0;
                add_header Content-Type text/plain;
                return 204;
            }

            error_page 502 503 504 /api-fallback.html;
        }

        location = /api-fallback.html {
            root F:/LiveGenFormEngineServer/nginx-1.29.1/html/ClientApplicationV3/browser/;
            internal;
        }

        location / {
            try_files $uri $uri/ /index.html;
        }

        error_page 500 502 503 504 /50x.html;
        location = /50x.html {
            root ""F:/LiveGenFormEngineServer/nginx-1.29.1/html/ClientApplicationV3/browser/"";
        }
    }
	
	# ------------------------------------
    # OPTIONAL SECONDARY HTTPS SERVER (port 7443) HTTPS Server (Angular + .NET API)
    # ------------------------------------
    server {
        listen 7443 ssl;
        http2 on;
        server_name  livegenformengine.com www.livegenformengine.com;

        ssl_certificate     ""F:/LiveGenFormEngineServer/nginx-1.29.1/certs/livegenformengine.com-chain.pem"";
        ssl_certificate_key ""F:/LiveGenFormEngineServer/nginx-1.29.1/certs/livegenformengine.com-key.pem"";

        ssl_session_cache    shared:SSL:10m;
        ssl_session_timeout  10m;
        ssl_protocols        TLSv1.2 TLSv1.3;
        ssl_ciphers          HIGH:!aNULL:!MD5;
        ssl_prefer_server_ciphers on;

        # -------------------------
        # Angular Frontend
        # -------------------------
        root   F:/LiveGenFormEngineServer/nginx-1.29.1/html/ClientApplicationV3/browser/;  # Angular build output (dist/browser)
        index  index.html;                                                                # Default index file

        # -------------------------
        # Proxy .NET API (CORS, JWT, Uploads)
        # -------------------------
        location /api/ {
            set $cors_origin """";
            if ($http_origin ~* ""^https://(www\\.)?livegenformengine\\.com$"") {
                set $cors_origin $http_origin;
            }
            proxy_pass         https://dotnet_api;   # Forward all /api requests to the backend API (upstream dotnet_api)
            proxy_ssl_verify   off;                  # Disable SSL certificate verification (useful for self-signed certs)
            proxy_http_version 1.1;                  # Use HTTP/1.1 for upstream (supports keep-alive & WebSockets)

            # Upload handling
            client_max_body_size 100M;               # Allow uploads up to 100 MB
            client_body_buffer_size 10M;             # Allocate 10 MB buffer for request body
            proxy_request_buffering off;             # Disable request buffering (send request body immediately)
            proxy_buffering off;                     # Disable response buffering (stream API responses directly)

            # Forward important headers to backend
            proxy_set_header Upgrade $http_upgrade;  # Support WebSockets
            proxy_set_header Connection ""keep-alive""; # Persistent connection
            proxy_set_header Host $host;             # Preserve original Host header
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;  # Pass client IP
            proxy_set_header X-Forwarded-Proto $scheme;                   # Pass request scheme (http/https)
            proxy_set_header Authorization $http_authorization;           # Forward JWT/Authorization header
            proxy_pass_header Authorization;                              # Pass Authorization header back to client

            # -------------------------
            # CORS Headers for Angular
            # -------------------------
            #add_header Access-Control-Allow-Origin ""https://localhost:7443"" always;  # Allow frontend origin
            add_header Access-Control-Allow-Origin $cors_origin always;
            add_header Access-Control-Allow-Methods ""GET, POST, PUT, DELETE, OPTIONS"" always; # Allowed methods
            add_header Access-Control-Allow-Headers ""Origin, X-Requested-With, Content-Type, Accept, Authorization"" always; # Allowed headers
            add_header Access-Control-Allow-Credentials ""true"" always;   # Allow credentials (cookies, auth headers)

            # Handle preflight OPTIONS requests (CORS)
            if ($request_method = OPTIONS) {
                #add_header Access-Control-Allow-Origin ""https://localhost:7443"";   # Allow frontend origin
                add_header Access-Control-Allow-Origin $cors_origin;   # Allow frontend origin
                add_header Access-Control-Allow-Methods ""GET, POST, PUT, DELETE, OPTIONS""; # Allowed methods
                add_header Access-Control-Allow-Headers ""Origin, X-Requested-With, Content-Type, Accept, Authorization""; # Allowed headers
                add_header Access-Control-Allow-Credentials ""true"";    # Allow credentials
                add_header Content-Length 0;                          # No content in response
                add_header Content-Type text/plain;                   # Plain text response
                return 204;                                           # Respond with 204 No Content
            }

            # API error fallback page if backend is down
            error_page 502 503 504 /api-fallback.html;  # Serve fallback page for API errors
        }

        # Serve API fallback page if backend is unavailable
        location = /api-fallback.html {
            root F:/LiveGenFormEngineServer/nginx-1.29.1/html/ClientApplicationV3/browser/;  # Path to fallback HTML file
            internal;  # Prevent direct access; only served via error_page directive
        }

        # -------------------------
        # Angular SPA Fallback
        # -------------------------
        location / {
            try_files $uri $uri/ /index.html;  # For Angular routing: if file not found, load index.html
        }
    }
    
    # -------------------------
    # HTTP to HTTPS Redirect
    # -------------------------
    server {
        listen 7070;             # Listen for HTTP requests on port 7070
        server_name localhost;   # Hostname
    
        # Redirect all HTTP requests to HTTPS version
        return 301 https://$host:7443$request_uri;  # Permanent redirect to HTTPS with same host/URI
    }
}";
    }
}
