using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Controllers;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Diagnostics;

namespace LiveGenFormEngineServer.Repository
{
    public class RoleRepository
    {
        private readonly string _connectionString;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;

        public RoleRepository(SqlConnectionService sqlConnectionService,
                              PgSqlQueryExecutor pgSqlQueryExecutor,
                              IHeaderTokenValidationService headerTokenValidationService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
        }

        private async Task<string> ResolveCurrentUserSchemaAsync()
        {
            string schemaFromToken = _headerTokenValidationService.GetUserSchemaName() ?? string.Empty;
            if (!string.IsNullOrWhiteSpace(schemaFromToken))
                return schemaFromToken;

            string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(userEmail))
                return string.Empty;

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

        private async Task EnsureRoleSchemaColumnSafeAsync()
        {
            const string sql = @"
                ALTER TABLE livegen.roles
                ADD COLUMN IF NOT EXISTS user_schema_name TEXT;

                UPDATE livegen.roles r
                SET user_schema_name = ur.user_schema_name
                FROM livegen.user_registration ur
                WHERE r.user_schema_name IS NULL
                  AND r.created_by IS NOT NULL
                  AND lower(ur.email) = lower(r.created_by)
                  AND ur.is_delete = false
                  AND coalesce(ur.user_schema_name, '') <> '';

                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1
                        FROM pg_constraint
                        WHERE conname = 'roles_name_key'
                          AND conrelid = 'livegen.roles'::regclass
                    ) THEN
                        ALTER TABLE livegen.roles DROP CONSTRAINT roles_name_key;
                    END IF;
                END $$;

                CREATE UNIQUE INDEX IF NOT EXISTS ux_roles_user_schema_name_lower_name_active
                ON livegen.roles (user_schema_name, lower(name))
                WHERE is_delete = false AND user_schema_name IS NOT NULL;";

            try
            {
                using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();
                using var cmd = new NpgsqlCommand(sql, conn);
                await cmd.ExecuteNonQueryAsync();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Skipping roles.user_schema_name migration: {ex.Message}");
            }
        }

        private async Task<bool> RoleBelongsToCurrentSchemaAsync(string roleId, string currentSchema)
        {
            string sql = @"
                SELECT 1
                FROM livegen.roles
                WHERE record_id = @roleId
                  AND is_delete = false
                  AND user_schema_name = @currentSchema
                LIMIT 1;";

            object value = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@roleId", new Guid(roleId)),
                new NpgsqlParameter("@currentSchema", currentSchema));

            return value != null;
        }

        // ------------------------------------------------------------------
        // ROLES CRUD
        // ------------------------------------------------------------------

        public async Task<List<Dictionary<string, object>>> GetAllRolesAsync()
        {
            try
            {
                await EnsureRoleSchemaColumnSafeAsync();
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                    return new List<Dictionary<string, object>>();

                // Alias is_active/created_by/created_date so they are not stripped
                // by DataConversionHelper.notIncludeColumns.
                string sql = @"
                    SELECT record_id, name, description,
                           is_active    AS active,
                           created_by   AS creator,
                           created_date AS creation_date
                    FROM livegen.roles
                    WHERE is_delete = false
                      AND user_schema_name = @currentSchema
                    ORDER BY id ASC;";

                return await _pgSqlQueryExecutor.QueryListAsync(
                    sql,
                    new NpgsqlParameter("@currentSchema", currentSchema));
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetAllRolesAsync: {ex.Message}");
                throw;
            }
        }

        public async Task<Dictionary<string, object>?> GetRoleByIdAsync(string recordId)
        {
            try
            {
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                    return null;

                string sql = @"
                    SELECT record_id, name, description,
                           is_active    AS active,
                           created_by   AS creator,
                           created_date AS creation_date
                    FROM livegen.roles
                    WHERE record_id = @recordId
                      AND is_delete = false
                      AND user_schema_name = @currentSchema
                    LIMIT 1;";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql,
                    new NpgsqlParameter("@recordId", new Guid(recordId)),
                    new NpgsqlParameter("@currentSchema", currentSchema));

                return list.FirstOrDefault();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetRoleByIdAsync: {ex.Message}");
                throw;
            }
        }

        public async Task<Dictionary<string, object>> InsertRoleAsync(Dictionary<string, object> data)
        {
            try
            {
                await EnsureRoleSchemaColumnSafeAsync();
                string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "User schema not found" }
                    };
                }

                string nameCheck = @"
                    SELECT record_id
                    FROM livegen.roles
                    WHERE name = @name
                      AND is_delete = false
                      AND user_schema_name = @currentSchema
                    LIMIT 1;";
                var exists = await _pgSqlQueryExecutor.ScalarAsync(nameCheck,
                    new NpgsqlParameter("@name", data["Name"].ToString()),
                    new NpgsqlParameter("@currentSchema", currentSchema));

                if (exists != null)
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "Role with this name already exists" }
                    };

                // Build a clean insert dict - only columns that exist in livegen.roles
                // Do NOT call ApplyCommonDefaults (it adds client_id/client_code which don't exist
                // in this table and causes a duplicate-key error when normalizing keys to snake_case).
                var insertData = new Dictionary<string, object>
                {
                    ["Name"]        = data["Name"],
                    ["Description"] = data.TryGetValue("Description", out var desc) && desc != null ? desc : "",
                    ["IsActive"]    = data.TryGetValue("IsActive", out var active) && active != null ? active : (object)true,
                    ["UserSchemaName"] = currentSchema,
                    ["CreatedBy"]   = userEmail,
                    ["IsDelete"]    = false
                };

                string insertedId = await _pgSqlQueryExecutor.DynamicInsertAsync("livegen", "roles", insertData);
                return new Dictionary<string, object>
                {
                    { "ResultStatus", "Success" },
                    { "ResultMessage", "Role created successfully" },
                    { "ResultGuid", insertedId }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in InsertRoleAsync: {ex.Message}");
                throw;
            }
        }

        public async Task<Dictionary<string, object>> UpdateRoleAsync(Dictionary<string, object> data)
        {
            try
            {
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "User schema not found" }
                    };
                }

                if (!data.TryGetValue("RecordId", out var roleRecordObj) || !Guid.TryParse(roleRecordObj?.ToString(), out var roleRecordId))
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "RecordId is required" }
                    };
                }

                bool isSameSchemaRole = await RoleBelongsToCurrentSchemaAsync(roleRecordId.ToString(), currentSchema);
                if (!isSameSchemaRole)
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "Role not found for current user schema" }
                    };
                }

                _pgSqlQueryExecutor.ApplyCommonDefaults(data, false);
                int rows = await _pgSqlQueryExecutor.DynamicUpdateAsync("livegen", "roles", data);
                return new Dictionary<string, object>
                {
                    { "ResultStatus", "Success" },
                    { "ResultMessage", "Role updated successfully" },
                    { "RowsAffected", rows }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in UpdateRoleAsync: {ex.Message}");
                throw;
            }
        }

        public async Task<Dictionary<string, object>> DeleteRoleAsync(string recordId)
        {
            try
            {
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "User schema not found" }
                    };
                }

                string sql = @"
                    UPDATE livegen.roles
                    SET is_delete = true, updated_date = NOW()
                    WHERE record_id = @recordId
                      AND user_schema_name = @currentSchema;";

                using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();
                using var cmd = new NpgsqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("@recordId", new Guid(recordId));
                cmd.Parameters.AddWithValue("@currentSchema", currentSchema);
                int rows = await cmd.ExecuteNonQueryAsync();

                return new Dictionary<string, object>
                {
                    { "ResultStatus", "Success" },
                    { "ResultMessage", "Role deleted successfully" },
                    { "RowsAffected", rows }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in DeleteRoleAsync: {ex.Message}");
                throw;
            }
        }

        // ------------------------------------------------------------------
        // ROLE-FORM ACCESS CRUD
        // ------------------------------------------------------------------

        public async Task<List<Dictionary<string, object>>> GetFormAccessByRoleAsync(string roleId)
        {
            try
            {
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                    return new List<Dictionary<string, object>>();

                await EnsureRoleAccessPermissionColumnsSafeAsync();
                var hasPermissionColumns = await HasRoleAccessPermissionColumnsAsync();

                string sql = hasPermissionColumns
                    ? @"
                    SELECT rfa.record_id, rfa.role_id, rfa.form_code,
                           rfa.is_active AS active,
                           rfa.can_insert,
                           rfa.can_update,
                           rfa.can_delete,
                              rfa.can_show_action_menu,
                              rfa.can_view_menu,
                              rfa.can_edit_menu,
                              rfa.can_share_menu,
                              rfa.can_generate_qr_menu,
                              rfa.can_email_menu,
                              rfa.can_copy_menu,
                              rfa.can_generate_pdf_menu,
                              rfa.can_export_excel_menu,
                              rfa.can_export_word_menu,
                              rfa.can_export_image_menu,
                              rfa.can_export_rtf_menu,
                              rfa.can_send_to_mobile_menu,
                           fc.client_form_name, fc.form_icon
                    FROM livegen.role_form_access rfa
                                        JOIN livegen.roles r ON r.record_id = rfa.role_id AND r.is_delete = false
                    LEFT JOIN livegen.form_css fc ON fc.form_code = rfa.form_code AND fc.is_delete = false
                                        WHERE rfa.role_id = @roleId
                                            AND rfa.is_delete = false
                                            AND r.user_schema_name = @currentSchema
                    ORDER BY rfa.id ASC;"
                    : @"
                    SELECT rfa.record_id, rfa.role_id, rfa.form_code,
                           rfa.is_active AS active,
                           true AS can_insert,
                           true AS can_update,
                           true AS can_delete,
                                    true AS can_show_action_menu,
                                    true AS can_view_menu,
                                    true AS can_edit_menu,
                                    true AS can_share_menu,
                                    true AS can_generate_qr_menu,
                                    true AS can_email_menu,
                                    true AS can_copy_menu,
                                    true AS can_generate_pdf_menu,
                                    true AS can_export_excel_menu,
                                    true AS can_export_word_menu,
                                    true AS can_export_image_menu,
                                    true AS can_export_rtf_menu,
                                    true AS can_send_to_mobile_menu,
                           fc.client_form_name, fc.form_icon
                    FROM livegen.role_form_access rfa
                                        JOIN livegen.roles r ON r.record_id = rfa.role_id AND r.is_delete = false
                    LEFT JOIN livegen.form_css fc ON fc.form_code = rfa.form_code AND fc.is_delete = false
                                        WHERE rfa.role_id = @roleId
                                            AND rfa.is_delete = false
                                            AND r.user_schema_name = @currentSchema
                    ORDER BY rfa.id ASC;";

                return await _pgSqlQueryExecutor.QueryListAsync(sql,
                                        new NpgsqlParameter("@roleId", new Guid(roleId)),
                                        new NpgsqlParameter("@currentSchema", currentSchema));
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetFormAccessByRoleAsync: {ex.Message}");
                throw;
            }
        }

        public async Task<Dictionary<string, object>> GetMyFormPermissionsAsync(string formCode)
        {
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            string currentSchema = await ResolveCurrentUserSchemaAsync();
            var denied = new Dictionary<string, object>
            {
                { "CanInsert", false },
                { "CanUpdate", false },
                { "CanDelete", false },
                { "CanShowActionMenu", false },
                { "CanViewMenu", false },
                { "CanEditMenu", false },
                { "CanShareMenu", false },
                { "CanGenerateQrMenu", false },
                { "CanEmailMenu", false },
                { "CanCopyMenu", false },
                { "CanGeneratePdfMenu", false },
                { "CanExportExcelMenu", false },
                { "CanExportWordMenu", false },
                { "CanExportImageMenu", false },
                { "CanExportRtfMenu", false },
                { "CanSendToMobileMenu", false }
            };

            if (string.IsNullOrWhiteSpace(currentSchema) || string.IsNullOrWhiteSpace(formCode))
                return denied;

            await EnsureRoleAccessPermissionColumnsSafeAsync();

            string roleSql = @"
                SELECT ur.role_id, r.name AS role_name
                FROM livegen.user_registration ur
                LEFT JOIN livegen.roles r ON r.record_id = ur.role_id
                    AND r.is_delete = false
                    AND r.user_schema_name = @currentSchema
                WHERE LOWER(ur.email) = LOWER(@userEmail)
                  AND ur.is_delete = false
                  AND ur.user_schema_name = @currentSchema
                LIMIT 1;";

            var roleRows = await _pgSqlQueryExecutor.QueryListAsync(roleSql,
                new NpgsqlParameter("@userEmail", userEmail),
                new NpgsqlParameter("@currentSchema", currentSchema));

            if (roleRows.Count == 0)
                return denied;

            string? roleId = roleRows[0].TryGetValue("RoleId", out var roleIdValue) ? roleIdValue?.ToString() : null;
            string roleName = roleRows[0].TryGetValue("RoleName", out var roleNameValue) ? roleNameValue?.ToString() ?? string.Empty : string.Empty;

            if (string.IsNullOrWhiteSpace(roleId) || string.Equals(roleName, "Admin", StringComparison.OrdinalIgnoreCase))
            {
                return new Dictionary<string, object>
                {
                    { "CanInsert", true },
                    { "CanUpdate", true },
                    { "CanDelete", true },
                    { "CanShowActionMenu", true },
                    { "CanViewMenu", true },
                    { "CanEditMenu", true },
                    { "CanShareMenu", true },
                    { "CanGenerateQrMenu", true },
                    { "CanEmailMenu", true },
                    { "CanCopyMenu", true },
                    { "CanGeneratePdfMenu", true },
                    { "CanExportExcelMenu", true },
                    { "CanExportWordMenu", true },
                    { "CanExportImageMenu", true },
                    { "CanExportRtfMenu", true },
                    { "CanSendToMobileMenu", true }
                };
            }

            if (!await HasRoleAccessPermissionColumnsAsync())
                return denied;

            string permissionSql = @"
                  SELECT rfa.can_insert, rfa.can_update, rfa.can_delete, rfa.can_show_action_menu,
                      rfa.can_view_menu, rfa.can_edit_menu, rfa.can_share_menu,
                      rfa.can_generate_qr_menu, rfa.can_email_menu, rfa.can_copy_menu,
                      rfa.can_generate_pdf_menu, rfa.can_export_excel_menu,
                      rfa.can_export_word_menu, rfa.can_export_image_menu,
                      rfa.can_export_rtf_menu, rfa.can_send_to_mobile_menu
                FROM livegen.role_form_access rfa
                JOIN livegen.roles r ON r.record_id = rfa.role_id
                    AND r.is_delete = false
                    AND r.user_schema_name = @currentSchema
                WHERE rfa.role_id = @roleId
                  AND LOWER(rfa.form_code) = LOWER(@formCode)
                  AND rfa.is_delete = false
                  AND rfa.is_active = true
                LIMIT 1;";

            var permissionRows = await _pgSqlQueryExecutor.QueryListAsync(permissionSql,
                new NpgsqlParameter("@roleId", new Guid(roleId)),
                new NpgsqlParameter("@formCode", formCode.Trim()),
                new NpgsqlParameter("@currentSchema", currentSchema));

            return permissionRows.Count > 0 ? permissionRows[0] : denied;
        }

        public async Task<Dictionary<string, object>> SaveRoleFormAccessAsync(string roleId, List<string> formCodes, List<RoleFormAccessEntryRequest> accessEntries)
        {
            try
            {
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "User schema not found" }
                    };
                }

                bool isSameSchemaRole = await RoleBelongsToCurrentSchemaAsync(roleId, currentSchema);
                if (!isSameSchemaRole)
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "Role not found for current user schema" }
                    };
                }

                await EnsureRoleAccessPermissionColumnsSafeAsync();
                var hasPermissionColumns = await HasRoleAccessPermissionColumnsAsync();

                string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
                var normalizedCodes = (formCodes ?? new List<string>())
                    .Where(c => !string.IsNullOrWhiteSpace(c))
                    .Select(c => c.Trim())
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                var entryByCode = (accessEntries ?? new List<RoleFormAccessEntryRequest>())
                    .Where(entry => !string.IsNullOrWhiteSpace(entry?.FormCode))
                    .GroupBy(entry => entry.FormCode.Trim(), StringComparer.OrdinalIgnoreCase)
                    .ToDictionary(
                        group => group.Key,
                        group => group.Last(),
                        StringComparer.OrdinalIgnoreCase
                    );

                using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();
                using var tx = await conn.BeginTransactionAsync();

                // Soft-delete existing access entries for this role.
                // Note: table has UNIQUE(role_id, form_code), so we must reactivate via UPSERT
                // instead of inserting duplicates of previously soft-deleted rows.
                string deleteSql = @"
                    UPDATE livegen.role_form_access
                    SET is_delete = true, is_active = false, updated_date = NOW()
                    WHERE role_id = @roleId;";
                using var delCmd = new NpgsqlCommand(deleteSql, conn, tx);
                delCmd.Parameters.AddWithValue("@roleId", new Guid(roleId));
                await delCmd.ExecuteNonQueryAsync();

                // Reactivate or insert requested entries.
                foreach (var formCode in normalizedCodes)
                {
                    var hasEntry = entryByCode.TryGetValue(formCode, out var entry);
                    var canInsert = hasEntry ? entry!.CanInsert : true;
                    var canUpdate = hasEntry ? entry!.CanUpdate : true;
                    var canDelete = hasEntry ? entry!.CanDelete : true;
                    var canShowActionMenu = hasEntry ? entry!.CanShowActionMenu : true;
                    var canViewMenu = hasEntry ? entry!.CanViewMenu : true;
                    var canEditMenu = hasEntry ? entry!.CanEditMenu : true;
                    var canShareMenu = hasEntry ? entry!.CanShareMenu : true;
                    var canGenerateQrMenu = hasEntry ? entry!.CanGenerateQrMenu : true;
                    var canEmailMenu = hasEntry ? entry!.CanEmailMenu : true;
                    var canCopyMenu = hasEntry ? entry!.CanCopyMenu : true;
                    var canGeneratePdfMenu = hasEntry ? entry!.CanGeneratePdfMenu : true;
                    var canExportExcelMenu = hasEntry ? entry!.CanExportExcelMenu : true;
                    var canExportWordMenu = hasEntry ? entry!.CanExportWordMenu : true;
                    var canExportImageMenu = hasEntry ? entry!.CanExportImageMenu : true;
                    var canExportRtfMenu = hasEntry ? entry!.CanExportRtfMenu : true;
                    var canSendToMobileMenu = hasEntry ? entry!.CanSendToMobileMenu : true;

                    string upsertSql = hasPermissionColumns
                        ? @"
                        INSERT INTO livegen.role_form_access
                            (record_id, role_id, form_code, can_insert, can_update, can_delete, can_show_action_menu,
                             can_view_menu, can_edit_menu, can_share_menu, can_generate_qr_menu, can_email_menu, can_copy_menu,
                             can_generate_pdf_menu, can_export_excel_menu, can_export_word_menu, can_export_image_menu,
                             can_export_rtf_menu, can_send_to_mobile_menu,
                             is_active, is_delete, created_by, created_date)
                        VALUES
                            (gen_random_uuid(), @roleId, @formCode, @canInsert, @canUpdate, @canDelete, @canShowActionMenu,
                             @canViewMenu, @canEditMenu, @canShareMenu, @canGenerateQrMenu, @canEmailMenu, @canCopyMenu,
                             @canGeneratePdfMenu, @canExportExcelMenu, @canExportWordMenu, @canExportImageMenu,
                             @canExportRtfMenu, @canSendToMobileMenu,
                             true, false, @createdBy, NOW())
                        ON CONFLICT (role_id, form_code)
                        DO UPDATE SET
                            can_insert = EXCLUDED.can_insert,
                            can_update = EXCLUDED.can_update,
                            can_delete = EXCLUDED.can_delete,
                            can_show_action_menu = EXCLUDED.can_show_action_menu,
                            can_view_menu = EXCLUDED.can_view_menu,
                            can_edit_menu = EXCLUDED.can_edit_menu,
                            can_share_menu = EXCLUDED.can_share_menu,
                            can_generate_qr_menu = EXCLUDED.can_generate_qr_menu,
                            can_email_menu = EXCLUDED.can_email_menu,
                            can_copy_menu = EXCLUDED.can_copy_menu,
                            can_generate_pdf_menu = EXCLUDED.can_generate_pdf_menu,
                            can_export_excel_menu = EXCLUDED.can_export_excel_menu,
                            can_export_word_menu = EXCLUDED.can_export_word_menu,
                            can_export_image_menu = EXCLUDED.can_export_image_menu,
                            can_export_rtf_menu = EXCLUDED.can_export_rtf_menu,
                            can_send_to_mobile_menu = EXCLUDED.can_send_to_mobile_menu,
                            is_active = true,
                            is_delete = false,
                            updated_date = NOW();"
                        : @"
                        INSERT INTO livegen.role_form_access
                            (record_id, role_id, form_code, is_active, is_delete, created_by, created_date)
                        VALUES
                            (gen_random_uuid(), @roleId, @formCode, true, false, @createdBy, NOW())
                        ON CONFLICT (role_id, form_code)
                        DO UPDATE SET
                            is_active = true,
                            is_delete = false,
                            updated_date = NOW();";

                    using var insCmd = new NpgsqlCommand(upsertSql, conn, tx);
                    insCmd.Parameters.AddWithValue("@roleId", new Guid(roleId));
                    insCmd.Parameters.AddWithValue("@formCode", formCode);
                    if (hasPermissionColumns)
                    {
                        insCmd.Parameters.AddWithValue("@canInsert", canInsert);
                        insCmd.Parameters.AddWithValue("@canUpdate", canUpdate);
                        insCmd.Parameters.AddWithValue("@canDelete", canDelete);
                        insCmd.Parameters.AddWithValue("@canShowActionMenu", canShowActionMenu);
                        insCmd.Parameters.AddWithValue("@canViewMenu", canViewMenu);
                        insCmd.Parameters.AddWithValue("@canEditMenu", canEditMenu);
                        insCmd.Parameters.AddWithValue("@canShareMenu", canShareMenu);
                        insCmd.Parameters.AddWithValue("@canGenerateQrMenu", canGenerateQrMenu);
                        insCmd.Parameters.AddWithValue("@canEmailMenu", canEmailMenu);
                        insCmd.Parameters.AddWithValue("@canCopyMenu", canCopyMenu);
                        insCmd.Parameters.AddWithValue("@canGeneratePdfMenu", canGeneratePdfMenu);
                        insCmd.Parameters.AddWithValue("@canExportExcelMenu", canExportExcelMenu);
                        insCmd.Parameters.AddWithValue("@canExportWordMenu", canExportWordMenu);
                        insCmd.Parameters.AddWithValue("@canExportImageMenu", canExportImageMenu);
                        insCmd.Parameters.AddWithValue("@canExportRtfMenu", canExportRtfMenu);
                        insCmd.Parameters.AddWithValue("@canSendToMobileMenu", canSendToMobileMenu);
                    }
                    insCmd.Parameters.AddWithValue("@createdBy", userEmail);
                    await insCmd.ExecuteNonQueryAsync();
                }

                await tx.CommitAsync();

                return new Dictionary<string, object>
                {
                    { "ResultStatus", "Success" },
                    { "ResultMessage", "Role form access saved successfully" }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in SaveRoleFormAccessAsync: {ex.Message}");
                throw;
            }
        }

        private async Task EnsureRoleAccessPermissionColumnsAsync()
        {
            const string sql = @"
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_insert BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_update BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_delete BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_show_action_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_view_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_edit_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_share_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_generate_qr_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_email_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_copy_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_generate_pdf_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_export_excel_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_export_word_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_export_image_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_export_rtf_menu BOOLEAN NOT NULL DEFAULT true;
                ALTER TABLE livegen.role_form_access ADD COLUMN IF NOT EXISTS can_send_to_mobile_menu BOOLEAN NOT NULL DEFAULT true;";

            using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            using var cmd = new NpgsqlCommand(sql, conn);
            await cmd.ExecuteNonQueryAsync();
        }

        private async Task EnsureRoleAccessPermissionColumnsSafeAsync()
        {
            try
            {
                await EnsureRoleAccessPermissionColumnsAsync();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Skipping role_form_access permission column migration: {ex.Message}");
            }
        }

        private async Task<bool> HasRoleAccessPermissionColumnsAsync()
        {
            const string sql = @"
                SELECT COUNT(*)
                FROM information_schema.columns
                WHERE table_schema = 'livegen'
                  AND table_name = 'role_form_access'
                                                                        AND column_name IN (
                                                                            'can_insert', 'can_update', 'can_delete', 'can_show_action_menu',
                                                                            'can_view_menu', 'can_edit_menu', 'can_share_menu', 'can_generate_qr_menu',
                                                                            'can_email_menu', 'can_copy_menu', 'can_generate_pdf_menu', 'can_export_excel_menu',
                                                                            'can_export_word_menu', 'can_export_image_menu', 'can_export_rtf_menu', 'can_send_to_mobile_menu');";

            using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            using var cmd = new NpgsqlCommand(sql, conn);
            var result = await cmd.ExecuteScalarAsync();
            var count = Convert.ToInt32(result ?? 0);
            return count >= 16;
        }

        // ------------------------------------------------------------------
        // User  Role assignment
        // ------------------------------------------------------------------

        public async Task<List<Dictionary<string, object>>> GetAllUsersWithRolesAsync()
        {
            try
            {
                string currentEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
                                string currentSchema = await ResolveCurrentUserSchemaAsync();
                                if (string.IsNullOrWhiteSpace(currentSchema))
                                        return new List<Dictionary<string, object>>();

                // Show only: the current user themselves, plus any users they created.
                // Individual users  see only themselves.
                // Organisation admins  see themselves + all team members they created.
                string sql = @"
                    WITH current_users AS (
                        SELECT DISTINCT ON (lower(ur.email))
                               ur.id, ur.record_id, ur.first_name, ur.last_name, ur.email, ur.role_id
                        FROM livegen.user_registration ur
                        WHERE ur.is_delete = false
                          AND ur.user_schema_name = @currentSchema
                          AND (ur.email = @currentEmail OR ur.created_by = @currentEmail)
                        ORDER BY lower(ur.email), ur.id DESC
                    )
                    SELECT ur.record_id, ur.first_name, ur.last_name, ur.email,
                           ur.role_id, r.name AS role_name
                    FROM current_users ur
                    LEFT JOIN livegen.roles r
                      ON r.record_id = ur.role_id
                     AND r.is_delete = false
                     AND r.user_schema_name = @currentSchema
                    ORDER BY ur.id ASC;";

                return await _pgSqlQueryExecutor.QueryListAsync(sql,
                                        new NpgsqlParameter("@currentEmail", currentEmail),
                                        new NpgsqlParameter("@currentSchema", currentSchema));
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetAllUsersWithRolesAsync: {ex.Message}");
                throw;
            }
        }

        // Returns the form codes the current user is allowed to see.
        // Admin / no-role returns ["ALL"].
        public async Task<List<string>> GetMyStaticFormCodesAsync()
        {
            try
            {
                string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                    return new List<string> { "ALL" };

                string roleSql = @"
                    SELECT ur.role_id, r.name AS role_name
                    FROM livegen.user_registration ur
                    LEFT JOIN livegen.roles r ON r.record_id = ur.role_id AND r.is_delete = false AND r.user_schema_name = @currentSchema
                    WHERE ur.email = @userEmail
                      AND ur.is_delete = false
                      AND ur.user_schema_name = @currentSchema
                    LIMIT 1;";

                var rows = await _pgSqlQueryExecutor.QueryListAsync(roleSql,
                    new NpgsqlParameter("@userEmail", userEmail),
                    new NpgsqlParameter("@currentSchema", currentSchema));

                if (rows.Count == 0) return new List<string> { "ALL" };

                string? roleId   = rows[0].TryGetValue("RoleId",   out var ri) ? ri?.ToString() : null;
                string  roleName = rows[0].TryGetValue("RoleName", out var rn) ? rn?.ToString() ?? string.Empty : string.Empty;

                // Admin or no role assigned: all forms visible.
                if (string.IsNullOrEmpty(roleId) ||
                    string.Equals(roleName, "Admin", StringComparison.OrdinalIgnoreCase))
                    return new List<string> { "ALL" };

                // Return actual sidebar/form codes. Legacy aliases are normalized client-side.
                string sql = @"
                                        SELECT rfa.form_code
                                        FROM livegen.role_form_access rfa
                                        JOIN livegen.roles r ON r.record_id = rfa.role_id AND r.is_delete = false
                                        WHERE rfa.role_id = @roleId
                                            AND r.user_schema_name = @currentSchema
                                            AND rfa.is_delete = false
                                            AND rfa.is_active = true;";

                var codeRows = await _pgSqlQueryExecutor.QueryListAsync(sql,
                                        new NpgsqlParameter("@roleId", new Guid(roleId)),
                                        new NpgsqlParameter("@currentSchema", currentSchema));

                return codeRows
                    .Select(r => r.TryGetValue("FormCode", out var v) ? v?.ToString() ?? string.Empty : string.Empty)
                    .Where(c => !string.IsNullOrEmpty(c))
                    .ToList();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetMyStaticFormCodesAsync: {ex.Message}");
                throw;
            }
        }

        public async Task<Dictionary<string, object>> AssignRoleToUserAsync(string userRecordId, string? roleId)
        {
            try
            {
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "User schema not found" }
                    };
                }

                string userSchemaCheckSql = @"
                    SELECT 1
                    FROM livegen.user_registration
                    WHERE record_id = @recordId
                      AND is_delete = false
                      AND user_schema_name = @currentSchema
                    LIMIT 1;";

                object userCheck = await _pgSqlQueryExecutor.ScalarAsync(
                    userSchemaCheckSql,
                    new NpgsqlParameter("@recordId", new Guid(userRecordId)),
                    new NpgsqlParameter("@currentSchema", currentSchema));

                if (userCheck == null)
                {
                    return new Dictionary<string, object>
                    {
                        { "ResultStatus", "Error" },
                        { "ResultMessage", "Target user not found for current user schema" }
                    };
                }

                if (!string.IsNullOrWhiteSpace(roleId))
                {
                    bool isSameSchemaRole = await RoleBelongsToCurrentSchemaAsync(roleId, currentSchema);
                    if (!isSameSchemaRole)
                    {
                        return new Dictionary<string, object>
                        {
                            { "ResultStatus", "Error" },
                            { "ResultMessage", "Role not found for current user schema" }
                        };
                    }
                }

                string sql = @"
                    UPDATE livegen.user_registration
                    SET role_id = @roleId, updated_date = NOW()
                    WHERE record_id = @recordId
                      AND user_schema_name = @currentSchema;";

                using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();
                using var cmd = new NpgsqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("@recordId", new Guid(userRecordId));
                cmd.Parameters.AddWithValue("@currentSchema", currentSchema);
                if (string.IsNullOrEmpty(roleId))
                    cmd.Parameters.AddWithValue("@roleId", DBNull.Value);
                else
                    cmd.Parameters.AddWithValue("@roleId", new Guid(roleId));
                int rows = await cmd.ExecuteNonQueryAsync();

                return new Dictionary<string, object>
                {
                    { "ResultStatus", "Success" },
                    { "ResultMessage", "Role assigned successfully" },
                    { "RowsAffected", rows }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in AssignRoleToUserAsync: {ex.Message}");
                throw;
            }
        }

        // ------------------------------------------------------------------
        // Get allowed form codes for a given role (used on login / sidebar)
        // ------------------------------------------------------------------
        public async Task<List<string>> GetAllowedFormCodesAsync(string roleId)
        {
            try
            {
                string currentSchema = await ResolveCurrentUserSchemaAsync();
                if (string.IsNullOrWhiteSpace(currentSchema))
                    return new List<string>();

                string sql = @"
                    SELECT rfa.form_code
                    FROM livegen.role_form_access rfa
                    JOIN livegen.roles r ON r.record_id = rfa.role_id AND r.is_delete = false
                    WHERE rfa.role_id = @roleId
                      AND r.user_schema_name = @currentSchema
                      AND rfa.is_delete = false
                      AND rfa.is_active = true;";

                var rows = await _pgSqlQueryExecutor.QueryListAsync(sql,
                    new NpgsqlParameter("@roleId", new Guid(roleId)),
                    new NpgsqlParameter("@currentSchema", currentSchema));

                return rows.Select(r => r.TryGetValue("FormCode", out var v) ? v?.ToString() ?? string.Empty : string.Empty)
                           .Where(c => !string.IsNullOrEmpty(c))
                           .ToList();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetAllowedFormCodesAsync: {ex.Message}");
                throw;
            }
        }
    }
}
