using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.Http;
using Npgsql;
using System.Data;
using System.Security.Cryptography;
using System.Text;

namespace LiveGenFormEngineServer.Repositories
{
    public class LoginRepository
    {

        private readonly string _connectionString;
        private readonly DataConversionHelper _dataConversionHelper;
        private readonly JwtTokenGenerationService _tokenGenerationService;
        private readonly PasswordHashService _passwordHashService;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHttpContextAccessor _httpContextAccessor;
        private readonly IAuthenticatorService _authenticatorService;
        private readonly ILogger<LoginRepository> _logger;


        public LoginRepository(SqlConnectionService sqlConnectionService, JwtTokenGenerationService tokenGenerationService, PasswordHashService passwordHashService,
            IHeaderTokenValidationService headerTokenValidationService, DataConversionHelper dataConversionHelper, PgSqlQueryExecutor pgSqlQueryExecutor,
            IHttpContextAccessor httpContextAccessor, IAuthenticatorService authenticatorService, ILogger<LoginRepository> logger)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _tokenGenerationService = tokenGenerationService;
            _passwordHashService = passwordHashService;
            _headerTokenValidationService = headerTokenValidationService;
            _dataConversionHelper = dataConversionHelper;
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _httpContextAccessor = httpContextAccessor;
            _authenticatorService = authenticatorService;
            _logger = logger;
        }

        public async Task<object> LoginAsyncRepository(Login login, CancellationToken cancellationToken = default)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(login.UserEmail) || string.IsNullOrWhiteSpace(login.Password))
                {
                    return new { Message = "Please enter user details" };
                }

                using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync();

                string loginType = (login.LoginType ?? "Password").Trim();
                bool isOtpLogin = string.Equals(loginType, "OTP", StringComparison.OrdinalIgnoreCase);

                // -----------------------------
                // 1 Fetch login details
                // -----------------------------
                string loginSql;

                if (isOtpLogin)
                {
                    loginSql = @"
                                SELECT ur.client_id AS authenticator_client_id, ur.client_code, ur.email, ur.login_with_otp, ur.user_schema_name, ur.role_id, ur.web_login, r.name AS role_name
                                FROM livegen.user_registration ur
                                LEFT JOIN livegen.roles r ON r.record_id = ur.role_id AND r.is_delete = false
                                WHERE (ur.email = @user OR ur.mobile_number = @user)
                                  AND ur.is_active = true
                                  AND ur.is_delete = false;
                            ";
                }
                else // Password
                {
                    loginSql = @"
                                SELECT ur.client_id AS authenticator_client_id, ur.client_code, ur.email, ur.login_with_otp,
                                       ur.password_hash, ur.salt, ur.user_schema_name,
                                    ur.role_id, ur.web_login, r.name AS role_name
                                FROM livegen.user_registration ur
                                LEFT JOIN livegen.roles r ON r.record_id = ur.role_id AND r.is_delete = false
                                WHERE (ur.email = @user OR ur.mobile_number = @user)
                                  AND ur.is_active = true
                                  AND ur.is_delete = false;
                            ";
                }

                using var loginCmd = new NpgsqlCommand(loginSql, connection);
                loginCmd.Parameters.AddWithValue("@user", login.UserEmail);
                loginCmd.Parameters.AddWithValue("@password", login.Password);

                string? email = null;
                string? passwordHash = null;
                string? salt = null;
                string? loginWithOtp = null;

                using var reader = await loginCmd.ExecuteReaderAsync(cancellationToken);

                Dictionary<string, object> row = await _dataConversionHelper.ConvertReaderToSingleRowAsync(reader);

                await reader.CloseAsync();

                if (row == null || row.Count == 0)
                {
                    return new { Message = "Unauthorized user" };
                }

                // Safe access helpers
                string GetString(Dictionary<string, object> r, string key) =>
                    r.TryGetValue(key, out var v) ? v?.ToString() ?? string.Empty : string.Empty;

                email = GetString(row, "Email"); // use PascalCase if you converted column names
                if (!int.TryParse(GetString(row, "AuthenticatorClientId"), out var clientId) || clientId <= 0)
                {
                    throw new InvalidOperationException("The authenticated user has no valid client ID.");
                }

                string clientCode = GetString(row, "ClientCode");
                string userSchemaName = GetString(row, "UserSchemaName");
                string roleId = GetString(row, "RoleId");
                string roleName = GetString(row, "RoleName");
                bool webLoginEnabled = ParseBool(GetString(row, "WebLogin"));

                if (!webLoginEnabled)
                {
                    return new { Message = "Web login is disabled for your account. Please contact administrator." };
                }

                string requestHost = _httpContextAccessor.HttpContext?.Request?.Host.Host ?? string.Empty;
                var domainTenantResolution = await ResolveTenantCodeByDomainAsync(connection, requestHost, clientCode);
                string tenantCode = domainTenantResolution.TenantCode;

                if (domainTenantResolution.HasDomainMapping &&
                    !string.Equals(clientCode, tenantCode, StringComparison.OrdinalIgnoreCase))
                {
                    return new { Message = "Unauthorized tenant domain" };
                }

                if (!isOtpLogin)
                {
                    passwordHash = GetString(row, "PasswordHash");
                    salt = GetString(row, "Salt");
                }
                else
                {
                    loginWithOtp = GetString(row, "LoginWithOtp");
                }


                // -----------------------------
                // 2 Verify credentials
                // -----------------------------
                bool isMatch = isOtpLogin
                    ? string.Equals(login.Password, loginWithOtp, StringComparison.Ordinal)
                    : _passwordHashService.VerifyPassword(login.Password, passwordHash!, salt!);

                if (!isMatch)
                {
                    if(login.LoginType == "OTP")
                    {
                        return new { Message = "Invalid OTP" };
                    }
                    else
                    {
                        return new { Message = "Unauthorized user" };
                    }
                    
                }

                var context = _httpContextAccessor.HttpContext;
                var authenticatorChallenge = await _authenticatorService.StartLoginRequestAsync(
                    clientId,
                    email!,
                    isOtpLogin ? "OTP" : "Password",
                    context?.Request.Headers.UserAgent.ToString() ?? string.Empty,
                    context?.Connection.RemoteIpAddress?.ToString() ?? string.Empty,
                    cancellationToken);
                if (authenticatorChallenge is not null)
                {
                    return new
                    {
                        RequiresAuthenticator = true,
                        authenticatorChallenge.ChallengeId,
                        authenticatorChallenge.ConfirmationCode,
                        authenticatorChallenge.ExpiresAt
                    };
                }

                // -----------------------------
                // 3 Generate tokens
                // -----------------------------
                string accessToken = _tokenGenerationService.GenerateToken(email!, Guid.NewGuid().ToString(), userSchemaName, tenantCode, roleName, clientId);
                string refreshToken = _tokenGenerationService.GenerateToken(email!, Guid.NewGuid().ToString(), userSchemaName, tenantCode, roleName, clientId);

                // -----------------------------
                // 4 Store tokens (transaction)
                // -----------------------------
                using var tx = await connection.BeginTransactionAsync();

                string storeTokenSql = @"
                                        UPDATE livegen.user_registration
                                        SET login_token = @accessToken,
                                            refresh_token = @refreshToken,
                                            login_with_otp = CASE WHEN @isOtpLogin THEN NULL ELSE login_with_otp END,
                                            updated_date = NOW()
                                        WHERE client_id = @clientId AND email = @email
                                          AND is_active = true AND is_delete = false;
                                    ";

                using var tokenCmd = new NpgsqlCommand(storeTokenSql, connection, tx);
                tokenCmd.Parameters.AddWithValue("@accessToken", accessToken);
                tokenCmd.Parameters.AddWithValue("@refreshToken", refreshToken);
                tokenCmd.Parameters.AddWithValue("@email", email!);
                tokenCmd.Parameters.AddWithValue("@clientId", clientId);
                tokenCmd.Parameters.AddWithValue("@isOtpLogin", isOtpLogin);

                if (await tokenCmd.ExecuteNonQueryAsync() != 1)
                {
                    throw new InvalidOperationException("The login session could not be stored for the selected client.");
                }

                // Remember Me (optional)
                //if (login.RememberMe)
                {
                    string rememberToken =
                        _tokenGenerationService.GenerateToken(email!, Guid.NewGuid().ToString(), userSchemaName, tenantCode, roleName, clientId);

                    string rememberSql = @"
                                          UPDATE livegen.user_registration
                                          SET remember_me_token = @rememberToken
                                          WHERE client_id = @clientId AND email = @email
                                            AND is_active = true AND is_delete = false;
                                      ";

                    using var rememberCmd = new NpgsqlCommand(rememberSql, connection, tx);
                    rememberCmd.Parameters.AddWithValue("@rememberToken", rememberToken);
                    rememberCmd.Parameters.AddWithValue("@email", email!);
                    rememberCmd.Parameters.AddWithValue("@clientId", clientId);

                    await rememberCmd.ExecuteNonQueryAsync();
                }

                await tx.CommitAsync();

                // -----------------------------
                // 5 Return response
                // -----------------------------
                return new
                {
                    AccessToken = accessToken,
                    RefreshToken = refreshToken,
                    UserEmail = email,
                    RoleId = roleId,
                    RoleName = roleName,
                    UserSchemaName = userSchemaName,
                    TenantCode = tenantCode
                };
            }
            catch (AuthenticatorRateLimitException)
            {
                throw;
            }
            catch(Exception ex)
            {
                _logger.LogError(ex, "Login verification or authenticator challenge failed.");
                throw;
            }
        }

        public async Task<object?> CompleteAuthenticatorLoginAsync(
            string challengeId,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(challengeId) || challengeId.Length > 64)
            {
                return null;
            }

            var requestHash = Convert.ToHexString(
                SHA256.HashData(Encoding.UTF8.GetBytes(challengeId))).ToLowerInvariant();

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);
            await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

            const string challengeSql = """
                SELECT client_id, user_email, login_type
                FROM livegen.authenticator_login_requests
                WHERE request_hash = @requestHash
                  AND status = 'approved'
                  AND consumed_at IS NULL
                  AND expires_at > NOW()
                FOR UPDATE;
                """;
            string email;
            string loginType;
            int clientId;
            await using (var challengeCommand = new NpgsqlCommand(challengeSql, connection, transaction))
            {
                challengeCommand.Parameters.AddWithValue("@requestHash", requestHash);
                await using var reader = await challengeCommand.ExecuteReaderAsync(cancellationToken);
                if (!await reader.ReadAsync(cancellationToken))
                {
                    return null;
                }

                clientId = reader.GetInt32(0);
                email = reader.GetString(1);
                loginType = reader.GetString(2);
            }

            const string userSql = """
                SELECT ur.client_code, ur.user_schema_name, ur.role_id, ur.web_login, r.name AS role_name
                FROM livegen.user_registration ur
                LEFT JOIN livegen.roles r ON r.record_id = ur.role_id AND r.is_delete = false
                WHERE ur.client_id = @clientId AND ur.email = @email
                  AND ur.is_active = true AND ur.is_delete = false;
                """;
            string clientCode;
            string userSchemaName;
            string roleId;
            string roleName;
            bool webLoginEnabled;
            await using (var userCommand = new NpgsqlCommand(userSql, connection, transaction))
            {
                userCommand.Parameters.AddWithValue("@email", email);
                userCommand.Parameters.AddWithValue("@clientId", clientId);
                await using var reader = await userCommand.ExecuteReaderAsync(cancellationToken);
                if (!await reader.ReadAsync(cancellationToken))
                {
                    return null;
                }

                clientCode = reader.IsDBNull(0) ? string.Empty : reader.GetString(0);
                userSchemaName = reader.IsDBNull(1) ? string.Empty : reader.GetString(1);
                roleId = reader.IsDBNull(2) ? string.Empty : reader.GetValue(2).ToString() ?? string.Empty;
                webLoginEnabled = !reader.IsDBNull(3) && reader.GetBoolean(3);
                roleName = reader.IsDBNull(4) ? string.Empty : reader.GetString(4);
            }

            if (!webLoginEnabled)
            {
                return null;
            }

            var requestHost = _httpContextAccessor.HttpContext?.Request?.Host.Host ?? string.Empty;
            var tenantResolution = await ResolveTenantCodeByDomainAsync(connection, requestHost, clientCode);
            if (tenantResolution.HasDomainMapping &&
                !string.Equals(clientCode, tenantResolution.TenantCode, StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            var accessToken = _tokenGenerationService.GenerateToken(
                email, Guid.NewGuid().ToString(), userSchemaName, tenantResolution.TenantCode, roleName, clientId);
            var refreshToken = _tokenGenerationService.GenerateToken(
                email, Guid.NewGuid().ToString(), userSchemaName, tenantResolution.TenantCode, roleName, clientId);
            var rememberToken = _tokenGenerationService.GenerateToken(
                email, Guid.NewGuid().ToString(), userSchemaName, tenantResolution.TenantCode, roleName, clientId);
            var isOtpLogin = string.Equals(loginType, "OTP", StringComparison.OrdinalIgnoreCase);

            const string updateUserSql = """
                UPDATE livegen.user_registration
                SET login_token = @accessToken,
                    refresh_token = @refreshToken,
                    remember_me_token = @rememberToken,
                    login_with_otp = CASE WHEN @isOtpLogin THEN NULL ELSE login_with_otp END,
                    updated_date = NOW()
                WHERE client_id = @clientId AND email = @email AND is_active = true AND is_delete = false;
                """;
            await using (var updateUser = new NpgsqlCommand(updateUserSql, connection, transaction))
            {
                updateUser.Parameters.AddWithValue("@accessToken", accessToken);
                updateUser.Parameters.AddWithValue("@refreshToken", refreshToken);
                updateUser.Parameters.AddWithValue("@rememberToken", rememberToken);
                updateUser.Parameters.AddWithValue("@isOtpLogin", isOtpLogin);
                updateUser.Parameters.AddWithValue("@email", email);
                updateUser.Parameters.AddWithValue("@clientId", clientId);
                if (await updateUser.ExecuteNonQueryAsync(cancellationToken) != 1)
                {
                    return null;
                }
            }

            const string consumeSql = """
                UPDATE livegen.authenticator_login_requests
                SET status = 'consumed', consumed_at = NOW()
                WHERE request_hash = @requestHash
                  AND status = 'approved'
                  AND consumed_at IS NULL
                  AND expires_at > NOW();
                """;
            await using (var consume = new NpgsqlCommand(consumeSql, connection, transaction))
            {
                consume.Parameters.AddWithValue("@requestHash", requestHash);
                if (await consume.ExecuteNonQueryAsync(cancellationToken) != 1)
                {
                    return null;
                }
            }

            await transaction.CommitAsync(cancellationToken);
            return new
            {
                AccessToken = accessToken,
                RefreshToken = refreshToken,
                UserEmail = email,
                RoleId = roleId,
                RoleName = roleName,
                UserSchemaName = userSchemaName,
                TenantCode = tenantResolution.TenantCode
            };
        }

        private static bool ParseBool(string? value)
        {
            string normalized = value?.Trim().ToLowerInvariant() ?? string.Empty;
            return normalized == "true" || normalized == "1";
        }

        private async Task<(bool HasDomainMapping, string TenantCode)> ResolveTenantCodeByDomainAsync(
            NpgsqlConnection connection,
            string domainName,
            string fallbackTenantCode)
        {
            if (string.IsNullOrWhiteSpace(domainName))
            {
                return (false, fallbackTenantCode);
            }

            try
            {
                const string sql = @"
                    SELECT tenant_code
                    FROM livegen.tenant_domain_mapping
                    WHERE lower(domain_name) = lower(@domainName)
                      AND is_active = true
                      AND is_delete = false
                    ORDER BY id DESC
                    LIMIT 1;";

                object tenantCodeObj = await _pgSqlQueryExecutor.ScalarAsync(sql, new NpgsqlParameter("@domainName", domainName));
                string mappedTenantCode = tenantCodeObj?.ToString() ?? string.Empty;

                if (string.IsNullOrWhiteSpace(mappedTenantCode))
                {
                    return (false, fallbackTenantCode);
                }

                return (true, mappedTenantCode);
            }
            catch
            {
                // Keep login functional even when tenant-domain mapping table is not yet provisioned.
                return (false, fallbackTenantCode);
            }
        }



        public async Task<object> IsPasswordSetOrNotRepository(Login login)
        {
            try
            {

                var apiResult = new Object();
                bool isMatch = false;
                string userEmail = String.Empty;
                string passwordHash = String.Empty;
                string passwordSalt = String.Empty;

                if (login.UserEmail != null)
                {

                    List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

                    using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                    {
                        await connection.OpenAsync();

                        using (NpgsqlCommand command = new NpgsqlCommand("SP_Login", connection))
                        {
                            command.CommandType = CommandType.StoredProcedure;
                            command.Parameters.Add(new NpgsqlParameter("@LoginType", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "IsPasswordSetOrNot" });
                            command.Parameters.Add(new NpgsqlParameter("@UserEmail", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = login.UserEmail });
                            command.Parameters.Add(new NpgsqlParameter("@Password", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = login.Password });

                            using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                            {
                                DataSet ds = new DataSet();
                                da.Fill(ds);
                                dataList = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                            }
                        }

                        await connection.CloseAsync();

                        if (login.LoginType == "Password" && dataList.Count > 0)
                        {
                            foreach (var kvp in dataList[0]) // First row example
                            {
                                if (kvp.Key == "Email")
                                {
                                    userEmail = (string)kvp.Value;
                                }
                                else
                                if (kvp.Key == "PasswordHash")
                                {
                                    if (kvp.Value != null && kvp.Value != "")
                                    {
                                        isMatch = true;
                                        passwordHash = (string)kvp.Value;
                                    }
                                    else
                                    {
                                        isMatch = false;
                                    }

                                }
                                //Console.WriteLine($"Key: {kvp.Key}, Value: {kvp.Value}");
                            }


                        }

                        if (isMatch)
                        {
                            apiResult = new { apiData = "Success" };
                            return apiResult;
                        }
                        else
                        {
                            apiResult = new { apiData = "Please set not password" };
                            return apiResult;
                        }
                    }
                }
                else
                {
                    return ("Please Enter The User Details");
                }
            }
            catch (ArgumentException ex)
            {
                return (ex.Message);
            }
            catch (Exception ex)
            {
                return (500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<object> LoginUsingEmailOTP(SendEmail sendEmail)
        {
            try
            {
                string subject = "Login OTP";

                string generatedOtp = GenerateSecureOtp();

                // Generate the email body
                string bodyText = $@"Hi <a href='#'>{sendEmail.ToEmail}</a>,<br><br>
                                We received your sign-in request for our account.<br><br>
                                Your sign-in code is: {generatedOtp}<br><br>
                                If you didn't request this code, you can safely ignore this email. Someone else might have typed your email address by mistake.<br><br>
                                ";
                sendEmail.Subject = subject;
                sendEmail.Body = bodyText;

                if (!string.IsNullOrWhiteSpace(sendEmail.ToEmail) && !string.IsNullOrWhiteSpace(sendEmail.Subject) && !string.IsNullOrWhiteSpace(sendEmail.Body))
                {
                    var data = new Dictionary<string, object>
                                    {
                                        { "ToEmail", sendEmail.ToEmail },
                                        { "CcEmail", sendEmail.EmailCC },
                                        { "BccEmail", sendEmail.EmailBCC },
                                        { "EmailSubject", sendEmail.Subject },
                                        { "EmailBody", sendEmail.Body },
                                        { "EmailType", sendEmail.EmailType },
                                        { "Otp", generatedOtp },
                                        //{ "FromEmail", "livegenformengine@gmail.com" },
                                        { "FromEmail", "support@livegentechnologies.com" },
                                        { "CreatedAt", DateTime.UtcNow }
                                    };


                    // Safe to insert
                    //_pgSqlQueryExecutor.ApplyPasswordRule(data);
                    _pgSqlQueryExecutor.ApplyCommonDefaults(data, true);

                    string insertResult = await _pgSqlQueryExecutor.DynamicInsertAsync("livegen", "email_jobs", data);

                    if (insertResult != null)
                    {
                        string updateOtpSql = @"
                            UPDATE livegen.user_registration
                            SET login_with_otp = @otp,
                                updated_date = CURRENT_TIMESTAMP,
                                updated_by = @updatedBy
                            WHERE email = @email
                              AND is_delete = false;";

                        await _pgSqlQueryExecutor.ExecuteAsync(
                            updateOtpSql,
                            new NpgsqlParameter("@otp", generatedOtp),
                            new NpgsqlParameter("@updatedBy", sendEmail.ToEmail),
                            new NpgsqlParameter("@email", sendEmail.ToEmail)
                        );


                        return new Dictionary<string, object>
                             {
                                 { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                                 { ApiResultKeys.ResultMessage, "OTP email has been sent successfully" },
                                 { ApiResultKeys.ResultGuid, insertResult }
                             };
                    }
                    else
                    {
                            return new Dictionary<string, object>
                            {
                                { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                                { ApiResultKeys.ResultMessage, "Email job already exists" },
                                { ApiResultKeys.ResultGuid, insertResult }
                            };
                    }
                }
                else
                {
                    return "Column name and table name is missing";
                }

            }
            catch (Exception ex)
            {
                return ex.Message;
            }

        }

        private string GenerateSecureOtp()
        {
            byte[] randomNumber = new byte[10];
            using (var rng = RandomNumberGenerator.Create())
            {
                rng.GetBytes(randomNumber);
            }
            // Convert bytes to a 10-digit numeric string
            string otp = string.Concat(randomNumber.Select(b => (b % 10).ToString()));

            return otp;
        }
    }
}



//{
//    "loginType": "password",
//  "userEmail": "dnyanada.kulkarni@livegentechnologies.com",
//  "password": "8275251186"
//}



