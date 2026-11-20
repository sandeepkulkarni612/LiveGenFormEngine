using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.Http;
using Npgsql;
using System.Data;
using System.Security.Cryptography;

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


        public LoginRepository(SqlConnectionService sqlConnectionService, JwtTokenGenerationService tokenGenerationService, PasswordHashService passwordHashService,
            IHeaderTokenValidationService headerTokenValidationService, DataConversionHelper dataConversionHelper, PgSqlQueryExecutor pgSqlQueryExecutor,
            IHttpContextAccessor httpContextAccessor)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _tokenGenerationService = tokenGenerationService;
            _passwordHashService = passwordHashService;
            _headerTokenValidationService = headerTokenValidationService;
            _dataConversionHelper = dataConversionHelper;
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _httpContextAccessor = httpContextAccessor;
        }

        public async Task<object> LoginAsyncRepository(Login login)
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
                                SELECT ur.client_id, ur.client_code, ur.email, ur.login_with_otp, ur.user_schema_name, ur.role_id, ur.web_login, r.name AS role_name
                                FROM livegen.user_registration ur
                                LEFT JOIN livegen.roles r ON r.record_id = ur.role_id AND r.is_delete = false
                                WHERE (ur.email = @user OR ur.mobile_number = @user)
                                                                    AND ur.is_delete = false;
                            ";
                }
                else // Password
                {
                    loginSql = @"
                                SELECT ur.client_id, ur.client_code, ur.email, ur.login_with_otp,
                                       ur.password_hash, ur.salt, ur.user_schema_name,
                                    ur.role_id, ur.web_login, r.name AS role_name
                                FROM livegen.user_registration ur
                                LEFT JOIN livegen.roles r ON r.record_id = ur.role_id AND r.is_delete = false
                                WHERE (ur.email = @user OR ur.mobile_number = @user) AND ur.is_active = true;
                            ";
                }

                using var loginCmd = new NpgsqlCommand(loginSql, connection);
                loginCmd.Parameters.AddWithValue("@user", login.UserEmail);
                loginCmd.Parameters.AddWithValue("@password", login.Password);

                string? email = null;
                string? passwordHash = null;
                string? salt = null;
                string? loginWithOtp = null;

                using var reader = await loginCmd.ExecuteReaderAsync();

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

                // -----------------------------
                // 3 Generate tokens
                // -----------------------------
                string accessToken = _tokenGenerationService.GenerateToken(email!, Guid.NewGuid().ToString(), userSchemaName, tenantCode, roleName);
                string refreshToken = _tokenGenerationService.GenerateToken(email!, Guid.NewGuid().ToString(), userSchemaName, tenantCode, roleName);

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
                                        WHERE email = @email and is_active = true;
                                    ";

                using var tokenCmd = new NpgsqlCommand(storeTokenSql, connection, tx);
                tokenCmd.Parameters.AddWithValue("@accessToken", accessToken);
                tokenCmd.Parameters.AddWithValue("@refreshToken", refreshToken);
                tokenCmd.Parameters.AddWithValue("@email", email!);
                tokenCmd.Parameters.AddWithValue("@isOtpLogin", isOtpLogin);

                await tokenCmd.ExecuteNonQueryAsync();

                // Remember Me (optional)
                //if (login.RememberMe)
                {
                    string rememberToken =
                        _tokenGenerationService.GenerateToken(email!, Guid.NewGuid().ToString(), userSchemaName, tenantCode, roleName);

                    string rememberSql = @"
                                          UPDATE livegen.user_registration
                                          SET remember_me_token = @rememberToken
                                          WHERE email = @email and is_active = true;
                                      ";

                    using var rememberCmd = new NpgsqlCommand(rememberSql, connection, tx);
                    rememberCmd.Parameters.AddWithValue("@rememberToken", rememberToken);
                    rememberCmd.Parameters.AddWithValue("@email", email!);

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
            }catch(Exception ex)
            {
                Console.WriteLine("Error -:${ex.Message}");
                return ex.Message;
            }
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



