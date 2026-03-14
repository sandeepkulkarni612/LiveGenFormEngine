//using LiveGenFormEngineServer.Background_Workers;
//using LiveGenFormEngineServer.Services;
//using Microsoft.AspNetCore.Authentication.JwtBearer;
//using Microsoft.AspNetCore.Hosting.Server.Features;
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
//    options.AddPolicy("AllowAll", policy =>
//    {
//        policy.AllowAnyOrigin()
//              .AllowAnyMethod()
//              .AllowAnyHeader();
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
//builder.Services.AddAuthentication(options =>
//{
//    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
//    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
//    options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
//})
//.AddJwtBearer(options =>
//{
//    options.SaveToken = true;
//    options.RequireHttpsMetadata = false; // Set to true in production
//    options.TokenValidationParameters = new TokenValidationParameters
//    {
//        ValidateIssuer = true,
//        ValidateAudience = true,
//        ValidateLifetime = true,
//        ValidateIssuerSigningKey = true,
//        ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? throw new InvalidOperationException("Jwt:Issuer not configured"),
//        ValidAudience = builder.Configuration["Jwt:Audience"] ?? throw new InvalidOperationException("Jwt:Audience not configured"),
//        IssuerSigningKey = new SymmetricSecurityKey(
//            Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key not configured"))
//        ),
//        ClockSkew = TimeSpan.FromMinutes(5)
//    };
//});

//// -------------------------
//// 5. Add Authorization
//// -------------------------
//builder.Services.AddAuthorization();

//// -------------------------
//// 6. Add HTTP Client
//// -------------------------
//builder.Services.AddHttpClient();

//// Register the Database Backup service
//builder.Services.AddHostedService<PowerShellBackupService>();

//// -------------------------
//// 7. Register Custom Services
//// -------------------------
//RegisterServices.Register(builder.Services);

//// -------------------------
//// 8. Add Angular Hosted Service (Development only)
//// -------------------------
//-------------------------
//8.Add Angular Hosted Service (Development only)
// -------------------------

//if (builder.Environment.IsDevelopment())
//{
//    builder.Services.AddHostedService<AngularHostedService>();
//}
//else
//{
//Production: run multiple ports
//    int instanceCount = 10;
//    int startPort = 7257;
//    var ports = Enumerable.Range(startPort, instanceCount).ToArray();
//    builder.WebHost.UseUrls(string.Join(';', ports.Select(p => $"http://*:{p}")));
//}

////builder.WebHost.UseUrls("http://localhost:7257;http://localhost:7258;http://localhost:7259");

//// -------------------------
//// 9. Build the App
//// -------------------------
//var app = builder.Build();

//// -------------------------
//// 10. Configure Middleware Pipeline
//// -------------------------

//// Add this middleware before app.UseAuthentication();
//// Add at the top of Program.cs


//// Dictionary to track hits per port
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


//// -------------------------
//// Start/Stop API Endpoints
//// -------------------------
//app.MapPost("/api/instance/start/{port:int}", (int port) =>
//{
//    // This is a placeholder. In .NET, you can't start a new instance of the current process on a port directly.
//    // Typically, this would be handled by an orchestrator or external process manager.
//    // Here, just return NotImplemented.
//    return Results.StatusCode(StatusCodes.Status501NotImplemented);
//})
//.WithName("StartInstance")
//.WithTags("Diagnostics");

//app.MapPost("/api/instance/stop/{port:int}", (int port, IHostApplicationLifetime lifetime) =>
//{
//    var currentPorts = app.Urls.Select(url => new Uri(url).Port).ToList();

//    if (currentPorts.Contains(port))
//    {
//        // Stop the whole app (all ports, since it's a single process)
//        Task.Run(async () =>
//        {
//            await Task.Delay(500); // Allow response to flush
//            lifetime.StopApplication(); // Gracefully stop ASP.NET Core host
//        });

//        return Results.Ok(new { Message = $"Instance on port {port} is stopping (entire process will exit)." });
//    }
//    else
//    {
//        return Results.NotFound(new { Message = $"No instance running on port {port}." });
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
//}
//else
//{

//    app.UseExceptionHandler("/Error");
//    app.UseHsts();

//    // Serve Angular App (Production)
//    app.UseDefaultFiles();
//    app.UseStaticFiles();
//    app.MapFallbackToFile("index.html");
//}

//app.UseHttpsRedirection();
//app.UseCors("AllowAll");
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
