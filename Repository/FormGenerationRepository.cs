
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using Npgsql;
using System.Data;


namespace LiveGenFormEngineServer.Repositories
{
    public interface IFormGenerationRepository
    {
       // Task<List<Dictionary<string, object>>> GetFormDesignCSSAndControlLabels(string formCode);
        //Task<List<Dictionary<string, object>>> GetFormGridColumnsInformation(string formCode);
        //Task<List<Dictionary<string, object>>> FormFieldInformation(string formCode);
        Task<List<LoadDropdown>> LoadDropDownValues(LoadDropdown loadDropdown);
    }

    public class FormGenerationRepository : IFormGenerationRepository
    {
        private readonly string _connectionString;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        string errorMessage = "";

        private static bool IsSafeSqlIdentifier(string value)
        {
            if (string.IsNullOrWhiteSpace(value))
                return false;

            foreach (var ch in value)
            {
                if (!(char.IsLetterOrDigit(ch) || ch == '_'))
                    return false;
            }

            return true;
        }

        private static string QuoteIdentifier(string value) => $"\"{value.Replace("\"", "\"\"")}\"";

        public FormGenerationRepository(SqlConnectionService sqlConnectionService, IHeaderTokenValidationService headerTokenValidationService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _headerTokenValidationService = headerTokenValidationService;
        }

        //public async Task<List<Dictionary<string, object>>> GetFormDesignCSSAndControlLabels(string formCode)
        //{
        //    List<Dictionary<string, object>> formCSSData = new List<Dictionary<string, object>>();

        //    string errorMessage = "";
        //    try
        //    {
        //        if (!formCode.Equals("") || formCode != null)
        //        {
        //            using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
        //            {
        //                await connection.OpenAsync();
        //                using (NpgsqlCommand command = new NpgsqlCommand("SP_FormGenerationDetails", connection))
        //                {
        //                    command.CommandType = CommandType.StoredProcedure;
        //                    command.Parameters.Add(new NpgsqlParameter("@ExecuteSection", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GetFormDesignCSSAndControlLabels" });
        //                    command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

        //                    using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
        //                    {
        //                        DataSet ds = new DataSet();
        //                        da.Fill(ds);

        //                        if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
        //                        {

        //                            foreach (DataRow row in ds.Tables[0].Rows)
        //                            {
        //                                Dictionary<string, object> rowDict = new Dictionary<string, object>();

        //                                foreach (DataColumn column in ds.Tables[0].Columns)
        //                                {
        //                                    string camelCaseColumnName = StringUtilityService.ConvertToCamelCase(column.ColumnName);
        //                                    object value = row[column];
        //                                    rowDict[camelCaseColumnName] = value == DBNull.Value ? null : value;
        //                                }

        //                                formCSSData.Add(rowDict);
        //                            }

        //                        }
        //                    }
        //                    await connection.CloseAsync();
        //                }
        //            }
        //        }
        //        else
        //        {
        //            return null;// Ok("Table created successfully.");
        //        }
        //    }
        //    catch (ArgumentException ex)
        //    {
        //        this.errorMessage = $"Bad Request: {ex.Message}";
        //    }
        //    catch (Exception ex)
        //    {
        //        this.errorMessage = $"Internal Server Error: {ex.Message}";
        //    }
        //    return formCSSData;
        //}


        //public async Task<List<Dictionary<string, object>>> GetFormGridColumnsInformation(string formCode)
        //{
        //    List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();
        //    try
        //    {
        //        if (!formCode.Equals("") || formCode != null)
        //        {
        //            using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
        //            {
        //                await connection.OpenAsync();
        //                using (NpgsqlCommand command = new NpgsqlCommand("SP_FormGenerationDetails", connection))
        //                {
        //                    command.CommandType = CommandType.StoredProcedure;
        //                    command.Parameters.Add(new NpgsqlParameter("@ExecuteSection", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GetFormGridColumnsInformation" });
        //                    command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

        //                    using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
        //                    {
        //                        DataSet ds = new DataSet();
        //                        da.Fill(ds);

        //                        if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
        //                        {

        //                            foreach (DataRow row in ds.Tables[0].Rows)
        //                            {
        //                                Dictionary<string, object> rowDict = new Dictionary<string, object>();

        //                                foreach (DataColumn column in ds.Tables[0].Columns)
        //                                {
        //                                    string camelCaseColumnName = StringUtilityService.ConvertToCamelCase(column.ColumnName);
        //                                    object value = row[column];
        //                                    rowDict[camelCaseColumnName] = value == DBNull.Value ? null : value;
        //                                }

        //                                dataList.Add(rowDict);
        //                            }

        //                        }
        //                    }
        //                    await connection.CloseAsync();
        //                }
        //            }
        //        }
        //        else
        //        {
        //            return null; // Ok("Table created successfully.");
        //        }
        //    }
        //    catch (ArgumentException ex)
        //    {
        //        this.errorMessage = $"Bad Request: {ex.Message}";
        //    }
        //    catch (Exception ex)
        //    {
        //        this.errorMessage = $"Internal Server Error: {ex.Message}";
        //    }
        //    return dataList;
        //}


        //public async Task<List<Dictionary<string, object>>> FormFieldInformation(string formCode)
        //{
        //    List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

        //    try
        //    {
        //        if (string.IsNullOrWhiteSpace(formCode))
        //        {
        //            this.errorMessage =  "Table name cannot be null or empty.";
        //        }

               

        //        using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
        //        {
        //            await connection.OpenAsync();

        //            using (NpgsqlCommand command = new NpgsqlCommand("SP_FormGenerationDetails", connection))
        //            {
        //                command.CommandType = CommandType.StoredProcedure;
        //                command.Parameters.Add(new NpgsqlParameter("@ExecuteSection", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GetFormFieldInformation" });
        //                command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

        //                using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
        //                {
        //                    DataSet ds = new DataSet();
        //                    da.Fill(ds);

        //                    if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
        //                    {
        //                        foreach (DataRow row in ds.Tables[0].Rows)
        //                        {
        //                            Dictionary<string, object> rowDict = new Dictionary<string, object>();

        //                            foreach (DataColumn column in ds.Tables[0].Columns)
        //                            {
        //                                string camelCaseColumnName = StringUtilityService.ConvertToCamelCase(column.ColumnName);
        //                                object value = row[column];
        //                                rowDict[camelCaseColumnName] = value == DBNull.Value ? null : value;
        //                            }

        //                            dataList.Add(rowDict);
        //                        }
        //                    }
        //                }
        //            }

        //            await connection.CloseAsync();

        //            //var apiResult = new { apiData = dataList };

        //            //return apiResult;
        //        }
        //    }
        //    catch (ArgumentException ex)
        //    {
        //        this.errorMessage = ex.Message;
        //    }
        //    catch (Exception ex)
        //    {
        //        this.errorMessage = $"Internal server error: {ex.Message}";
        //    }

        //    return dataList;

        //}


        public async Task<List<LoadDropdown>> LoadDropDownValues(LoadDropdown loadDropdown)
        {
            List<LoadDropdown> dataList = new List<LoadDropdown>();

            try
            {
                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();

                    var requestedOptionFieldName = (loadDropdown.OptionFieldName ?? loadDropdown.FieldName ?? string.Empty).Trim();
                    if (string.IsNullOrWhiteSpace(requestedOptionFieldName))
                    {
                        throw new ArgumentException("OptionFieldName is required.");
                    }

                    var userSchema = _headerTokenValidationService.GetUserSchemaName();
                    if (string.IsNullOrWhiteSpace(userSchema) || !IsSafeSqlIdentifier(userSchema))
                    {
                        throw new ArgumentException("Invalid user schema.");
                    }

                    string resolvedTableName = string.Empty;
                    string resolvedColumnName = string.Empty;
                    var formCode = (loadDropdown.FormCode ?? string.Empty).Trim();

                    if (!string.IsNullOrWhiteSpace(formCode))
                    {
                        const string resolveTableSql = @"
                            SELECT form_name
                            FROM livegen.form_css
                            WHERE LOWER(form_code) = LOWER(@formCode)
                              AND COALESCE(is_delete, false) = false
                            ORDER BY id DESC
                            LIMIT 1;";

                        using var resolveTableCmd = new NpgsqlCommand(resolveTableSql, connection);
                        resolveTableCmd.Parameters.Add(new NpgsqlParameter("@formCode", formCode));
                        var tableObj = await resolveTableCmd.ExecuteScalarAsync();
                        resolvedTableName = Convert.ToString(tableObj)?.Trim() ?? string.Empty;

                        const string resolveColumnSql = @"
                            SELECT COALESCE(NULLIF(TRIM(form_field_unique_name), ''), NULLIF(TRIM(field_name), ''))
                            FROM livegen.form_grid_table_info
                            WHERE LOWER(form_code) = LOWER(@formCode)
                              AND COALESCE(is_delete, false) = false
                              AND (
                                    LOWER(TRIM(COALESCE(field_name, ''))) = LOWER(@optionFieldName)
                                 OR LOWER(TRIM(COALESCE(form_field_unique_name, ''))) = LOWER(@optionFieldName)
                              )
                            ORDER BY id DESC
                            LIMIT 1;";

                        using var resolveColumnCmd = new NpgsqlCommand(resolveColumnSql, connection);
                        resolveColumnCmd.Parameters.Add(new NpgsqlParameter("@formCode", formCode));
                        resolveColumnCmd.Parameters.Add(new NpgsqlParameter("@optionFieldName", requestedOptionFieldName));
                        var columnObj = await resolveColumnCmd.ExecuteScalarAsync();
                        resolvedColumnName = Convert.ToString(columnObj)?.Trim() ?? string.Empty;
                    }

                    if (string.IsNullOrWhiteSpace(resolvedColumnName))
                    {
                        resolvedColumnName = requestedOptionFieldName;
                    }

                    if (!IsSafeSqlIdentifier(resolvedColumnName))
                    {
                        throw new ArgumentException("Invalid column name.");
                    }

                    if (string.IsNullOrWhiteSpace(resolvedTableName))
                    {
                        resolvedTableName = (loadDropdown.TableName ?? string.Empty).Trim();
                    }

                    if (!IsSafeSqlIdentifier(resolvedTableName))
                    {
                        throw new ArgumentException("Invalid table name.");
                    }

                    var quotedSchema = userSchema;
                    var quotedTable = resolvedTableName;
                    var quotedField = resolvedColumnName;

                    var query = $@"
                        SELECT id AS data_value,
                               COALESCE({quotedField}::text, '') AS data_text
                        FROM {quotedSchema}.{quotedTable}
                        WHERE COALESCE(is_delete, false) = false;";

                    using (NpgsqlCommand command = new NpgsqlCommand(query, connection))
                    {
                        using (NpgsqlDataReader reader = await command.ExecuteReaderAsync())
                        {
                            while (await reader.ReadAsync())
                            {
                                var rawDataValue = reader.IsDBNull(0) ? null : reader.GetValue(0)?.ToString();
                                int parsedDataValue;

                                LoadDropdown dataType = new LoadDropdown
                                {
                                    DataValue = int.TryParse(rawDataValue, out parsedDataValue) ? parsedDataValue : null,
                                    DataText = reader.IsDBNull(1) ? string.Empty : reader.GetString(1),
                                    Checked = false

                                };
                                dataList.Add(dataType);
                            }
                        }
                    }
                }

                //if (dataList.Count > 0)
                //{
                //    //return apiResult = new { apiData = dataList };
                //     dataList;
                //}
                //else
                //{
                //    errorMessage = "No data found.";
                //    return null;
                //}
            }
            catch (ArgumentException ex)
            {
                this.errorMessage = ex.Message;
            }
            catch (Exception ex)
            {
                this.errorMessage = $"Internal server error: {ex.Message}";
            }

            return dataList;

        }



        //[Route("ValueDependentDyanmicJsonForm")]
        //[HttpPost]
        //public async Task<ActionResult> ValueDependentDyanmicJsonForm(CreateForm createForm)
        //{
        //    try
        //    {
        //        if ((!createForm.TableName.Equals("")) || createForm.TableName != null)
        //        {
        //            using (SqlConnection connection = new SqlConnection(_connectionString))
        //            {
        //                await connection.OpenAsync();
        //                using (SqlCommand command = new SqlCommand("ValueDependentDyanmicJsonForm2", connection))
        //                {
        //                    command.CommandType = CommandType.StoredProcedure;

        //                    command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, -1) { Value = createForm.TableName });
        //                    //command.Parameters.Add(new SqlParameter("@ColumnsInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.ColumnNames });
        //                    //command.Parameters.Add(new SqlParameter("@FormControlsJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.FormControls });
        //                    //command.Parameters.Add(new SqlParameter("@RefrenceColumnsInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.RefrenceColumns == "[]" ? DBNull.Value : createForm.RefrenceColumns });
        //                    //command.Parameters.Add(new SqlParameter("@RefrenceColumnNamesInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.RefrenceColumnValue == "[]" ? DBNull.Value : createForm.RefrenceColumnValue });
        //                    //command.Parameters.Add(new SqlParameter("@GridColumnInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.GridColumnInJsonFormat });

        //                    command.Parameters.Add(new SqlParameter("@JsonOutput", SqlDbType.NVarChar, -1) { Direction = ParameterDirection.Output });

        //                    await command.ExecuteNonQueryAsync();

        //                    string jsonDataOutput = command.Parameters["@JsonOutput"].Value.ToString();

        //                    await connection.CloseAsync();

        //                    // Deserialize the JSON to a JObject first
        //                    //var parsedJson = JsonConvert.DeserializeObject<JObject>(jsonDataOutput);

        //                    // Extract the JSON object associated with the key "key" (replace "key" with the actual key)
        //                    var apiResult = new
        //                    {
        //                        apiData = jsonDataOutput
        //                    };

        //                    return Ok(apiResult);

        //                }

        //            }

        //            //return Ok("Table created successfully.");
        //        }
        //        else
        //        {
        //            return Ok("Column name and table name is missing");
        //        }

        //    }
        //    catch (ArgumentException ex)
        //    {
        //        return BadRequest(ex.Message);
        //    }
        //    catch (Exception ex)
        //    {
        //        return StatusCode(500, $"Internal server error: {ex.Message}");
        //    }
        //}


        //[Route("FormFieldInformation/{tableName}")]
        //[HttpGet]
        //public async Task<IActionResult> FormFieldInformation(string tableName)
        //{
        //    try
        //    {
        //        if (string.IsNullOrWhiteSpace(tableName))
        //        {
        //            return BadRequest("Table name cannot be null or empty.");
        //        }

        //        List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

        //        using (SqlConnection connection = new SqlConnection(_connectionString))
        //        {
        //            await connection.OpenAsync();

        //            using (SqlCommand command = new SqlCommand("ValueDependentDyanmicJsonForm3", connection))
        //            {
        //                command.CommandType = CommandType.StoredProcedure;
        //                command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, -1) { Value = tableName });

        //                using (SqlDataAdapter da = new SqlDataAdapter(command))
        //                {
        //                    DataSet ds = new DataSet();
        //                    da.Fill(ds);

        //                    if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
        //                    {
        //                        foreach (DataRow row in ds.Tables[0].Rows)
        //                        {
        //                            Dictionary<string, object> rowDict = new Dictionary<string, object>();

        //                            foreach (DataColumn column in ds.Tables[0].Columns)
        //                            {
        //                                object value = row[column];
        //                                rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
        //                            }

        //                            dataList.Add(rowDict);
        //                        }
        //                    }
        //                }
        //            }

        //            await connection.CloseAsync();

        //            var apiResult = new { apiData = dataList };

        //            return Ok(apiResult);
        //        }
        //    }
        //    catch (ArgumentException ex)
        //    {
        //        return BadRequest(ex.Message);
        //    }
        //    catch (Exception ex)
        //    {
        //        return StatusCode(500, $"Internal server error: {ex.Message}");
        //    }

        //}

    }

}
