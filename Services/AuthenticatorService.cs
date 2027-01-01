using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using Npgsql;
using WebPush;

namespace LiveGenFormEngineServer.Services;

public interface IAuthenticatorService
{
    Task<string> GetVapidPublicKeyAsync(int clientId, CancellationToken cancellationToken);
    Task SaveVapidSettingsAsync(int clientId, UpdateAuthenticatorSettingsRequest request, CancellationToken cancellationToken);
    Task<Guid> RegisterDeviceAsync(int clientId, string userEmail, RegisterAuthenticatorDeviceRequest request, CancellationToken cancellationToken);
    Task<IReadOnlyList<AuthenticatorDeviceResponse>> GetDevicesAsync(int clientId, string userEmail, CancellationToken cancellationToken);
    Task<bool> RevokeDeviceAsync(int clientId, string userEmail, Guid deviceId, CancellationToken cancellationToken);
    Task<AuthenticatorLoginChallenge?> StartLoginRequestAsync(
        int clientId,
        string userEmail,
        string loginType,
        string userAgent,
        string ipAddress,
        CancellationToken cancellationToken);
    Task<AuthenticatorLoginDetailsResponse?> GetLoginRequestDetailsAsync(
        string challengeId,
        string approvalToken,
        CancellationToken cancellationToken);
    Task<string?> DecideLoginRequestAsync(
        AuthenticatorLoginDecisionRequest request,
        CancellationToken cancellationToken);
    Task<AuthenticatorLoginStatusResponse?> GetLoginRequestStatusAsync(
        string challengeId,
        CancellationToken cancellationToken);
    Task<bool> CancelLoginRequestAsync(string challengeId, CancellationToken cancellationToken);
}

public sealed class AuthenticatorRateLimitException : Exception
{
    public AuthenticatorRateLimitException()
        : base("Too many authenticator login requests. Try again later.")
    {
    }
}

public sealed class AuthenticatorService : IAuthenticatorService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly TimeSpan LoginRequestLifetime = TimeSpan.FromMinutes(2);
    private readonly string _connectionString;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AuthenticatorService> _logger;

    public AuthenticatorService(
        SqlConnectionService sqlConnectionService,
        IConfiguration configuration,
        ILogger<AuthenticatorService> logger)
    {
        _connectionString = sqlConnectionService.GetConnectionString();
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<Guid> RegisterDeviceAsync(
        int clientId,
        string userEmail,
        RegisterAuthenticatorDeviceRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.DeviceName))
        {
            throw new ArgumentException("Device name is required.", nameof(request));
        }

        _ = await GetVapidDetailsAsync(clientId, cancellationToken);
        var endpoint = ValidatePushEndpoint(request.Subscription.Endpoint);
        ValidatePushKey(request.Subscription.P256dh, nameof(request.Subscription.P256dh));
        ValidatePushKey(request.Subscription.Auth, nameof(request.Subscription.Auth));
        var subscriptionJson = JsonSerializer.Serialize(request.Subscription, JsonOptions);
        var encryptedSubscription = EncryptSecret(subscriptionJson);
        var endpointHash = Hash(request.Subscription.Endpoint);

        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);

        const string sql = """
            INSERT INTO livegen.authenticator_devices
                (client_id, user_email, device_name, subscription_hash, subscription_encrypted)
            VALUES
                (@clientId, @userEmail, @deviceName, @subscriptionHash, @subscriptionEncrypted)
            ON CONFLICT (client_id, user_email, subscription_hash)
            DO UPDATE SET
                device_name = EXCLUDED.device_name,
                subscription_encrypted = EXCLUDED.subscription_encrypted,
                revoked_at = NULL
            RETURNING device_id;
            """;

        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@clientId", clientId);
        command.Parameters.AddWithValue("@userEmail", userEmail);
        command.Parameters.AddWithValue("@deviceName", request.DeviceName.Trim());
        command.Parameters.AddWithValue("@subscriptionHash", endpointHash);
        command.Parameters.AddWithValue("@subscriptionEncrypted", encryptedSubscription);
        return (Guid)(await command.ExecuteScalarAsync(cancellationToken)
            ?? throw new InvalidOperationException("Authenticator device registration did not return an ID."));
    }

    public async Task<IReadOnlyList<AuthenticatorDeviceResponse>> GetDevicesAsync(
        int clientId,
        string userEmail,
        CancellationToken cancellationToken)
    {
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);

        const string sql = """
            SELECT device_id, device_name, created_at, last_used_at
            FROM livegen.authenticator_devices
            WHERE client_id = @clientId AND user_email = @userEmail AND revoked_at IS NULL
            ORDER BY created_at DESC;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@clientId", clientId);
        command.Parameters.AddWithValue("@userEmail", userEmail);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        var devices = new List<AuthenticatorDeviceResponse>();
        while (await reader.ReadAsync(cancellationToken))
        {
            devices.Add(new AuthenticatorDeviceResponse(
                reader.GetGuid(0),
                reader.GetString(1),
                ToUtcOffset(reader.GetDateTime(2)),
                reader.IsDBNull(3) ? null : ToUtcOffset(reader.GetDateTime(3))));
        }

        return devices;
    }

    public async Task<bool> RevokeDeviceAsync(
        int clientId,
        string userEmail,
        Guid deviceId,
        CancellationToken cancellationToken)
    {
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);

        const string sql = """
            UPDATE livegen.authenticator_devices
            SET revoked_at = NOW()
            WHERE device_id = @deviceId AND client_id = @clientId
              AND user_email = @userEmail AND revoked_at IS NULL;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@clientId", clientId);
        command.Parameters.AddWithValue("@deviceId", deviceId);
        command.Parameters.AddWithValue("@userEmail", userEmail);
        return await command.ExecuteNonQueryAsync(cancellationToken) == 1;
    }

    public async Task<AuthenticatorLoginChallenge?> StartLoginRequestAsync(
        int clientId,
        string userEmail,
        string loginType,
        string userAgent,
        string ipAddress,
        CancellationToken cancellationToken)
    {
        var activeDevices = new List<(Guid DeviceId, string DeviceName, WebPushSubscriptionRequest Subscription)>();
        await using (var connection = new NpgsqlConnection(_connectionString))
        {
            await connection.OpenAsync(cancellationToken);
            const string selectDevicesSql = """
                SELECT device_id, device_name, subscription_encrypted
                FROM livegen.authenticator_devices
                WHERE client_id = @clientId AND user_email = @userEmail AND revoked_at IS NULL
                ORDER BY created_at DESC;
                """;
            await using var selectDevices = new NpgsqlCommand(selectDevicesSql, connection);
            selectDevices.Parameters.AddWithValue("@clientId", clientId);
            selectDevices.Parameters.AddWithValue("@userEmail", userEmail);
            await using var reader = await selectDevices.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                var json = DecryptSecret(reader.GetString(2));
                var subscription = JsonSerializer.Deserialize<WebPushSubscriptionRequest>(json, JsonOptions)
                    ?? throw new InvalidOperationException("Stored authenticator subscription is invalid.");
                activeDevices.Add((reader.GetGuid(0), reader.GetString(1), subscription));
            }
        }

        if (activeDevices.Count == 0)
        {
            return null;
        }

        var vapidDetails = await GetVapidDetailsAsync(clientId, cancellationToken);
        var challengeId = CreateRandomToken();
        var challengeHash = Hash(challengeId);
        var confirmationCode = RandomNumberGenerator.GetInt32(100_000, 1_000_000).ToString("D6");
        var expiresAt = DateTimeOffset.UtcNow.Add(LoginRequestLifetime);
        var pushes = new List<(Guid DeviceId, string DeviceName, WebPushSubscriptionRequest Subscription, string ApprovalToken)>();

        foreach (var device in activeDevices)
        {
            pushes.Add((device.DeviceId, device.DeviceName, device.Subscription, CreateRandomToken()));
        }

        await using (var connection = new NpgsqlConnection(_connectionString))
        {
            await connection.OpenAsync(cancellationToken);
            await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

            const string lockSql = "SELECT pg_advisory_xact_lock(hashtextextended(@rateLimitKey, 0));";
            await using (var lockCommand = new NpgsqlCommand(lockSql, connection, transaction))
            {
                lockCommand.Parameters.AddWithValue("@rateLimitKey", $"{clientId}:{userEmail}");
                await lockCommand.ExecuteScalarAsync(cancellationToken);
            }

            const string rateLimitSql = """
                SELECT COUNT(*)
                FROM livegen.authenticator_login_requests
                WHERE client_id = @clientId AND user_email = @userEmail
                  AND created_at > NOW() - INTERVAL '15 minutes';
                """;
            await using (var rateLimitCommand = new NpgsqlCommand(rateLimitSql, connection, transaction))
            {
                rateLimitCommand.Parameters.AddWithValue("@userEmail", userEmail);
                rateLimitCommand.Parameters.AddWithValue("@clientId", clientId);
                var recentRequests = Convert.ToInt64(await rateLimitCommand.ExecuteScalarAsync(cancellationToken));
                if (recentRequests >= 5)
                {
                    throw new AuthenticatorRateLimitException();
                }
            }

            const string insertRequestSql = """
                INSERT INTO livegen.authenticator_login_requests
                    (request_hash, client_id, user_email, login_type, confirmation_code, user_agent, ip_address, expires_at)
                VALUES
                    (@requestHash, @clientId, @userEmail, @loginType, @confirmationCode, @userAgent, @ipAddress, @expiresAt);
                """;
            await using (var requestCommand = new NpgsqlCommand(insertRequestSql, connection, transaction))
            {
                requestCommand.Parameters.AddWithValue("@requestHash", challengeHash);
                requestCommand.Parameters.AddWithValue("@clientId", clientId);
                requestCommand.Parameters.AddWithValue("@userEmail", userEmail);
                requestCommand.Parameters.AddWithValue("@loginType", loginType);
                requestCommand.Parameters.AddWithValue("@confirmationCode", confirmationCode);
                requestCommand.Parameters.AddWithValue("@userAgent", Truncate(userAgent, 512));
                requestCommand.Parameters.AddWithValue("@ipAddress", Truncate(ipAddress, 64));
                requestCommand.Parameters.AddWithValue("@expiresAt", expiresAt);
                await requestCommand.ExecuteNonQueryAsync(cancellationToken);
            }

            const string insertDeviceRequestSql = """
                INSERT INTO livegen.authenticator_login_request_devices
                    (request_hash, device_id, approval_token_hash)
                VALUES (@requestHash, @deviceId, @approvalTokenHash);
                """;
            foreach (var push in pushes)
            {
                await using var deviceCommand = new NpgsqlCommand(insertDeviceRequestSql, connection, transaction);
                deviceCommand.Parameters.AddWithValue("@requestHash", challengeHash);
                deviceCommand.Parameters.AddWithValue("@deviceId", push.DeviceId);
                deviceCommand.Parameters.AddWithValue("@approvalTokenHash", Hash(push.ApprovalToken));
                await deviceCommand.ExecuteNonQueryAsync(cancellationToken);
            }

            await transaction.CommitAsync(cancellationToken);
        }

        var webPushClient = new WebPushClient();
        var sentCount = 0;

        foreach (var push in pushes)
        {
            var url = $"/authenticator/approve/{challengeId}#{push.ApprovalToken}";
            var payload = JsonSerializer.Serialize(new
            {
                notification = new
                {
                    title = "LiveGen sign-in request",
                    body = "Open LiveGen Authenticator to review this sign-in.",
                    icon = "/icons/icon-192x192.png",
                    data = new
                    {
                        onActionClick = new
                        {
                            @default = new
                            {
                                operation = "navigateLastFocusedOrOpen",
                                url
                            }
                        }
                    }
                }
            }, JsonOptions);

            try
            {
                var subscription = new PushSubscription(
                    push.Subscription.Endpoint,
                    push.Subscription.P256dh,
                    push.Subscription.Auth);
                await webPushClient.SendNotificationAsync(subscription, payload, vapidDetails);
                sentCount++;
            }
            catch (WebPushException exception)
            {
                _logger.LogWarning(
                    "Authenticator push delivery returned {StatusCode} for device {DeviceId}.",
                    exception.StatusCode,
                    push.DeviceId);
                if (exception.StatusCode is HttpStatusCode.Gone or HttpStatusCode.NotFound)
                {
                    await RevokeDeviceAsync(clientId, userEmail, push.DeviceId, cancellationToken);
                }
            }
        }

        if (sentCount == 0)
        {
            await SetLoginRequestStatusAsync(challengeHash, "delivery_failed", cancellationToken);
            throw new InvalidOperationException("Authenticator push notification could not be delivered.");
        }

        return new AuthenticatorLoginChallenge(challengeId, confirmationCode, expiresAt);
    }

    public async Task<AuthenticatorLoginDetailsResponse?> GetLoginRequestDetailsAsync(
        string challengeId,
        string approvalToken,
        CancellationToken cancellationToken)
    {
        var challengeHash = Hash(challengeId);
        var approvalTokenHash = Hash(approvalToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);

        const string sql = """
            SELECT r.user_email, d.device_name, r.user_agent, r.ip_address, r.created_at, r.expires_at
            FROM livegen.authenticator_login_requests r
            INNER JOIN livegen.authenticator_login_request_devices rd
                ON rd.request_hash = r.request_hash
            INNER JOIN livegen.authenticator_devices d
                ON d.device_id = rd.device_id
            WHERE r.request_hash = @requestHash
              AND rd.approval_token_hash = @approvalTokenHash
              AND r.status = 'pending'
              AND r.expires_at > NOW()
              AND d.revoked_at IS NULL;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@requestHash", challengeHash);
        command.Parameters.AddWithValue("@approvalTokenHash", approvalTokenHash);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
        {
            return null;
        }

        return new AuthenticatorLoginDetailsResponse(
            reader.GetString(0),
            reader.GetString(1),
            reader.GetString(2),
            reader.GetString(3),
            ToUtcOffset(reader.GetDateTime(4)),
            ToUtcOffset(reader.GetDateTime(5)));
    }

    public async Task<string?> DecideLoginRequestAsync(
        AuthenticatorLoginDecisionRequest request,
        CancellationToken cancellationToken)
    {
        var challengeHash = Hash(request.ChallengeId);
        var approvalTokenHash = Hash(request.ApprovalToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string selectSql = """
            SELECT r.confirmation_code, r.expires_at, rd.failed_attempts, rd.device_id
            FROM livegen.authenticator_login_requests r
            INNER JOIN livegen.authenticator_login_request_devices rd
                ON rd.request_hash = r.request_hash
            INNER JOIN livegen.authenticator_devices d
                ON d.device_id = rd.device_id
            WHERE r.request_hash = @requestHash
              AND rd.approval_token_hash = @approvalTokenHash
              AND r.status = 'pending'
              AND r.expires_at > NOW()
              AND d.revoked_at IS NULL
            FOR UPDATE OF r, rd;
            """;
        string confirmationCode;
        int failedAttempts;
        Guid deviceId;
        await using (var command = new NpgsqlCommand(selectSql, connection, transaction))
        {
            command.Parameters.AddWithValue("@requestHash", challengeHash);
            command.Parameters.AddWithValue("@approvalTokenHash", approvalTokenHash);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
            {
                return null;
            }

            confirmationCode = reader.GetString(0).Trim();
            failedAttempts = reader.GetInt16(2);
            deviceId = reader.GetGuid(3);
        }

        if (request.Approve &&
            !FixedTimeCodeEquals(request.ConfirmationCode ?? string.Empty, confirmationCode))
        {
            var attempts = failedAttempts + 1;
            const string incrementSql = """
                UPDATE livegen.authenticator_login_request_devices
                SET failed_attempts = @attempts, decided_at = CASE WHEN @attempts >= 5 THEN NOW() ELSE decided_at END
                WHERE request_hash = @requestHash AND device_id = @deviceId;
                """;
            await using (var increment = new NpgsqlCommand(incrementSql, connection, transaction))
            {
                increment.Parameters.AddWithValue("@attempts", attempts);
                increment.Parameters.AddWithValue("@requestHash", challengeHash);
                increment.Parameters.AddWithValue("@deviceId", deviceId);
                await increment.ExecuteNonQueryAsync(cancellationToken);
            }

            if (attempts >= 5)
            {
                await UpdateRequestDecisionAsync(connection, transaction, challengeHash, deviceId, "denied", cancellationToken);
            }

            await transaction.CommitAsync(cancellationToken);
            return "invalid_code";
        }

        var status = request.Approve ? "approved" : "denied";
        await UpdateRequestDecisionAsync(connection, transaction, challengeHash, deviceId, status, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return status;
    }

    public async Task<AuthenticatorLoginStatusResponse?> GetLoginRequestStatusAsync(
        string challengeId,
        CancellationToken cancellationToken)
    {
        var challengeHash = Hash(challengeId);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string expireSql = """
            UPDATE livegen.authenticator_login_requests
            SET status = 'expired'
            WHERE request_hash = @requestHash AND status = 'pending' AND expires_at <= NOW();
            """;
        await using (var expire = new NpgsqlCommand(expireSql, connection, transaction))
        {
            expire.Parameters.AddWithValue("@requestHash", challengeHash);
            await expire.ExecuteNonQueryAsync(cancellationToken);
        }

        const string selectSql = """
            SELECT status, expires_at
            FROM livegen.authenticator_login_requests
            WHERE request_hash = @requestHash;
            """;
        await using var command = new NpgsqlCommand(selectSql, connection, transaction);
        command.Parameters.AddWithValue("@requestHash", challengeHash);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
        {
            await reader.CloseAsync();
            await transaction.CommitAsync(cancellationToken);
            return null;
        }

        var result = new AuthenticatorLoginStatusResponse(
            reader.GetString(0),
            ToUtcOffset(reader.GetDateTime(1)));
        await reader.CloseAsync();
        await transaction.CommitAsync(cancellationToken);
        return result;
    }

    public async Task<bool> CancelLoginRequestAsync(string challengeId, CancellationToken cancellationToken)
    {
        var challengeHash = Hash(challengeId);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);

        const string sql = """
            UPDATE livegen.authenticator_login_requests
            SET status = 'cancelled'
            WHERE request_hash = @requestHash AND status = 'pending' AND expires_at > NOW();
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@requestHash", challengeHash);
        return await command.ExecuteNonQueryAsync(cancellationToken) == 1;
    }

    private async Task UpdateRequestDecisionAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction transaction,
        string requestHash,
        Guid deviceId,
        string status,
        CancellationToken cancellationToken)
    {
        const string updateRequestSql = """
            UPDATE livegen.authenticator_login_requests
            SET status = @status, approved_at = CASE WHEN @status = 'approved' THEN NOW() ELSE approved_at END
            WHERE request_hash = @requestHash AND status = 'pending' AND expires_at > NOW();
            """;
        await using var updateRequest = new NpgsqlCommand(updateRequestSql, connection, transaction);
        updateRequest.Parameters.AddWithValue("@status", status);
        updateRequest.Parameters.AddWithValue("@requestHash", requestHash);
        if (await updateRequest.ExecuteNonQueryAsync(cancellationToken) != 1)
        {
            throw new InvalidOperationException("Authenticator login request is no longer pending.");
        }

        const string updateDeviceSql = """
            UPDATE livegen.authenticator_login_request_devices
            SET decided_at = NOW()
            WHERE request_hash = @requestHash AND device_id = @deviceId;
            """;
        await using var updateDevice = new NpgsqlCommand(updateDeviceSql, connection, transaction);
        updateDevice.Parameters.AddWithValue("@requestHash", requestHash);
        updateDevice.Parameters.AddWithValue("@deviceId", deviceId);
        await updateDevice.ExecuteNonQueryAsync(cancellationToken);

        const string updateLastUsedSql = """
            UPDATE livegen.authenticator_devices
            SET last_used_at = NOW()
            WHERE device_id = @deviceId;
            """;
        await using var updateLastUsed = new NpgsqlCommand(updateLastUsedSql, connection, transaction);
        updateLastUsed.Parameters.AddWithValue("@deviceId", deviceId);
        await updateLastUsed.ExecuteNonQueryAsync(cancellationToken);
    }

    private async Task SetLoginRequestStatusAsync(
        string requestHash,
        string status,
        CancellationToken cancellationToken)
    {
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        const string sql = """
            UPDATE livegen.authenticator_login_requests
            SET status = @status
            WHERE request_hash = @requestHash AND status = 'pending';
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@status", status);
        command.Parameters.AddWithValue("@requestHash", requestHash);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private async Task<VapidDetails> GetVapidDetailsAsync(int clientId, CancellationToken cancellationToken)
    {
        var settings = await GetVapidSettingsAsync(clientId, cancellationToken);
        var privateKey = DecryptSecret(settings.VapidPrivateKeyEncrypted);
        return new VapidDetails(settings.VapidSubject, settings.VapidPublicKey, privateKey);
    }

    public async Task<string> GetVapidPublicKeyAsync(int clientId, CancellationToken cancellationToken)
    {
        var settings = await GetVapidSettingsAsync(clientId, cancellationToken);
        return settings.VapidPublicKey;
    }

    public async Task SaveVapidSettingsAsync(
        int clientId,
        UpdateAuthenticatorSettingsRequest request,
        CancellationToken cancellationToken)
    {
        var settings = new VapidSettings(
            request.VapidPublicKey.Trim(),
            EncryptSecret(request.VapidPrivateKey.Trim()),
            request.VapidSubject.Trim());
        ValidateVapidSettings(settings, clientId);
        var settingsJson = JsonSerializer.Serialize(settings, JsonOptions);

        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string selectSql = """
            SELECT client_id
            FROM livegen.client
            WHERE client_id = @clientId AND is_delete = FALSE
            FOR UPDATE;
            """;
        await using (var command = new NpgsqlCommand(selectSql, connection, transaction))
        {
            command.Parameters.AddWithValue("@clientId", clientId);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
            {
                throw new InvalidOperationException($"No active client configuration exists for client ID {clientId}.");
            }

            if (await reader.ReadAsync(cancellationToken))
            {
                throw new InvalidOperationException($"Multiple active client configuration rows exist for client ID {clientId}.");
            }
        }

        const string updateSql = """
            UPDATE livegen.client
            SET authenticator_settings = @settings::jsonb,
                updated_date = NOW()
            WHERE client_id = @clientId AND is_delete = FALSE;
            """;
        await using (var command = new NpgsqlCommand(updateSql, connection, transaction))
        {
            command.Parameters.AddWithValue("@settings", settingsJson);
            command.Parameters.AddWithValue("@clientId", clientId);
            if (await command.ExecuteNonQueryAsync(cancellationToken) != 1)
            {
                throw new InvalidOperationException($"Authenticator settings for client ID {clientId} could not be saved.");
            }
        }

        await transaction.CommitAsync(cancellationToken);
    }

    private async Task<VapidSettings> GetVapidSettingsAsync(int clientId, CancellationToken cancellationToken)
    {
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string selectSql = """
            SELECT authenticator_settings::text
            FROM livegen.client
            WHERE client_id = @clientId AND is_delete = FALSE
            FOR UPDATE;
            """;
        string? settingsJson;
        await using (var command = new NpgsqlCommand(selectSql, connection, transaction))
        {
            command.Parameters.AddWithValue("@clientId", clientId);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
            {
                throw new InvalidOperationException($"No active client configuration exists for client ID {clientId}.");
            }

            settingsJson = reader.IsDBNull(0) ? null : reader.GetString(0);
            if (await reader.ReadAsync(cancellationToken))
            {
                throw new InvalidOperationException($"Multiple active client configuration rows exist for client ID {clientId}.");
            }
        }

        if (!string.IsNullOrWhiteSpace(settingsJson))
        {
            var storedSettings = JsonSerializer.Deserialize<VapidSettings>(settingsJson, JsonOptions)
                ?? throw new InvalidOperationException($"Authenticator settings for client ID {clientId} are invalid.");
            ValidateVapidSettings(storedSettings, clientId);
            await transaction.CommitAsync(cancellationToken);
            return storedSettings;
        }

        var publicKey = _configuration["Authenticator:VapidPublicKey"];
        var privateKey = _configuration["Authenticator:VapidPrivateKey"];
        var subject = _configuration["Authenticator:VapidSubject"];
        if (string.IsNullOrWhiteSpace(publicKey) ||
            string.IsNullOrWhiteSpace(privateKey) ||
            string.IsNullOrWhiteSpace(subject))
        {
            throw new InvalidOperationException(
                $"Authenticator settings for client ID {clientId} are missing from the database and bootstrap configuration.");
        }

        var newSettings = new VapidSettings(
            publicKey,
            EncryptSecret(privateKey),
            subject);
        var newSettingsJson = JsonSerializer.Serialize(newSettings, JsonOptions);

        const string updateSql = """
            UPDATE livegen.client
            SET authenticator_settings = @settings::jsonb,
                updated_date = NOW()
            WHERE client_id = @clientId
              AND is_delete = FALSE
              AND authenticator_settings IS NULL;
            """;

        await using (var command = new NpgsqlCommand(updateSql, connection, transaction))
        {
            command.Parameters.AddWithValue("@settings", newSettingsJson);
            command.Parameters.AddWithValue("@clientId", clientId);
            if (await command.ExecuteNonQueryAsync(cancellationToken) != 1)
            {
                throw new InvalidOperationException($"Authenticator settings for client ID {clientId} could not be initialized.");
            }
        }

        await transaction.CommitAsync(cancellationToken);
        return newSettings;
    }

    private static void ValidateVapidSettings(VapidSettings settings, int clientId)
    {
        if (string.IsNullOrWhiteSpace(settings.VapidPublicKey) ||
            string.IsNullOrWhiteSpace(settings.VapidPrivateKeyEncrypted) ||
            string.IsNullOrWhiteSpace(settings.VapidSubject))
        {
            throw new InvalidOperationException($"Authenticator settings for client ID {clientId} are incomplete.");
        }
    }

    private sealed record VapidSettings(
        string VapidPublicKey,
        string VapidPrivateKeyEncrypted,
        string VapidSubject);

    private static string ValidatePushEndpoint(string endpoint)
    {
        if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var uri) ||
            uri.Scheme != Uri.UriSchemeHttps ||
            !(uri.Host.Equals("fcm.googleapis.com", StringComparison.OrdinalIgnoreCase) ||
              uri.Host.Equals("web.push.apple.com", StringComparison.OrdinalIgnoreCase) ||
              uri.Host.Equals("push.services.mozilla.com", StringComparison.OrdinalIgnoreCase) ||
              uri.Host.EndsWith(".push.services.mozilla.com", StringComparison.OrdinalIgnoreCase)))
        {
            throw new ArgumentException("Push endpoint must use a supported HTTPS push service.", nameof(endpoint));
        }

        return uri.AbsoluteUri;
    }

    private static void ValidatePushKey(string value, string parameterName)
    {
        try
        {
            if (Convert.FromBase64String(PadBase64(value)).Length < 16)
            {
                throw new ArgumentException("Push subscription key is invalid.", parameterName);
            }
        }
        catch (FormatException exception)
        {
            throw new ArgumentException("Push subscription key is invalid.", parameterName, exception);
        }
    }

    private string EncryptSecret(string plaintext)
    {
        var key = GetEncryptionKey();
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plaintextBytes = Encoding.UTF8.GetBytes(plaintext);
        var ciphertext = new byte[plaintextBytes.Length];
        var tag = new byte[16];
        try
        {
            using var aes = new AesGcm(key, tag.Length);
            aes.Encrypt(nonce, plaintextBytes, ciphertext, tag);
            var packed = new byte[1 + nonce.Length + tag.Length + ciphertext.Length];
            packed[0] = 1;
            nonce.CopyTo(packed, 1);
            tag.CopyTo(packed, 1 + nonce.Length);
            ciphertext.CopyTo(packed, 1 + nonce.Length + tag.Length);
            return Convert.ToBase64String(packed);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(key);
            CryptographicOperations.ZeroMemory(plaintextBytes);
        }
    }

    private string DecryptSecret(string encrypted)
    {
        var packed = Convert.FromBase64String(encrypted);
        if (packed.Length < 29 || packed[0] != 1)
        {
            throw new CryptographicException("Stored authenticator secret has an unsupported format.");
        }

        var key = GetEncryptionKey();
        var nonce = packed.AsSpan(1, 12);
        var tag = packed.AsSpan(13, 16);
        var ciphertext = packed.AsSpan(29);
        var plaintext = new byte[ciphertext.Length];
        try
        {
            using var aes = new AesGcm(key, 16);
            aes.Decrypt(nonce, ciphertext, tag, plaintext);
            return Encoding.UTF8.GetString(plaintext);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(key);
            CryptographicOperations.ZeroMemory(plaintext);
        }
    }

    private byte[] GetEncryptionKey()
    {
        var configuredKey = _configuration["Authenticator:EncryptionKey"];
        if (string.IsNullOrWhiteSpace(configuredKey))
        {
            throw new InvalidOperationException("Authenticator AES-256 encryption key is not configured.");
        }

        byte[] key;
        try
        {
            key = Convert.FromBase64String(configuredKey);
        }
        catch (FormatException exception)
        {
            throw new InvalidOperationException("Authenticator encryption key must be Base64 encoded.", exception);
        }

        if (key.Length != 32)
        {
            CryptographicOperations.ZeroMemory(key);
            throw new InvalidOperationException("Authenticator encryption key must decode to exactly 32 bytes.");
        }

        return key;
    }

    private static string CreateRandomToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');

    private static string Hash(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();

    private static bool FixedTimeCodeEquals(string submitted, string expected)
    {
        if (submitted.Length != expected.Length || submitted.Length != 6)
        {
            return false;
        }

        return CryptographicOperations.FixedTimeEquals(
            Encoding.ASCII.GetBytes(submitted),
            Encoding.ASCII.GetBytes(expected));
    }

    private static string PadBase64(string value)
    {
        var normalized = value.Replace('-', '+').Replace('_', '/');
        return normalized.PadRight(normalized.Length + ((4 - normalized.Length % 4) % 4), '=');
    }

    private static string Truncate(string value, int maxLength) =>
        string.IsNullOrEmpty(value) || value.Length <= maxLength ? value : value[..maxLength];

    private static DateTimeOffset ToUtcOffset(DateTime value) =>
        new(DateTime.SpecifyKind(value, DateTimeKind.Utc));
}