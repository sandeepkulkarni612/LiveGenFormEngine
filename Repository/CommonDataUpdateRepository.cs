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

                string updatedData = root.TryGetProperty("UpdatedData", out var ud) ? ud.GetString() : null;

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
                        fieldDataType = list[0]["DataType"] == null ? null : list[0]["DataType"].ToString();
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
                /* ---------------- Dynamic Column Update ---------------- */
                string dynamicSql = $@"
                          UPDATE livegen.{tableName}
                          SET {orignalColumnName} = @updatedData
                          WHERE record_id = @recordId";

                await using (var cmd = new NpgsqlCommand(dynamicSql, conn, tx))
                {
                    var npgsqlDataType = _postgreSqlDataTypeHelper.GetPgValueDataType(updatedData, fieldDataType);

                    var updatedParam = new NpgsqlParameter("@updatedData", npgsqlDataType.DbType)
                    {
                        Value = npgsqlDataType.Value ?? DBNull.Value
                    };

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

