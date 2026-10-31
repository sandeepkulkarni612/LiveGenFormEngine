using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Diagnostics;
using System.Security.Cryptography;

namespace LiveGenFormEngineServer.Repository
{
    public class UserRegistrationRepository
    {

        private readonly string _connectionString;
        private readonly PasswordHashService _passwordHashService;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        private Login? _commonPayload;

        public UserRegistrationRepository(SqlConnectionService sqlConnectionService, PasswordHashService passwordHashService, PgSqlQueryExecutor pgSqlQueryExecutor, IHeaderTokenValidationService headerTokenValidationService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _passwordHashService = passwordHashService; 
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
        }

        // SELECT
        public async Task<List<Dictionary<string, object>>> GetUsersAsync()
        {
            try
            {
                string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
                string sql = @"
                                SELECT
                                    record_id,
                                    client_id,
                                    client_code,
                                    first_name,
                                    last_name,
                                    email,
                                    mobile_number,
                                    phone_number,
                                    gender,
                                    date_of_birth,
                                    permanent_address,
                                    current_address,
                                    city,
                                    state,
                                    country,
                                    zip_code,
                                    role,
                                    status,
                                    is_email_verified,
                                    is_phone_verified,
                                    is_active,
                                    registration_date,
                                    last_login_date,
                                    storage_size_bytes,
                                    created_by,
                                    created_date
                                FROM livegen.user_registration
                                WHERE is_delete = false
                                  AND email = @userEmail
                                ORDER BY id DESC;";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@userEmail", userEmail));
                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }
        }

        // GET BY ID
        public async Task<Dictionary<string, object>?> GetUserByIdAsync(string recordId)
        {
            try
            {
                string sql = @"
                                SELECT
                                    record_id,
                                    client_id,
                                    client_code,
                                    first_name,
                                    last_name,
                                    email,
                                    mobile_number,
                                    phone_number,
                                    gender,
                                    date_of_birth,
                                    permanent_address,
                                    current_address,
                                    city,
                                    state,
                                    country,
                                    zip_code,
                                    role,
                                    status,
                                    is_email_verified,
                                    is_phone_verified,
                                    is_active,
                                    registration_date,
                                    last_login_date,
                                    storage_size_bytes
                                FROM livegen.user_registration
                                WHERE record_id = @recordId
                                  AND is_delete = false
                                LIMIT 1;";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));

                return list.FirstOrDefault();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

        }

        public async Task<Dictionary<string, object>> InsertUserAsync(Dictionary<string, object> data)
        {

            string checkAlreadyExists = @"
                                          SELECT record_id
                                          FROM livegen.user_registration
                                          WHERE email = @email
                                            AND is_delete = false
                                          ORDER BY id DESC
                                          LIMIT 1;";

            var alreadyExistsResult = await _pgSqlQueryExecutor.ScalarAsync(
                                                                checkAlreadyExists,
                                                                new NpgsqlParameter("@email", data["Email"].ToString())
                                                              );

            if (alreadyExistsResult == null)
            {
                // Safe to insert
                _pgSqlQueryExecutor.ApplyPasswordRule(data);
                _pgSqlQueryExecutor.ApplyCommonDefaults(data, true);
                string checkCreatedSchema = await _pgSqlQueryExecutor.GenerateUniqueSchemaAsync(data, true);
                await _pgSqlQueryExecutor.EnsureStickyNotesTableAsync(checkCreatedSchema);
                await _pgSqlQueryExecutor.EnsureKnowledgeHubTableAsync(checkCreatedSchema);
                await _pgSqlQueryExecutor.EnsureCalendarEventsTableAsync(checkCreatedSchema);
                await _pgSqlQueryExecutor.EnsureWhiteboardTablesAsync(checkCreatedSchema);

                string insertResult = await _pgSqlQueryExecutor.DynamicInsertAsync("livegen", "user_registration", data);
                string createdBy = data.TryGetValue("Email", out var emailObj) ? emailObj?.ToString() ?? string.Empty : string.Empty;
                string adminRoleId = await EnsureAdminRoleForSchemaAsync(checkCreatedSchema, createdBy);

                if (!string.IsNullOrWhiteSpace(adminRoleId) && Guid.TryParse(insertResult, out var userRecordId) && Guid.TryParse(adminRoleId, out var roleRecordId))
                {
                    string assignRoleSql = @"
                        UPDATE livegen.user_registration
                        SET role_id = @roleId,
                            updated_date = CURRENT_TIMESTAMP,
                            updated_by = @updatedBy
                        WHERE record_id = @recordId
                          AND is_delete = false;";

                    await _pgSqlQueryExecutor.ExecuteAsync(
                        assignRoleSql,
                        new NpgsqlParameter("@roleId", roleRecordId),
                        new NpgsqlParameter("@updatedBy", string.IsNullOrWhiteSpace(createdBy) ? "system" : createdBy),
                        new NpgsqlParameter("@recordId", userRecordId)
                    );
                }

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "User created successfully" },
                    { ApiResultKeys.ResultGuid, insertResult }
                };
            }
            else
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "User already exists" },
                    { ApiResultKeys.ResultGuid, alreadyExistsResult }
                };
            }

        }

        private async Task<string> EnsureAdminRoleForSchemaAsync(string userSchemaName, string createdBy)
        {
            if (string.IsNullOrWhiteSpace(userSchemaName))
                return string.Empty;

            const string ensureColumnSql = @"
                ALTER TABLE livegen.roles
                ADD COLUMN IF NOT EXISTS user_schema_name TEXT;";

            await _pgSqlQueryExecutor.ExecuteAsync(ensureColumnSql);

            string existingRoleSql = @"
                SELECT record_id
                FROM livegen.roles
                WHERE is_delete = false
                  AND user_schema_name = @userSchemaName
                  AND lower(name) = 'admin'
                ORDER BY id ASC
                LIMIT 1;";

            object existingRoleId = await _pgSqlQueryExecutor.ScalarAsync(
                existingRoleSql,
                new NpgsqlParameter("@userSchemaName", userSchemaName));

            if (existingRoleId != null)
                return existingRoleId.ToString() ?? string.Empty;

            string insertRoleSql = @"
                INSERT INTO livegen.roles
                    (record_id, name, description, is_active, is_delete, created_by, created_date, user_schema_name)
                VALUES
                    (gen_random_uuid(), @name, @description, true, false, @createdBy, CURRENT_TIMESTAMP, @userSchemaName)
                RETURNING record_id;";

            object newRoleId = await _pgSqlQueryExecutor.ScalarAsync(
                insertRoleSql,
                new NpgsqlParameter("@name", "Admin"),
                new NpgsqlParameter("@description", "Default administrator role"),
                new NpgsqlParameter("@createdBy", string.IsNullOrWhiteSpace(createdBy) ? "system" : createdBy),
                new NpgsqlParameter("@userSchemaName", userSchemaName));

            return newRoleId?.ToString() ?? string.Empty;
        }

        private async Task<string> EnsureUserRoleForSchemaAsync(string userSchemaName, string createdBy)
        {
            if (string.IsNullOrWhiteSpace(userSchemaName))
                return string.Empty;

            const string ensureRoleSchemaColumnSql = @"
                ALTER TABLE livegen.roles
                ADD COLUMN IF NOT EXISTS user_schema_name TEXT;";

            await _pgSqlQueryExecutor.ExecuteAsync(ensureRoleSchemaColumnSql);

            const string existingRoleSql = @"
                SELECT record_id
                FROM livegen.roles
                WHERE is_delete = false
                  AND user_schema_name = @userSchemaName
                  AND lower(name) = 'user'
                ORDER BY id ASC
                LIMIT 1;";

            object existingRoleId = await _pgSqlQueryExecutor.ScalarAsync(
                existingRoleSql,
                new NpgsqlParameter("@userSchemaName", userSchemaName));

            if (existingRoleId != null)
                return existingRoleId.ToString() ?? string.Empty;

            const string insertRoleSql = @"
                INSERT INTO livegen.roles
                    (record_id, name, description, is_active, is_delete, created_by, created_date, user_schema_name)
                VALUES
                    (gen_random_uuid(), @name, @description, true, false, @createdBy, CURRENT_TIMESTAMP, @userSchemaName)
                RETURNING record_id;";

            object newRoleId = await _pgSqlQueryExecutor.ScalarAsync(
                insertRoleSql,
                new NpgsqlParameter("@name", "User"),
                new NpgsqlParameter("@description", "Default portal user role"),
                new NpgsqlParameter("@createdBy", string.IsNullOrWhiteSpace(createdBy) ? "system" : createdBy),
                new NpgsqlParameter("@userSchemaName", userSchemaName));

            return newRoleId?.ToString() ?? string.Empty;
        }

        public async Task<Dictionary<string, object>> InsertPortalUserAsync(Dictionary<string, object> data)
        {
            if (data == null || data.Count == 0)
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Invalid payload" }
                };
            }

            string currentUserEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            string currentUserSchema = await ResolveCurrentUserSchemaAsync(currentUserEmail);

            if (string.IsNullOrWhiteSpace(currentUserSchema))
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Main user schema not found." }
                };
            }

            if (!data.TryGetValue("Email", out var emailObj) || string.IsNullOrWhiteSpace(emailObj?.ToString()))
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Email is required" }
                };
            }

            string email = emailObj.ToString() ?? string.Empty;

            if (!data.ContainsKey("Role") || string.IsNullOrWhiteSpace(data["Role"]?.ToString()))
            {
                data["Role"] = "portaluser";
            }

            if (!data.ContainsKey("Status") || string.IsNullOrWhiteSpace(data["Status"]?.ToString()))
            {
                data["Status"] = "Active";
            }

            bool webLogin = GetBoolFromAny(data, "WebLogin", true);

            //// Portal UI sends TenantCode while user_registration uses client_code via common defaults.
            //if (!data.ContainsKey("ClientCode") && data.TryGetValue("TenantCode", out var tenantCodeObj))
            //{
            //    var tenantCode = tenantCodeObj?.ToString();
            //    if (!string.IsNullOrWhiteSpace(tenantCode))
            //    {
            //        data["ClientCode"] = tenantCode;
            //    }
            //}

            string checkAlreadyExists = @"
                                          SELECT record_id
                                          FROM livegen.user_registration
                                          WHERE lower(email) = lower(@email)
                                            AND is_delete = false
                                          ORDER BY id DESC
                                          LIMIT 1;";

            var alreadyExistsResult = await _pgSqlQueryExecutor.ScalarAsync(
                checkAlreadyExists,
                new NpgsqlParameter("@email", email)
            );

            if (alreadyExistsResult != null)
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "User already exists" },
                    { ApiResultKeys.ResultGuid, alreadyExistsResult }
                };
            }

            if (!data.ContainsKey("Password") || string.IsNullOrWhiteSpace(data["Password"]?.ToString()))
            {
                data["Password"] = PasswordHashService.GeneratePassword(10);
            }

            _pgSqlQueryExecutor.ApplyPasswordRule(data);
            _pgSqlQueryExecutor.ApplyCommonDefaults(data, true);

            // Force sub-users to use the logged-in main user's schema.
            data["UserSchemaName"] = currentUserSchema;
            data["created_by"] = string.IsNullOrWhiteSpace(currentUserEmail) ? email : currentUserEmail;
            data["IsDelete"] = false;
            data["WebLogin"] = webLogin;

            string createdBy = string.IsNullOrWhiteSpace(currentUserEmail) ? email : currentUserEmail;
            string userRoleId = await EnsureUserRoleForSchemaAsync(currentUserSchema, createdBy);
            if (!Guid.TryParse(userRoleId, out var userRoleRecordId))
            {
                throw new InvalidOperationException("Unable to resolve the default User role for the portal user's schema.");
            }
            data["RoleId"] = userRoleRecordId;

            string insertResult = await _pgSqlQueryExecutor.DynamicInsertAsync("livegen", "user_registration", data);

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Portal user created successfully" },
                { ApiResultKeys.ResultGuid, insertResult }
            };
        }

        public async Task<List<Dictionary<string, object>>> GetPortalUsersAsync()
        {
            string currentUserEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            string currentUserSchema = await ResolveCurrentUserSchemaAsync(currentUserEmail);

            if (string.IsNullOrWhiteSpace(currentUserSchema))
            {
                return new List<Dictionary<string, object>>();
            }

            string sql = @"
                SELECT
                    record_id,
                    first_name,
                    last_name,
                    email,
                    mobile_number,
                    client_code,
                    user_schema_name,
                    role,
                    status,
                    is_active,
                    registration_date,                   
                    web_login,
                    created_by,
                    created_date
                FROM livegen.user_registration
                WHERE is_delete = false
                  AND lower(coalesce(role, '')) = 'portaluser'
                  AND user_schema_name = @currentSchema
                ORDER BY id DESC;";

            return await _pgSqlQueryExecutor.QueryListAsync(
                sql,
                new NpgsqlParameter("@currentSchema", currentUserSchema)
            );
        }

        public async Task<Dictionary<string, object>> UpdatePortalUserAsync(Dictionary<string, object> data)
        {
            if (!data.TryGetValue("RecordId", out var recordIdObj) || !Guid.TryParse(recordIdObj?.ToString(), out var recordId))
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Valid RecordId is required" }
                };
            }

            string currentUserEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            string currentUserSchema = await ResolveCurrentUserSchemaAsync(currentUserEmail);

            if (string.IsNullOrWhiteSpace(currentUserSchema))
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Main user schema not found." }
                };
            }

            string GetStr(string key) => data.TryGetValue(key, out var value) ? value?.ToString() ?? string.Empty : string.Empty;
            if (!string.IsNullOrWhiteSpace(GetStr("Password")))
            {
                _pgSqlQueryExecutor.ApplyPasswordRule(data);
            }

            object passwordHash = data.TryGetValue("password_hash", out var hashValue)
                ? hashValue
                : DBNull.Value;
            object passwordSalt = data.TryGetValue("salt", out var saltValue)
                ? saltValue
                : DBNull.Value;

            string sql = @"
                UPDATE livegen.user_registration
                SET
                    first_name = @firstName,
                    last_name = @lastName,
                    mobile_number = @mobileNumber,
                    password_hash = COALESCE(@passwordHash, password_hash),
                    salt = COALESCE(@passwordSalt, salt),
                    status = @status,
                    is_active = @isActive,
                    web_login = @webLogin,
                    updated_date = CURRENT_TIMESTAMP,
                    updated_by = @updatedBy
                WHERE record_id = @recordId
                  AND is_delete = false
                                    AND lower(coalesce(role, '')) = 'portaluser'
                  AND user_schema_name = @currentSchema;";

            bool isActive = GetBoolFromAny(data, "IsActive", true);
            bool webLogin = GetBoolFromAny(data, "WebLogin", true);
            string status = isActive ? "Active" : "Inactive";

            int rowsAffected = await _pgSqlQueryExecutor.ExecuteAsync(
                sql,
                new NpgsqlParameter("@firstName", GetStr("FirstName")),
                new NpgsqlParameter("@lastName", GetStr("LastName")),
                new NpgsqlParameter("@mobileNumber", GetStr("MobileNumber")),
                new NpgsqlParameter("@passwordHash", NpgsqlTypes.NpgsqlDbType.Text) { Value = passwordHash },
                new NpgsqlParameter("@passwordSalt", NpgsqlTypes.NpgsqlDbType.Text) { Value = passwordSalt },
                new NpgsqlParameter("@status", status),
                new NpgsqlParameter("@isActive", isActive),
                new NpgsqlParameter("@webLogin", webLogin),
                new NpgsqlParameter("@updatedBy", string.IsNullOrWhiteSpace(currentUserEmail) ? "system" : currentUserEmail),
                new NpgsqlParameter("@recordId", recordId),
                new NpgsqlParameter("@currentSchema", currentUserSchema)
            );

            if (rowsAffected == 0) 
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Portal user not found" }
                };
            }

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Portal user updated successfully" },
                { ApiResultKeys.RowsAffected, rowsAffected }
            };
        }

        public async Task<Dictionary<string, object>> DeletePortalUserAsync(string recordId)
        {
            if (!Guid.TryParse(recordId, out var recordGuid))
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Invalid RecordId format" }
                };
            }

            string currentUserEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            string currentUserSchema = await ResolveCurrentUserSchemaAsync(currentUserEmail);

            if (string.IsNullOrWhiteSpace(currentUserSchema))
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Main user schema not found." }
                };
            }

            string sql = @"
                UPDATE livegen.user_registration
                SET
                    is_delete = true,
                    is_active = false,
                    role_id = NULL,
                    updated_date = CURRENT_TIMESTAMP,
                    updated_by = @updatedBy
                WHERE record_id = @recordId
                  AND is_delete = false
                                    AND lower(coalesce(role, '')) = 'portaluser'
                  AND user_schema_name = @currentSchema;";

            int rowsAffected = await _pgSqlQueryExecutor.ExecuteAsync(
                sql,
                new NpgsqlParameter("@updatedBy", string.IsNullOrWhiteSpace(currentUserEmail) ? "system" : currentUserEmail),
                new NpgsqlParameter("@recordId", recordGuid),
                new NpgsqlParameter("@currentSchema", currentUserSchema)
            );

            if (rowsAffected == 0)
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Portal user not found" }
                };
            }

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Portal user deleted successfully" },
                { ApiResultKeys.RowsAffected, rowsAffected },
                { ApiResultKeys.RecordId, recordId }
            };
        }

        private async Task<string> ResolveCurrentUserSchemaAsync(string userEmail)
        {
            string schemaFromToken = _headerTokenValidationService.GetUserSchemaName() ?? string.Empty;
            if (!string.IsNullOrWhiteSpace(schemaFromToken))
            {
                return schemaFromToken;
            }

            if (string.IsNullOrWhiteSpace(userEmail))
            {
                return string.Empty;
            }

            string sql = @"
                SELECT user_schema_name
                FROM livegen.user_registration
                WHERE email = @userEmail
                  AND is_delete = false
                ORDER BY id DESC
                LIMIT 1;";

            object schemaObj = await _pgSqlQueryExecutor.ScalarAsync(sql, new NpgsqlParameter("@userEmail", userEmail));
            return schemaObj?.ToString() ?? string.Empty;
        }

        private static bool GetBoolFromAny(Dictionary<string, object> data, string key, bool fallback)
        {
            if (!data.TryGetValue(key, out var raw) || raw is null)
            {
                return fallback;
            }

            if (raw is bool boolValue)
            {
                return boolValue;
            }

            if (raw is int intValue)
            {
                return intValue == 1;
            }

            if (raw is long longValue)
            {
                return longValue == 1;
            }

            string text = raw.ToString()?.Trim().ToLowerInvariant() ?? string.Empty;
            if (text == "true" || text == "1")
            {
                return true;
            }

            if (text == "false" || text == "0")
            {
                return false;
            }

            return fallback;
        }

        // UPDATE
        public async Task<Dictionary<string, object>> UpdateUserAsync(Dictionary<string, object> data)
        {

            string checkAlreadyExists = @"
                                          SELECT record_id
                                          FROM livegen.user_registration
                                          WHERE email = @email
                                            AND is_delete = false
                                          ORDER BY id DESC
                                          LIMIT 1;";

            object alreadyExistsResult = await _pgSqlQueryExecutor.ScalarAsync( checkAlreadyExists,
                                                                  new NpgsqlParameter("@email", data["Email"].ToString())
                                                                );

            if (alreadyExistsResult == null)
            {
                // Safe to insert
                //_pgSqlQueryExecutor.ApplyPasswordRule(data);
                _pgSqlQueryExecutor.ApplyCommonDefaults(data, true);

                int insertResult = await _pgSqlQueryExecutor.DynamicUpdateAsync("livegen", "user_registration", data);

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "User updated successfully" },
                    { ApiResultKeys.ResultGuid, insertResult }
                };
            }
            else
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "User already exists" },
                    { ApiResultKeys.ResultGuid, alreadyExistsResult }
                };
            }
        }

        // GET BY EMAIL
        public async Task<Dictionary<string, object>?> GetUserByEmailAsync(string email)
        {
            try
            {
                string sql = @"
                                SELECT
                                    record_id,
                                    client_id,
                                    client_code,
                                    first_name,
                                    last_name,
                                    email,
                                    mobile_number,
                                    phone_number,
                                    gender,
                                    date_of_birth,
                                    permanent_address,
                                    current_address,
                                    city,
                                    state,
                                    country,
                                    zip_code,
                                    role,
                                    status,
                                    is_email_verified,
                                    is_phone_verified,
                                    is_active,
                                    registration_date,
                                    last_login_date,
                                                                        storage_size_bytes,
                                    profile_photo
                                FROM livegen.user_registration
                                WHERE email = @email
                                  AND is_delete = false
                                LIMIT 1;";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@email", email));
                return list.FirstOrDefault();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByEmailAsync: {ex.Message}");
                throw;
            }
        }

        // REGISTER WITH OTP  verifies OTP from email_jobs, then creates the user
        public async Task<Dictionary<string, object>> RegisterWithOTPAsync(Dictionary<string, object> data)
        {
            string email = data.ContainsKey("Email") ? data["Email"]?.ToString() ?? "" : "";
            string otp = data.ContainsKey("OTP") ? data["OTP"]?.ToString() ?? "" : "";
            string? generatedDefaultPassword = null;

            if (string.IsNullOrWhiteSpace(email) && data.TryGetValue("email", out var emailRaw))
                email = emailRaw?.ToString() ?? "";

            if (string.IsNullOrWhiteSpace(otp) && data.TryGetValue("Otp", out var otpRaw))
                otp = otpRaw?.ToString() ?? "";

            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(otp))
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Email and OTP are required" }
                };

            // Verify latest OTP exists in email_jobs and was created within the last 5 minutes
            string verifyOtpSql = @"
                SELECT id
                FROM livegen.email_jobs
                WHERE to_email  = @email
                  AND otp       = @otp
                  AND email_type = 'OTP'
                  AND is_delete = false
                  AND created_date >= (NOW() AT TIME ZONE 'UTC') - INTERVAL '5 minutes'
                ORDER BY created_date DESC
                LIMIT 1";

            var otpId = await _pgSqlQueryExecutor.ScalarAsync(
                verifyOtpSql,
                new NpgsqlParameter("@email", email),
                new NpgsqlParameter("@otp",   otp)
            );

            if (otpId == null)
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Invalid or expired OTP. Please request a new one." }
                };

            // Remove one-time values from payload before user insert.
            data.Remove("OTP");
            data.Remove("Otp");
            data.Remove("otp");
            data.Remove("ConfirmPassword");
            data.Remove("confirmPassword");

            if (!data.ContainsKey("Password") && data.TryGetValue("password", out var lowerPasswordRaw))
                data["Password"] = lowerPasswordRaw;

            data.Remove("password");

            // OTP-only registration: if password is not provided, assign a strong random fallback.
            // User can later set/change their password from profile settings.
            if (!data.TryGetValue("Password", out var passwordRaw) || string.IsNullOrWhiteSpace(passwordRaw?.ToString()))
            {
                generatedDefaultPassword = GenerateFallbackPassword();
                data["Password"] = generatedDefaultPassword;
            }

            var registerResult = await InsertUserAsync(data);

            if (registerResult.TryGetValue(ApiResultKeys.ResultStatus, out var statusObj) &&
                string.Equals(statusObj?.ToString(), ResultStatus.Success.ToString(), StringComparison.OrdinalIgnoreCase))
            {
                try
                {
                    string consumeOtpSql = @"
                        UPDATE livegen.email_jobs
                        SET is_delete = true,
                            updated_date = CURRENT_TIMESTAMP,
                            updated_by = @updatedBy
                        WHERE id = @id
                          AND is_delete = false;";

                    await _pgSqlQueryExecutor.ExecuteAsync(
                        consumeOtpSql,
                        new NpgsqlParameter("@id", Convert.ToInt64(otpId)),
                        new NpgsqlParameter("@updatedBy", email)
                    );
                }
                catch (Exception ex)
                {
                    Debug.WriteLine($"OTP consume skipped: {ex.Message}");
                }

                if (!string.IsNullOrWhiteSpace(generatedDefaultPassword))
                {
                    try
                    {
                        await QueueDefaultPasswordEmailAsync(email, generatedDefaultPassword);
                    }
                    catch (Exception ex)
                    {
                        Debug.WriteLine($"Default password email queue skipped: {ex.Message}");
                    }
                }
            }

            return registerResult;
        }

        private static string GenerateFallbackPassword()
        {
            const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
            Span<byte> randomBytes = stackalloc byte[16];
            RandomNumberGenerator.Fill(randomBytes);

            char[] output = new char[randomBytes.Length];
            for (int i = 0; i < randomBytes.Length; i++)
                output[i] = chars[randomBytes[i] % chars.Length];

            return new string(output);
        }

        private async Task QueueDefaultPasswordEmailAsync(string email, string generatedPassword)
        {
            string bodyText = $@"Hi <a href='#'>{email}</a>,<br><br>
Your account has been created successfully using OTP verification.<br><br>
Your temporary default password is: <b>{generatedPassword}</b><br><br>
Please sign in and change this password from your profile settings immediately for security.<br><br>";

            var emailJob = new Dictionary<string, object>
            {
                { "ToEmail", email },
                { "CcEmail", string.Empty },
                { "BccEmail", string.Empty },
                { "EmailSubject", "Your Default Password" },
                { "EmailBody", bodyText },
                { "EmailType", "DEFAULT_PASSWORD" },
                { "FromEmail", "livegenformengine@gmail.com" },
                { "CreatedAt", DateTime.UtcNow }
            };

            _pgSqlQueryExecutor.ApplyCommonDefaults(emailJob, true);
            await _pgSqlQueryExecutor.DynamicInsertAsync("livegen", "email_jobs", emailJob);
        }

        // PROFILE UPDATE (only updatable profile fields, never touches password / role / email)
        public async Task<Dictionary<string, object>> ProfileUpdateAsync(Dictionary<string, object> data)
        {
            try
            {
                if (!data.TryGetValue("RecordId", out var recordIdRaw) || string.IsNullOrWhiteSpace(recordIdRaw?.ToString()))
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "RecordId is required" }
                    };

                if (!Guid.TryParse(recordIdRaw.ToString(), out Guid recordId))
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "Invalid RecordId format" }
                    };

                string sql = @"
                    UPDATE livegen.user_registration SET
                        first_name        = @firstName,
                        last_name         = @lastName,
                        mobile_number     = @mobileNumber,
                        phone_number      = @phoneNumber,
                        gender            = @gender,
                        date_of_birth     = @dateOfBirth,
                        permanent_address = @permanentAddress,
                        current_address   = @currentAddress,
                        city              = @city,
                        state             = @state,
                        country           = @country,
                        zip_code          = @zipCode,
                        profile_photo     = @profilePhoto,
                        updated_date      = CURRENT_TIMESTAMP,
                        updated_by        = @updatedBy
                    WHERE record_id = @recordId
                      AND is_delete = false;";

                string GetStr(string key) =>
                    data.TryGetValue(key, out var v) ? v?.ToString() ?? string.Empty : string.Empty;

                object ParseDate(string key)
                {
                    var raw = GetStr(key);
                    if (string.IsNullOrWhiteSpace(raw)) return DBNull.Value;
                    return DateTime.TryParse(raw, out var dt) ? (object)dt : DBNull.Value;
                }

                int rows = await _pgSqlQueryExecutor.ExecuteAsync(sql,
                    new NpgsqlParameter("@recordId",         recordId),
                    new NpgsqlParameter("@firstName",        GetStr("FirstName")),
                    new NpgsqlParameter("@lastName",         GetStr("LastName")),
                    new NpgsqlParameter("@mobileNumber",     GetStr("MobileNumber")),
                    new NpgsqlParameter("@phoneNumber",      GetStr("PhoneNumber")),
                    new NpgsqlParameter("@gender",           GetStr("Gender")),
                    new NpgsqlParameter("@dateOfBirth",      ParseDate("DateOfBirth")),
                    new NpgsqlParameter("@permanentAddress", GetStr("PermanentAddress")),
                    new NpgsqlParameter("@currentAddress",   GetStr("CurrentAddress")),
                    new NpgsqlParameter("@city",             GetStr("City")),
                    new NpgsqlParameter("@state",            GetStr("State")),
                    new NpgsqlParameter("@country",          GetStr("Country")),
                    new NpgsqlParameter("@zipCode",          GetStr("ZipCode")),
                    new NpgsqlParameter("@profilePhoto",     GetStr("ProfilePhoto")),
                    new NpgsqlParameter("@updatedBy",        GetStr("Email"))
                );

                if (rows == 0)
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "User not found or already deleted" }
                    };

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "Profile updated successfully" },
                    { ApiResultKeys.RowsAffected, rows }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in ProfileUpdateAsync: {ex.Message}");
                throw;
            }
        }

        // DELETE (Soft)
        public async Task<Dictionary<string, object>> DeleteUserAsync(string recordId)
        {
            try
            {
                if (!Guid.TryParse(recordId, out Guid clientGuid))
                {
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "Invalid RecordId format" }
                    };
                }

                string sql = @"
                               UPDATE livegen.user_registration
                               SET
                                   is_delete = true,
                                   is_active = false,
                                   updated_date = CURRENT_TIMESTAMP,
                                   updated_by = 'system'
                               WHERE record_id = @recordId;";

                int rowsAffected = await _pgSqlQueryExecutor.ExecuteAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));

                if (rowsAffected == 0)
                {
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "User not found or already deleted" }
                    };
                }

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "User deleted successfully" },
                    { ApiResultKeys.RowsAffected, rowsAffected },
                    { ApiResultKeys.RecordId, recordId }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in InsertUserAsync: {ex.Message}");
                throw;
            }
        }

        // GET AI CREDENTIALS  returns ai_account and ai_token for a given user
        public async Task<(string? AiAccount, string? AiToken)> GetAiCredentialsAsync(string email)
        {
            string sql = @"
                SELECT ai_account, ai_token
                FROM livegen.user_registration
                WHERE email = @email
                  AND is_delete = false
                LIMIT 1;";

            var rows = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@email", email));
            var row  = rows.FirstOrDefault();
            if (row == null) return (null, null);

            string? aiAccount = row.TryGetValue("AiAccount", out var a) ? a?.ToString() : null;
            string? aiToken   = row.TryGetValue("AiToken",   out var t) ? t?.ToString() : null;
            return (string.IsNullOrWhiteSpace(aiAccount) ? null : aiAccount,
                    string.IsNullOrWhiteSpace(aiToken)   ? null : aiToken);
        }

        // UPDATE AI CREDENTIALS  lets a user save their own ai_account and ai_token
        public async Task<bool> UpdateAiCredentialsAsync(string email, string? aiAccount, string? aiToken)
        {
            string sql = @"
                UPDATE livegen.user_registration
                SET ai_account   = @aiAccount,
                    ai_token     = @aiToken,
                    updated_date = CURRENT_TIMESTAMP,
                    updated_by   = @email
                WHERE email = @email
                  AND is_delete = false;";

            int rows = await _pgSqlQueryExecutor.ExecuteAsync(sql,
                new NpgsqlParameter("@aiAccount", (object?)aiAccount ?? DBNull.Value),
                new NpgsqlParameter("@aiToken",   (object?)aiToken   ?? DBNull.Value),
                new NpgsqlParameter("@email",     email)
            );
            return rows > 0;
        }

        // CHANGE PASSWORD  verifies current password, then updates hash + salt
        public async Task<Dictionary<string, object>> ChangePasswordAsync(string email, string currentPassword, string newPassword)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(newPassword))
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "Email and new password are required" }
                    };

                // 1. Fetch current hash and salt
                string fetchSql = @"
                    SELECT password_hash, salt
                    FROM livegen.user_registration
                    WHERE email = @email
                      AND is_delete = false
                    LIMIT 1;";

                var rows = await _pgSqlQueryExecutor.QueryListAsync(fetchSql, new NpgsqlParameter("@email", email));

                if (rows == null || rows.Count == 0)
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "User not found" }
                    };

                var user = rows[0];
                string storedHash = user.TryGetValue("PasswordHash", out var h) ? h?.ToString() ?? "" : "";
                string storedSalt = user.TryGetValue("Salt", out var s) ? s?.ToString() ?? "" : "";
                bool hasStoredPassword = !string.IsNullOrWhiteSpace(storedHash) && !string.IsNullOrWhiteSpace(storedSalt);

                // 2. Verify current password only when one already exists.
                if (hasStoredPassword)
                {
                    if (string.IsNullOrWhiteSpace(currentPassword)
                        || !_passwordHashService.VerifyPassword(currentPassword, storedHash, storedSalt))
                        return new Dictionary<string, object>
                        {
                            { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                            { ApiResultKeys.ResultMessage, "Current password is incorrect" }
                        };
                }

                // 3. Hash new password
                var newHash = _passwordHashService.PasswordConvertInHashAndSalt(newPassword);

                // 4. Update DB
                string updateSql = @"
                    UPDATE livegen.user_registration
                    SET password_hash = @passwordHash,
                        salt          = @salt,
                        updated_date  = CURRENT_TIMESTAMP,
                        updated_by    = @email
                    WHERE email = @email
                      AND is_delete = false;";

                int rows2 = await _pgSqlQueryExecutor.ExecuteAsync(updateSql,
                    new NpgsqlParameter("@passwordHash", newHash.PasswordHash),
                    new NpgsqlParameter("@salt",         newHash.PasswordSalt),
                    new NpgsqlParameter("@email",        email)
                );

                if (rows2 == 0)
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "Password update failed" }
                    };

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "Password changed successfully" }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in ChangePasswordAsync: {ex.Message}");
                throw;
            }
        }

    }
}

//Sample insert request

//{

//    "FirstName": "sandeep",
//      "LastName": "kulkarni",
//      "Email": "sandeep.kulkarni@qubesense.com",
//      "MobileNumber": "9975263368",
//      "PhoneNumber": "9975263368",
//      "Gender": "male",
//      "DateOfBirth": "1990-05-10",
//      "PermanentAddress": "Pune",
//      "CurrentAddress": "Pune",
//      "City": "Pune",
//      "State": "Maharashtra",
//      "Country": "India",
//      "ZipCode": 411023,
//      "Role": "Admin",
//        "Password": "9975263368"
//    }
