using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Data;
using System.Diagnostics;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Repository
{
    public class CommonDataUpdateRepository
    {
        private readonly string _connectionString;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly KeyCaseConverter _keyCaseConverter;
        private readonly PostgreSqlDataTypeHelper _postgreSqlDataTypeHelper;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;

        public CommonDataUpdateRepository(SqlConnectionService sqlConnectionService, PgSqlQueryExecutor pgSqlQueryExecutor,
                        KeyCaseConverter keyCaseConverter, PostgreSqlDataTypeHelper postgreSqlDataTypeHelper,
                        IHeaderTokenValidationService headerTokenValidationService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _keyCaseConverter = keyCaseConverter;
            _postgreSqlDataTypeHelper = postgreSqlDataTypeHelper;
            _headerTokenValidationService = headerTokenValidationService;
        }

        public async Task<string> UpdateApplicatinFormFieldDataRepository(FormOperation formOperation)
        {

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();

            using var tx = await conn.BeginTransactionAsync();

            try
            {
                // Remove spaces from table name
                formOperation.TableName = formOperation.TableName.Replace(" ", "");

                if (string.IsNullOrWhiteSpace(formOperation.JsonData))
                    throw new ArgumentException("JsonData is null or empty.");

                using var doc = JsonDocument.Parse(formOperation.JsonData);
                var root = doc.RootElement;

                string columnName = root.TryGetProperty("columnName", out var col) ? col.GetString() : null;

                string updatedData = root.TryGetProperty("UpdatedData", out var ud) && ud.ValueKind != JsonValueKind.Null
                    ? ud.ToString()
                    : null;

                Guid recordId = Guid.Parse(formOperation.RecordId.ToString());

                string fieldDataType = root.TryGetProperty("fieldDataType", out var fdt) ? fdt.GetString() : null;

                string formCode = root.TryGetProperty("FormCode", out var fc) ? fc.GetString() : null;

                string fieldName = root.TryGetProperty("FieldName", out var fn) ? fn.GetString() : null;

                if (formCode == null)
                {
                    formCode = _keyCaseConverter.StringConvertToSnakeCase(formOperation.TableName);

                    try
                    {
                        string sql = @" Select data_type from information_schema.columns where table_name = @table_name and column_name = @column_name;";

                        var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@table_name", formCode),
                                                                                 new NpgsqlParameter("@column_name", _keyCaseConverter.StringConvertToSnakeCase(columnName)));
                        fieldDataType = list.Count > 0 && list[0].TryGetValue("DataType", out var dataType)
                            ? dataType?.ToString()
                            : null;
                    }
                    catch (Exception ex)
                    {
                        Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                        throw;
                    }
                }

                /* ---------------- RegxPattern ---------------- */
                if (columnName == "RegxPattern")
                {
                    string errSql = @" SELECT error_message FROM livegen.validation_patterns WHERE pattern = @pattern LIMIT 1";

                    string errorMessage;

                    await using (var errCmd = new NpgsqlCommand(errSql, conn, tx))
                    {
                        errCmd.Parameters.AddWithValue("@pattern", updatedData);
                        errorMessage = (string)await errCmd.ExecuteScalarAsync();
                    }

                    string updateErrSql = @" UPDATE livegen.form_fields_information SET error_message = @errorMessage WHERE recordid = @recordId";

                    await using (var updCmd = new NpgsqlCommand(updateErrSql, conn, tx))
                    {
                        updCmd.Parameters.AddWithValue("@errorMessage", (object?)errorMessage ?? DBNull.Value);
                        updCmd.Parameters.AddWithValue("@recordId", recordId);
                        await updCmd.ExecuteNonQueryAsync();
                    }
                }

                /* ---------------- ControlType ---------------- */
                if (columnName == "ControlType")
                {
                    if (updatedData is "file" or "photoWithComment")
                    {
                        string sql = @"UPDATE livegen.form_document_details SET 
                        from_date = NULL,
                        to_date = NULL,
                        file_comment = NULL
                        WHERE form_code = @formCode
                          AND file_upload_column_name = @fieldName
                          AND is_active = TRUE";

                        await using var cmd = new NpgsqlCommand(sql, conn, tx);
                        cmd.Parameters.AddWithValue("@formCode", formCode);
                        cmd.Parameters.AddWithValue("@fieldName", _keyCaseConverter.StringConvertToSnakeCase(fieldName));
                        await cmd.ExecuteNonQueryAsync();
                    }

                    if (updatedData is "documentWithExpiration" or "documentWithExpirationAndRemarkNote")
                    {
                        string sql = @"
                    UPDATE livegen.form_document_details
                    SET from_date = (NOW() AT TIME ZONE 'UTC'),
                        to_date   = (NOW() AT TIME ZONE 'UTC') + INTERVAL '1 year',
                        file_comment = NULL
                    WHERE form_code = @formCode
                      AND file_upload_column_name = @fieldName
                      AND is_active = TRUE";

                        await using var cmd = new NpgsqlCommand(sql, conn, tx);
                        cmd.Parameters.AddWithValue("@formCode", formCode);
                        cmd.Parameters.AddWithValue("@fieldName", _keyCaseConverter.StringConvertToSnakeCase(fieldName));
                        await cmd.ExecuteNonQueryAsync();
                    }
                }

                string orignalColumnName = _keyCaseConverter.StringConvertToSnakeCase(columnName);
                string tableName = _keyCaseConverter.StringConvertToSnakeCase(formOperation.TableName);
                if (tableName == "form_css" && orignalColumnName == "group")
                {
                    await using var ensureGroupColumn = new NpgsqlCommand(@"
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS ""group"" VARCHAR(120) NULL;
                    ", conn, tx);
                    await ensureGroupColumn.ExecuteNonQueryAsync();
                }
                else if (tableName == "form_css" &&
                         orignalColumnName is "ai_suggest_button_css" or "add_new_record_using_qr_button_css")
                {
                    await using var ensureActionStyleColumns = new NpgsqlCommand(@"
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS ai_suggest_button_css TEXT NULL;
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS add_new_record_using_qr_button_css TEXT NULL;
                    ", conn, tx);
                    await ensureActionStyleColumns.ExecuteNonQueryAsync();
                }
                else if (tableName == "form_css" && orignalColumnName.StartsWith("report_", StringComparison.Ordinal))
                {
                    await using var ensureReportStyleColumns = new NpgsqlCommand(@"
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_page_orientation VARCHAR(20) NOT NULL DEFAULT 'Portrait';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_header_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_organization_name_color VARCHAR(7) NOT NULL DEFAULT '#E53935';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_header_text_color VARCHAR(7) NOT NULL DEFAULT '#1976D2';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_header_contact_color VARCHAR(7) NOT NULL DEFAULT '#212121';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_title_color VARCHAR(7) NOT NULL DEFAULT '#2196F3';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_title_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_content_background VARCHAR(7) NOT NULL DEFAULT '#EEEEEE';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_table_header_background VARCHAR(7) NOT NULL DEFAULT '#EEEEEE';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_table_header_text_color VARCHAR(7) NOT NULL DEFAULT '#000000';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_border_color VARCHAR(7) NOT NULL DEFAULT '#E0E0E0';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_body_text_color VARCHAR(7) NOT NULL DEFAULT '#000000';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_footer_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
                        ALTER TABLE livegen.form_css
                        ADD COLUMN IF NOT EXISTS report_footer_text_color VARCHAR(7) NOT NULL DEFAULT '#B71C1C';
                    ", conn, tx);
                    await ensureReportStyleColumns.ExecuteNonQueryAsync();
                }

                string quotedColumnName = tableName == "form_css" && orignalColumnName == "group"
                    ? "\"group\""
                    : orignalColumnName;
                /* ---------------- Dynamic Column Update ---------------- */
                string dynamicSql = $@"
                          UPDATE livegen.{tableName}
                          SET {quotedColumnName} = @updatedData
                          WHERE record_id = @recordId";

                await using (var cmd = new NpgsqlCommand(dynamicSql, conn, tx))
                {
                    NpgsqlParameter updatedParam;
                    if (tableName == "form_css" && orignalColumnName == "sortorder")
                    {
                        if (string.IsNullOrWhiteSpace(updatedData))
                        {
                            updatedParam = new NpgsqlParameter("@updatedData", NpgsqlTypes.NpgsqlDbType.Integer)
                            {
                                Value = DBNull.Value
                            };
                        }
                        else if (int.TryParse(updatedData, out int sortOrder))
                        {
                            updatedParam = new NpgsqlParameter("@updatedData", NpgsqlTypes.NpgsqlDbType.Integer)
                            {
                                Value = sortOrder
                            };
                        }
                        else
                        {
                            throw new ArgumentException("Sort order must be a whole number.");
                        }
                    }
                    else
                    {
                        var npgsqlDataType = _postgreSqlDataTypeHelper.GetPgValueDataType(updatedData, fieldDataType);
                        updatedParam = new NpgsqlParameter("@updatedData", npgsqlDataType.DbType)
                        {
                            Value = npgsqlDataType.Value ?? DBNull.Value
                        };
                    }

                    cmd.Parameters.Add(updatedParam);
                    cmd.Parameters.AddWithValue("@recordId", recordId);

                    await cmd.ExecuteNonQueryAsync();
                }


                await tx.CommitAsync();

                return $"Success : Table {formOperation.TableName} data {updatedData} updated successfully.";
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return "Error : " + ex.Message;
            }
        }
    }
}
