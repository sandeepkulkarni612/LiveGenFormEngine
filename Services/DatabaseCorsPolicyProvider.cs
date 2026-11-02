using LiveGenFormEngineServer.Connections;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.Extensions.Caching.Memory;
using Npgsql;

namespace LiveGenFormEngineServer.Services;

public sealed class DatabaseCorsPolicyProvider : ICorsPolicyProvider
{
    public const string PolicyName = "LiveGenFrontend";

    private const string CacheKey = "LiveGenCorsAllowedOrigins";
    private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(1);

    private readonly string _connectionString;
    private readonly IMemoryCache _cache;
    private readonly ILogger<DatabaseCorsPolicyProvider> _logger;
    private readonly SemaphoreSlim _refreshLock = new(1, 1);

    public DatabaseCorsPolicyProvider(
        SqlConnectionService sqlConnectionService,
        IMemoryCache cache,
        ILogger<DatabaseCorsPolicyProvider> logger)
    {
        _connectionString = sqlConnectionService.GetConnectionString();
        _cache = cache;
        _logger = logger;
    }

    public async Task<CorsPolicy?> GetPolicyAsync(HttpContext context, string? policyName)
    {
        if (!string.Equals(policyName, PolicyName, StringComparison.Ordinal))
        {
            return null;
        }

        var origins = await GetAllowedOriginsAsync(context.RequestAborted);

        return new CorsPolicyBuilder()
            .WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials()
            .Build();
    }

    private async Task<string[]> GetAllowedOriginsAsync(CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(CacheKey, out string[]? cachedOrigins) && cachedOrigins is not null)
        {
            return cachedOrigins;
        }

        await _refreshLock.WaitAsync(cancellationToken);
        try
        {
            if (_cache.TryGetValue(CacheKey, out cachedOrigins) && cachedOrigins is not null)
            {
                return cachedOrigins;
            }

            var origins = new List<string>();
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);

            const string sql = """
                SELECT origin
                FROM livegen.cors_allowed_origins
                WHERE is_enabled = TRUE
                ORDER BY origin;
                """;

            await using var command = new NpgsqlCommand(sql, connection);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                var origin = reader.GetString(0);
                if (IsValidOrigin(origin))
                {
                    origins.Add(origin);
                }
                else
                {
                    _logger.LogWarning("Ignoring invalid CORS origin configured in the database: {Origin}", origin);
                }
            }

            cachedOrigins = origins.ToArray();
            _cache.Set(CacheKey, cachedOrigins, CacheDuration);
            return cachedOrigins;
        }
        finally
        {
            _refreshLock.Release();
        }
    }

    private static bool IsValidOrigin(string origin)
    {
        if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri))
        {
            return false;
        }

        if ((uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            || !string.IsNullOrEmpty(uri.UserInfo)
            || !string.IsNullOrEmpty(uri.Query)
            || !string.IsNullOrEmpty(uri.Fragment)
            || uri.AbsolutePath != "/")
        {
            return false;
        }

        if (uri.Scheme == Uri.UriSchemeHttp && !uri.IsLoopback)
        {
            return false;
        }

        return string.Equals(
            origin,
            uri.GetLeftPart(UriPartial.Authority),
            StringComparison.Ordinal);
    }
}
