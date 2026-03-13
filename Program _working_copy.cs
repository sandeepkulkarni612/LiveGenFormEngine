//using LiveGenFormEngineServer.Background_Workers;
//using LiveGenFormEngineServer.NginxConfigUpdate;
//using LiveGenFormEngineServer.Services;
//using Microsoft.AspNetCore.Authentication.JwtBearer;
//using Microsoft.IdentityModel.Tokens;
//using NSwag;
//using NSwag.Generation.Processors.Security;
//using System.Collections.Concurrent;
//using System.Diagnostics;
//using System.Net.WebSockets;
//using System.Text;
//using System.Threading;

//var builder = WebApplication.CreateBuilder(args);

//QuestPDF.Settings.EnableCaching = false;

//const string LiveGenCorsPolicy = "LiveGenFrontend";

//// -------------------------
//// 1. Add Core Services
//// -------------------------
//builder.Services.AddControllers();
//builder.Services.AddEndpointsApiExplorer(); // For Swagger with minimal APIs

//// -------------------------
//// 2. Add CORS Support
//// -------------------------
//builder.Services.AddCors(options =>
//{
//    options.AddPolicy(LiveGenCorsPolicy, policy =>
//    {
//        policy.WithOrigins(
//                "https://livegenformengine.com",
//                "https://www.livegenformengine.com",
//                "http://localhost:4200",
//                "https://localhost:4200")
//              .AllowAnyHeader()
//              .AllowAnyMethod()
//              .AllowCredentials();
//    });
//});

//// -------------------------
//// 3. Configure Swagger / OpenAPI
//// -------------------------
//builder.Services.AddOpenApiDocument(options =>
//{
//    options.Title = "LiveGen Form Engine API";
//    options.Version = "v1";
//    options.Description = "API for LiveGen Form Engine Server with JWT Authentication";
//    options.AddSecurity("Bearer", new OpenApiSecurityScheme
//    {
//        Description = "JWT Authorization header using the Bearer scheme. Enter 'Bearer' [space] and then your token in the text input below.",
//        Type = OpenApiSecuritySchemeType.Http,
//        In = OpenApiSecurityApiKeyLocation.Header,
//        Name = "Authorization",
//        Scheme = "Bearer",
//        BearerFormat = "JWT"
//    });
//    options.OperationProcessors.Add(new AspNetCoreOperationSecurityScopeProcessor("Bearer"));
//});

//// -------------------------
//// 4. Configure JWT Authentication
//// -------------------------
//builder.Services.AddJwtAuthentication(builder.Configuration);
////builder.Services.AddAuthentication(options =>
////{
////    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
////    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
////    options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
////})
////.AddJwtBearer(options =>
////{
////    options.SaveToken = true;
////    options.RequireHttpsMetadata = false; // Set to true in production
////    options.TokenValidationParameters = new TokenValidationParameters
////    {
////        ValidateIssuer = true,
////        ValidateAudience = true,
////        ValidateLifetime = true,
////        ValidateIssuerSigningKey = true,
////        ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? throw new InvalidOperationException("Jwt:Issuer not configured"),
////        ValidAudience = builder.Configuration["Jwt:Audience"] ?? throw new InvalidOperationException("Jwt:Audience not configured"),
////        IssuerSigningKey = new SymmetricSecurityKey(
////            Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key not configured"))
////        ),
////        ClockSkew = TimeSpan.FromMinutes(5)
////    };
////});

//// -------------------------
//// 5. Add Authorization
//// -------------------------
//builder.Services.AddAuthorization();

//// -------------------------
//// 6. Add HTTP Client
//// -------------------------
//builder.Services.AddHttpClient();

//// Register the Database Backup service
////builder.Services.AddHostedService<PowerShellBackupService>();

////builder.Services.AddHostedService<CronJobBackgroundService>();

//builder.Services.AddSingleton<WebSocketService>();


//// -------------------------
//// 7. Register Custom Services
//// -------------------------
//RegisterServices.Register(builder.Services);

//// -------------------------
//// 8. Add Angular Hosted Service (Development only)
//// -------------------------
//if (builder.Environment.IsDevelopment())
//{
//    builder.Services.AddHostedService<AngularHostedService>();
//}

////builder.WebHost.UseUrls("http://localhost:7257;http://localhost:7258;http://localhost:7259");

//// -------------------------
//// 9. Build the App
//// -------------------------
//var app = builder.Build();


////// Dictionary to track hits per port
//var instanceHits = new ConcurrentDictionary<int, int>();

//// Middleware: log port and hit count
//app.Use(async (context, next) =>
//{
//    var port = context.Connection.LocalPort;
//    var logger = context.RequestServices
//                        .GetRequiredService<ILoggerFactory>()
//                        .CreateLogger("PortLogger");

//    var currentHits = instanceHits.AddOrUpdate(port, 1, (_, old) => old + 1);

//    logger.LogInformation("Processing request on port: {Port}. Hit count: {HitCount}",
//                          port, currentHits);

//    await next();
//});

//// Instance info endpoint
//app.MapGet("/api/instance-info", () =>
//{
//    var process = Process.GetCurrentProcess();

//    // Return one record per port tracked in instanceHits
//    var instances = instanceHits.Select((kv, i) => new
//    {
//        InstanceId = $"Server {i + 1}",
//        Port = kv.Key,   // actual port number
//        ProcessId = process.Id,
//        Status = !process.HasExited ? "Running" : "Exited",
//        UpTime = (!process.HasExited
//                    ? (DateTime.UtcNow - process.StartTime.ToUniversalTime())
//                    : TimeSpan.Zero).ToString(@"dd\.hh\:mm\:ss"),
//        RequestHitCount = kv.Value,
//        StartTimeUtc = !process.HasExited ? process.StartTime.ToUniversalTime() : (DateTime?)null,
//        CurrentTimeUtc = DateTime.UtcNow
//    }).ToList();

//    return Results.Ok(instances);
//})
//.WithName("InstanceInfo")
//.WithTags("Diagnostics");

//app.UseWebSockets();

//app.Map("/ws", async (HttpContext context, WebSocketService wsService) =>
//{
//    if (context.WebSockets.IsWebSocketRequest)
//    {
//        var socket = await context.WebSockets.AcceptWebSocketAsync();
//        var connectionId = wsService.AddSocket(socket);
//        await wsService.HandleAsync(connectionId, socket);
//    }
//    else
//    {
//        context.Response.StatusCode = 400;
//    }
//});



//if (app.Environment.IsDevelopment())
//{
//    app.UseDeveloperExceptionPage();
//    app.UseOpenApi();
//    app.UseSwaggerUi(options =>
//    {
//        options.SwaggerRoutes.Add(new NSwag.AspNetCore.SwaggerUiRoute("v1", "/swagger/v1/swagger.json"));
//        options.Path = "/swagger";
//        options.DocumentPath = "/swagger/v1/swagger.json";
//    });

//    //// Run 3 server instances on port 7257
//    //var ports = new[] { 7257, 7257, 7257 };
//    //builder.WebHost.UseUrls(string.Join(';', ports.Select(p => $"http://localhost:{p}")));
//}
//else
//{
//    int instanceCount = 11;
//    int startPort = 7257;
//    var ports = Enumerable.Range(startPort, instanceCount).ToArray();
//    builder.WebHost.UseUrls(string.Join(';', ports.Select(p => $"https://*:{p}")));
//    // Build upstream block for nginx
//    var upstreamConfig = NginxConfig1.firstPart + string.Join(Environment.NewLine, ports.Select((p, i) => $"\t\tserver localhost:{p} max_fails=3 fail_timeout=10s; # Backend API server instance {i + 1}")) + NginxConfig2.secondPart;
//    // Path to nginx.conf
//    string nginxConfPath = @"F:\LiveGenFormEngineServer\nginx-1.29.1\conf\nginx.conf";

//    // Write new config
//    File.WriteAllText(nginxConfPath, upstreamConfig);
//    // Path to nginx
//    string nginxPath = @"F:\LiveGenFormEngineServer\nginx-1.29.1\nginx.exe";
//    string nginxRoot = @"F:\LiveGenFormEngineServer\nginx-1.29.1";

//    bool isRunning = Process.GetProcessesByName("nginx").Any();

//    if (!isRunning)
//    {
//        Console.WriteLine("Nginx is not running. Starting nginx...");

//        var startProcess = new Process
//        {

//            StartInfo = new ProcessStartInfo
//            {
//                FileName = "cmd.exe",
//                // Properly quote both exe and root path
//                Arguments = $"/c \"{nginxPath}\" -p \"{nginxRoot}\"",
//                WorkingDirectory = nginxRoot,
//                RedirectStandardOutput = true,
//                RedirectStandardError = true,
//                UseShellExecute = false,
//                CreateNoWindow = true
//            }
//        };
//        startProcess.Start();
//        string output = startProcess.StandardOutput.ReadToEnd();
//        string error = startProcess.StandardError.ReadToEnd();
//        startProcess.WaitForExit();
//        Console.WriteLine("Nginx start output: " + output);
//        Console.WriteLine("Nginx start error: " + error);
//    }
//    else
//    {
//        Console.WriteLine("Nginx already running. Reloading...");
//        var reloadProcess = new Process
//        {
//            StartInfo = new ProcessStartInfo
//            {
//                FileName = "cmd.exe",
//                Arguments = $"/c nginx -s reload -p \"{nginxRoot}\"",
//                RedirectStandardOutput = true,
//                RedirectStandardError = true,
//                UseShellExecute = false,
//                CreateNoWindow = true
//            }
//        };
//        reloadProcess.Start();
//        string output = reloadProcess.StandardOutput.ReadToEnd();
//        string error = reloadProcess.StandardError.ReadToEnd();
//        reloadProcess.WaitForExit();
//        Console.WriteLine("Nginx reload output: " + output);
//        Console.WriteLine("Nginx reload error: " + error);
//    }  // Open browser after nginx reload
//    try
//    {
//        Process.Start(new ProcessStartInfo
//        {
//            FileName = "https://localhost:7443/login",
//            UseShellExecute = true
//            // needed to open in default browser
//        });

//        Process.Start(new ProcessStartInfo
//        {
//            FileName = "https://localhost:7443/server-details",
//            UseShellExecute = true
//            // needed to open in default browser
//        });


//        Console.WriteLine("Opened browser at https://localhost:7443/login");
//    }
//    catch (Exception ex)
//    {
//        Console.WriteLine("Failed to open browser: " + ex.Message);
//    }
//    app.UseExceptionHandler("/Error");
//    app.UseHsts();
//    // Serve Angular App (Production)

//    app.UseDefaultFiles();
//    app.UseStaticFiles();
//    app.MapFallbackToFile("index.html");
//}

//app.UseHttpsRedirection();
//app.UseCors(LiveGenCorsPolicy);
//app.UseAuthentication();
//app.UseAuthorization();

//// -------------------------
//// 11. Map Endpoints
//// -------------------------
//app.MapControllers();

//app.MapGet("/health", () => Results.Ok(new { Status = "Healthy", Time = DateTime.UtcNow }))
//   .WithName("HealthCheck")
//   .WithTags("Health");

//// -------------------------
//// 12. Run the App
//// -------------------------
//app.Run();
