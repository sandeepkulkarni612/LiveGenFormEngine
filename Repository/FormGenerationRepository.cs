
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;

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
        string errorMessage = "";

        public FormGenerationRepository(SqlConnectionService sqlConnectionService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();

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

        //            //var apiResult = new { apidata = dataList };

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

                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormGenerationDetails", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;
                        command.Parameters.Add(new NpgsqlParameter("@ExecuteSection", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "LoadDropdownValues" });
                        command.Parameters.Add(new NpgsqlParameter("@TableName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = loadDropdown.TableName });
                        command.Parameters.Add(new NpgsqlParameter("@FieldName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = loadDropdown.FieldName });

                        using (NpgsqlDataReader reader = await command.ExecuteReaderAsync())
                        {
                            while (await reader.ReadAsync())
                            {
                                LoadDropdown dataType = new LoadDropdown
                                {
                                    DataValue = reader.GetInt32(0),
                                    DataText = reader.GetString(1),
                                    Checked = false

                                };
                                dataList.Add(dataType);
                            }
                        }
                    }
                }

                //if (dataList.Count > 0)
                //{
                //    //return apiResult = new { apidata = dataList };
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
        //                        apidata = jsonDataOutput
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

        //            var apiResult = new { apidata = dataList };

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