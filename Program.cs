using LiveGenFormEngineServer.NginxConfigUpdate;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.Tokens;
using NSwag;
using NSwag.Generation.Processors.Security;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.IdentityModel.Tokens.Jwt;
using System.Text;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.Net.Http.Headers;
using System.IO.Compression;

var builder = WebApplication.CreateBuilder(args);
var allowWebSocketQueryToken = builder.Configuration.GetValue("Security:AllowWebSocketQueryStringToken", builder.Environment.IsDevelopment());

QuestPDF.Settings.EnableCaching = false;
JwtSecurityTokenHandler.DefaultMapInboundClaims = false;

const string LiveGenCorsPolicy = "LiveGenFrontend";

// -------------------------
// 1. Add Core Services
// -------------------------

// Allow large file uploads (video files etc.) — 500 MB
builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(o =>
{
    o.MultipartBodyLengthLimit = 500L * 1024 * 1024; // 500 MB
});
builder.WebHost.ConfigureKestrel(kestrel =>
{
    kestrel.Limits.MaxRequestBodySize = 500L * 1024 * 1024; // 500 MB
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer(); // For Swagger with minimal APIs
builder.Services.AddHttpContextAccessor();

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});


// -------------------------
// 2. Add CORS Support
// -------------------------
builder.Services.AddCors(options =>
{
    options.AddPolicy(LiveGenCorsPolicy, policy =>
    {
        policy.WithOrigins(
                "https://livegenformengine.com",
                "https://www.livegenformengine.com",
                "https://livegentechnologies.com",
                "https://www.livegentechnologies.com",
                "http://localhost:4200",
                "https://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

//builder.Services.AddCors(options =>

//options.AddPolicy("SecurePolicy", policy =>
//{

//    policy.WithOrigins(
//    "https://codingsonata.com",
//    "https://admin.codingsonata.com"

//    .WithMethods("GET", "POST", "PUT", "DELETE")
//    .WithHeaders("Content-Type", "Authorization");

//});

//});



// -------------------------
// 3. Configure Swagger / OpenAPI
// -------------------------

builder.Services.AddOpenApiDocument(options =>
{
    options.Title = "LiveGen Form Engine API";
    options.Version = "v1";
    options.Description = "API for LiveGen Form Engine Server with JWT Authentication";
    options.AddSecurity("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme. Enter 'Bearer' [space] and then your token in the text input below.",
        Type = OpenApiSecuritySchemeType.Http,
        In = OpenApiSecurityApiKeyLocation.Header,
        Name = "Authorization",
        Scheme = "Bearer",
        BearerFormat = "JWT"
    });
    options.OperationProcessors.Add(new AspNetCoreOperationSecurityScopeProcessor("Bearer"));
});

// -------------------------
// 4. Configure JWT Authentication
// -------------------------
//builder.Services.AddJwtAuthentication(builder.Configuration);
var sqlConnectionService = new SqlConnectionService(builder.Configuration);
var keyCaseConverter = new KeyCaseConverter();
var dataConversionHelper = new DataConversionHelper(keyCaseConverter);
var appSettingUtilityService = new AppSettingUtilityService(sqlConnectionService, dataConversionHelper);

var jwtIssuer = appSettingUtilityService.GetJwtIssuer();
var jwtAudience = appSettingUtilityService.GetJwtAudience();
var jwtSecretKey = appSettingUtilityService.GetJwtSecretKey();

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.SaveToken = true;
    options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtIssuer ?? throw new InvalidOperationException("JWT issuer not configured in DB AppSettings."),
        ValidAudience = jwtAudience ?? throw new InvalidOperationException("JWT audience not configured in DB AppSettings."),
        IssuerSigningKey = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(jwtSecretKey ?? throw new InvalidOperationException("JWT key not configured in DB AppSettings."))
        ),
        ClockSkew = TimeSpan.FromMinutes(5)
    };
});

// Find or create instances of SqlConnectionService and DataConversionHelper before calling AddJwtAuthentication
// Example (replace with your actual service resolution/creation logic):
//var sqlConnectionService = new SqlConnectionService(builder.Configuration); // or resolve from DI if registered
//var dataConversionHelper = new DataConversionHelper(); // or resolve from DI if registered

//builder.Services.AddJwtAuthentication(builder.Configuration, sqlConnectionService, dataConversionHelper);

// -------------------------
// 5. Add Authorization
// -------------------------
builder.Services.AddAuthorization();

// -------------------------
// 6. Add HTTP Client
// -------------------------
builder.Services.AddHttpClient();
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<BrotliCompressionProvider>();
    options.Providers.Add<GzipCompressionProvider>();
});
builder.Services.Configure<BrotliCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Optimal;
});
builder.Services.Configure<GzipCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Fastest;
});

// Register the Database Backup service
//builder.Services.AddHostedService<PowerShellBackupService>();

//builder.Services.AddHostedService<CronJobBackgroundService>();

builder.Services.AddSingleton<WebSocketService>();




// -------------------------
// 7. Register Custom Services
// -------------------------
RegisterServices.Register(builder.Services);

// -------------------------
// 8. Add Angular Hosted Service (Development only)
// -------------------------
var enableAngularDevServer = builder.Configuration.GetValue("AngularDevServer:Enabled", true);
if (builder.Environment.IsDevelopment() && enableAngularDevServer)
{
    builder.Services.AddHostedService<AngularHostedService>();
}

//builder.WebHost.UseUrls("http://localhost:7257;http://localhost:7258;http://localhost:7259");

// -------------------------
// 9. Build the App
// -------------------------
var app = builder.Build();

string? ResolveWebSocketJwtToken(HttpContext context)
{
    var authHeader = context.Request.Headers.Authorization.ToString();
    if (!string.IsNullOrWhiteSpace(authHeader) && authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
    {
        return authHeader.Substring("Bearer ".Length).Trim();
    }

    var wsProtocolHeader = context.Request.Headers["Sec-WebSocket-Protocol"].ToString();
    if (!string.IsNullOrWhiteSpace(wsProtocolHeader))
    {
        var protocols = wsProtocolHeader.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var bearerProtocol = protocols.FirstOrDefault(p => p.StartsWith("bearer.", StringComparison.OrdinalIgnoreCase));

        if (!string.IsNullOrWhiteSpace(bearerProtocol))
        {
            return bearerProtocol.Substring("bearer.".Length).Trim();
        }
    }

    if (allowWebSocketQueryToken)
    {
        var queryToken = context.Request.Query["token"].ToString();
        if (!string.IsNullOrWhiteSpace(queryToken))
        {
            return queryToken;
        }
    }

    return null;
}


//// Dictionary to track hits per port
var instanceHits = new ConcurrentDictionary<int, int>();

// Middleware: log port and hit count
app.Use(async (context, next) =>
{
    var port = context.Connection.LocalPort;
    var logger = context.RequestServices
                        .GetRequiredService<ILoggerFactory>()
                        .CreateLogger("PortLogger");

    var currentHits = instanceHits.AddOrUpdate(port, 1, (_, old) => old + 1);

    logger.LogInformation("Processing request on port: {Port}. Hit count: {HitCount}",
                          port, currentHits);

    await next();
});

// Instance info endpoint
app.MapGet("/api/instance-info", () =>
{
    var process = Process.GetCurrentProcess();

    // Return one record per port tracked in instanceHits
    var instances = instanceHits.Select((kv, i) => new
    {
        InstanceId = $"Server {i + 1}",
        Port = kv.Key,   // actual port number
        ProcessId = process.Id,
        Status = !process.HasExited ? "Running" : "Exited",
        UpTime = (!process.HasExited
                    ? (DateTime.UtcNow - process.StartTime.ToUniversalTime())
                    : TimeSpan.Zero).ToString(@"dd\.hh\:mm\:ss"),
        RequestHitCount = kv.Value,
        StartTimeUtc = !process.HasExited ? process.StartTime.ToUniversalTime() : (DateTime?)null,
        CurrentTimeUtc = DateTime.UtcNow
    }).ToList();

    return Results.Ok(instances);
})
.WithName("InstanceInfo")
.WithTags("Diagnostics");

app.UseWebSockets();

// ── Generic WebSocket endpoint (echo / broadcast) ──────────────────────────
app.Map("/ws", async (HttpContext context, WebSocketService wsService) =>
{
    if (context.WebSockets.IsWebSocketRequest)
    {
        var socket = await context.WebSockets.AcceptWebSocketAsync();
        var connectionId = wsService.AddSocket(socket);
        await wsService.HandleAsync(connectionId, socket);
    }
    else
    {
        context.Response.StatusCode = 400;
    }
});

// ── Notifications WebSocket endpoint ──────────────────────────────────────
// Client connects: ws://host/ws/notifications?token=<JWT>
// On connect the server immediately pushes the current unread count.
// The background service (NotificationSyncBackgroundService) pushes updates
// every 5 minutes whenever new notifications are generated.
app.Map("/ws/notifications", async (HttpContext context, WebSocketService wsService, IServiceScopeFactory scopeFactory) =>
{
    if (!context.WebSockets.IsWebSocketRequest)
    {
        context.Response.StatusCode = 400;
        return;
    }

    // ── Resolve user email from the query-string JWT token ────────────────
    string? userEmail = null;
    var rawToken = ResolveWebSocketJwtToken(context);

    if (!string.IsNullOrWhiteSpace(rawToken))
    {
        try
        {
            var tokenHandler = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler();
            var validationParams = new Microsoft.IdentityModel.Tokens.TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtIssuer,
                ValidAudience = jwtAudience,
                IssuerSigningKey = new Microsoft.IdentityModel.Tokens.SymmetricSecurityKey(
                    System.Text.Encoding.UTF8.GetBytes(jwtSecretKey!))
            };

            var principal = tokenHandler.ValidateToken(rawToken, validationParams, out _);
            userEmail = principal.FindFirst("email")?.Value
                     ?? principal.FindFirst(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Email)?.Value
                     ?? principal.FindFirst("UserEmail")?.Value
                     ?? principal.Identity?.Name;
        }
        catch
        {
            context.Response.StatusCode = 401;
            return;
        }
    }

    var socket = await context.WebSockets.AcceptWebSocketAsync();
    var connectionId = wsService.AddSocket(socket, userEmail);

    // Push current unread count immediately after connecting
    if (!string.IsNullOrWhiteSpace(userEmail))
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var notifRepo = scope.ServiceProvider.GetRequiredService<LiveGenFormEngineServer.Repository.INotificationRepository>();
            var unread = await notifRepo.GetUnreadCountAsync(userEmail);
            await wsService.SendToUserAsync(userEmail, new
            {
                type = "notification_update",
                unreadCount = unread,
                timestamp = DateTime.UtcNow
            });
        }
        catch { /* non-critical */ }
    }

    await wsService.HandleAsync(connectionId, socket);
});

// Client connects: ws://host/ws/whiteboard?token=<JWT>&boardId=<recordId>
// Messages are relayed to everyone else in the same board room.
app.Map("/ws/whiteboard", async (HttpContext context, WebSocketService wsService) =>
{
    if (!context.WebSockets.IsWebSocketRequest)
    {
        context.Response.StatusCode = 400;
        return;
    }

    string boardId = context.Request.Query["boardId"].ToString();
    if (string.IsNullOrWhiteSpace(boardId))
    {
        context.Response.StatusCode = 400;
        await context.Response.WriteAsync("boardId is required");
        return;
    }

    string? userEmail = null;
    var rawToken = ResolveWebSocketJwtToken(context);

    if (!string.IsNullOrWhiteSpace(rawToken))
    {
        try
        {
            var tokenHandler = new JwtSecurityTokenHandler();
            var validationParams = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtIssuer,
                ValidAudience = jwtAudience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecretKey!))
            };

            var principal = tokenHandler.ValidateToken(rawToken, validationParams, out _);
            userEmail = principal.FindFirst("email")?.Value
                ?? principal.FindFirst(JwtRegisteredClaimNames.Email)?.Value
                ?? principal.FindFirst("UserEmail")?.Value
                ?? principal.Identity?.Name;
        }
        catch
        {
            context.Response.StatusCode = 401;
            return;
        }
    }

    var socket = await context.WebSockets.AcceptWebSocketAsync();
    var connectionId = wsService.AddSocketToRoom(socket, boardId, userEmail);

    await wsService.SendJsonToSocketAsync(socket, new
    {
        type = "whiteboard_joined",
        boardId,
        connectedAt = DateTime.UtcNow
    });

    await wsService.HandleRoomRelayAsync(connectionId, boardId, socket, "whiteboard_sync");
});

// Client connects: ws://host/ws/brainstorm?token=<JWT>&boardId=<boardCode>
// Messages are relayed to everyone else in the same brainstorming room.
app.Map("/ws/brainstorm", async (HttpContext context, WebSocketService wsService) =>
{
    if (!context.WebSockets.IsWebSocketRequest)
    {
        context.Response.StatusCode = 400;
        return;
    }

    string boardId = context.Request.Query["boardId"].ToString();
    if (string.IsNullOrWhiteSpace(boardId))
    {
        boardId = "default_board";
    }

    string? userEmail = null;
    var rawToken = ResolveWebSocketJwtToken(context);

    if (!string.IsNullOrWhiteSpace(rawToken))
    {
        try
        {
            var tokenHandler = new JwtSecurityTokenHandler();
            var validationParams = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtIssuer,
                ValidAudience = jwtAudience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecretKey!))
            };

            var principal = tokenHandler.ValidateToken(rawToken, validationParams, out _);
            userEmail = principal.FindFirst("email")?.Value
                ?? principal.FindFirst(JwtRegisteredClaimNames.Email)?.Value
                ?? principal.FindFirst("UserEmail")?.Value
                ?? principal.Identity?.Name;
        }
        catch
        {
            context.Response.StatusCode = 401;
            return;
        }
    }

    var socket = await context.WebSockets.AcceptWebSocketAsync();
    var connectionId = wsService.AddSocketToRoom(socket, boardId, userEmail);

    await wsService.SendJsonToSocketAsync(socket, new
    {
        type = "brainstorm_joined",
        boardId,
        connectedAt = DateTime.UtcNow
    });

    await wsService.HandleRoomRelayAsync(connectionId, boardId, socket, "brainstorm_sync");
});



if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
    app.UseOpenApi();
    app.UseSwaggerUi(options =>
    {
        options.SwaggerRoutes.Add(new NSwag.AspNetCore.SwaggerUiRoute("v1", "/swagger/v1/swagger.json"));
        options.Path = "/swagger";
        options.DocumentPath = "/swagger/v1/swagger.json";
    });

    //// Run 3 server instances on port 7257
    //var ports = new[] { 7257, 7257, 7257 };
    //builder.WebHost.UseUrls(string.Join(';', ports.Select(p => $"http://localhost:{p}")));
}
else
{
    //int instanceCount = 21;
    //int startPort = 7257;

    //var ports = Enumerable.Range(startPort, instanceCount).ToArray();

    //// Use multiple internal HTTP ports for API (TLS terminates at nginx)
    //builder.WebHost.UseUrls(
    //    string.Join(';', ports.Select(p => $"http://127.0.0.1:{p}"))
    //);

    //// Build Nginx upstream block
    //string upstreamConfig =
    //    NginxConfig1.firstPart +
    //    string.Join(Environment.NewLine,
    //        ports.Select((p, i) =>
    //            $"\t\tserver localhost:{p}; # Backend API server instance {i + 1}"
    //        )
    //    ) +
    //    NginxConfig2.secondPart;

    //// Path to nginx.conf (Windows local setup vs Ubuntu production)
    //string nginxConfPath = OperatingSystem.IsWindows()
    //    ? @"F:\LiveGenFormEngineServer\nginx-1.29.1\conf\nginx.conf"
    //    : "/etc/nginx/nginx.conf";

    //bool autoWriteNginxConfig = OperatingSystem.IsWindows() ||
    //    string.Equals(
    //        Environment.GetEnvironmentVariable("LIVEGEN_WRITE_NGINX_CONFIG"),
    //        "true",
    //        StringComparison.OrdinalIgnoreCase);

    //if (autoWriteNginxConfig)
    //{
    //    try
    //    {
    //        // Write new config - WriteAllText automatically closes file after writing
    //        File.WriteAllText(nginxConfPath, upstreamConfig);
    //        Console.WriteLine("nginx.conf file updated successfully.");
    //    }
    //    catch (Exception ex)
    //    {
    //        Console.WriteLine("Failed to write nginx.conf: " + ex.Message);
    //    }
    //}
    //else
    //{
    //    Console.WriteLine("Skipping nginx.conf auto-write. Set LIVEGEN_WRITE_NGINX_CONFIG=true to enable.");
    //}

    //if (!OperatingSystem.IsWindows())
    //{
    //    Console.WriteLine("Skipping Windows-specific nginx process management on Linux. Manage nginx with systemctl.");
    //}
    //else
    //{
    //    // Nginx paths
    //    string nginxExe = @"F:\LiveGenFormEngineServer\nginx-1.29.1\nginx.exe";
    //    string nginxRoot = @"F:\LiveGenFormEngineServer\nginx-1.29.1";

    //    bool nginxRunning = Process.GetProcessesByName("nginx").Any();

    //    if (!nginxRunning)
    //    {
    //        Console.WriteLine("Nginx is not running. Starting nginx...");

    //        try
    //        {
    //            var psi = new ProcessStartInfo
    //            {
    //                FileName = "cmd.exe",
    //                Arguments = $"/c \"\"{nginxExe}\" -p \"{nginxRoot}\"\"",
    //                WorkingDirectory = nginxRoot,
    //                UseShellExecute = true,       // must be true when redirect = false
    //                CreateNoWindow = true
    //            };

    //            _ = Process.Start(psi);
    //            Console.WriteLine("Nginx start command executed.");
    //        }
    //        catch (Exception ex)
    //        {
    //            Console.WriteLine("Failed to start nginx: " + ex.Message);
    //        }

    //    }
    //    else
    //    {
    //        Console.WriteLine("Nginx already running. Reloading...");

    //        try
    //        {
    //            var psi = new ProcessStartInfo
    //            {
    //                FileName = "cmd.exe",
    //                Arguments = $"/c \"{nginxExe}\" -s reload -p \"{nginxRoot}\"",
    //                WorkingDirectory = nginxRoot,
    //                UseShellExecute = true,       // must be true when redirect = false
    //                CreateNoWindow = true
    //            };

    //            _ = Process.Start(psi);
    //            Console.WriteLine("Nginx start command executed.");
    //        }
    //        catch (Exception ex)
    //        {
    //            Console.WriteLine("Failed to start nginx: " + ex.Message);
    //        }
    //    }
    //}

    //// OPEN BROWSER (Windows interactive sessions only)
    //if (OperatingSystem.IsWindows() && Environment.UserInteractive)
    //{
    //    try
    //    {
    //        Process.Start(new ProcessStartInfo
    //        {
    //            FileName = "https://livegenformEngine.com/login/",
    //            UseShellExecute = true
    //        });

    //        Process.Start(new ProcessStartInfo
    //        {
    //            FileName = "https://livegenformEngine.com/server-details/",
    //            UseShellExecute = true
    //        });

    //        Console.WriteLine("Browser opened successfully.");
    //    }
    //    catch (Exception ex)
    //    {
    //        Console.WriteLine("Failed to open browser: " + ex.Message);
    //    }
    //}
    //else
    //{
    //    Console.WriteLine("Skipping browser launch on non-interactive or non-Windows environment.");
    //}

    // MVC & Angular Setup
    app.UseExceptionHandler("/Error");
    app.UseHsts();
    app.UseResponseCompression();

    app.UseDefaultFiles();
    app.UseStaticFiles(new StaticFileOptions
    {
        OnPrepareResponse = context =>
        {
            var headers = context.Context.Response.GetTypedHeaders();
            var extension = Path.GetExtension(context.File.Name);

            if (string.Equals(extension, ".html", StringComparison.OrdinalIgnoreCase))
            {
                headers.CacheControl = new CacheControlHeaderValue
                {
                    NoCache = true,
                    NoStore = true,
                    MustRevalidate = true
                };
                headers.Expires = DateTimeOffset.UtcNow;
                return;
            }

            headers.CacheControl = new CacheControlHeaderValue
            {
                Public = true,
                MaxAge = TimeSpan.FromDays(30)
            };
            context.Context.Response.Headers[HeaderNames.CacheControl] = "public,max-age=2592000,immutable";
        }
    });
    app.MapFallbackToFile("index.html");
}


app.UseForwardedHeaders();
app.UseHttpsRedirection();
app.UseCors(LiveGenCorsPolicy);
app.UseAuthentication();
app.UseAuthorization();

// -------------------------
// 11. Map Endpoints
// -------------------------
app.MapControllers();

app.MapGet("/health", () => Results.Ok(new { Status = "Healthy", Time = DateTime.UtcNow }))
   .WithName("HealthCheck")
   .WithTags("Health");

// -------------------------
// 12. Run the App
// -------------------------
app.MapGet("/api/status", () => "App Started");
app.Run();













