//using DocumentFormat.OpenXml.Drawing.Charts;
//using DocumentFormat.OpenXml.Spreadsheet;
//using LiveGenFormEngineServer.Models;
//using Microsoft.AspNetCore.Authorization;
//using Microsoft.AspNetCore.Http;
//using Microsoft.AspNetCore.Mvc;
//using Microsoft.Data.SqlClient;
//using Microsoft.EntityFrameworkCore;
//using Microsoft.EntityFrameworkCore.Metadata.Internal;
//using LiveGenFormEngineServer.Connections;
//using System.Data;
//using System.Data.SqlTypes;
//using System.Reflection.PortableExecutable;
//using LiveGenFormEngineServer.Services;

//namespace LiveGenFormEngineServer.Controllers
//{
//    [Authorize]
//    [Route("api/[controller]")]
//    [ApiController]
//    public class DatabaseController : ControllerBase
//    {

//        private readonly string _connectionString;

//        //private readonly HeaderTokenValidationService _headerTokenValidationService;

//        public DatabaseController(SqlConnectionService sqlConnectionService)
//        {
//            _connectionString = sqlConnectionService.GetConnectionString();
//          //  _headerTokenValidationService = headerTokenValidationService;
//        }

//        [Route("CreateForm")]
//        [HttpPost]
//        public async Task<ActionResult> CreateForm([FromBody] CreateForm createForm)
//        {
//            try
//            {
//                if ((!string.IsNullOrEmpty(createForm.TableName)) || (!string.IsNullOrEmpty(createForm.ColumnNames)))
//                {
//                    using (SqlConnection connection = new SqlConnection(_connectionString))
//                    {
//                        await connection.OpenAsync();
//                        using (SqlCommand command = new SqlCommand("SP_GenerateFormAndDataStoreTable", connection))
//                        {
//                            command.CommandType = CommandType.StoredProcedure;

//                            command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, 128) { Value = createForm.TableName });
//                           // command.Parameters.Add(new SqlParameter("@ColumnsInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.ColumnNames });
//                            command.Parameters.Add(new SqlParameter("@FormControlsJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.FormControls });
//                            command.Parameters.Add(new SqlParameter("@UserEmail", SqlDbType.NVarChar, -1) { Value = createForm.UserEmail });                            
//                            //command.Parameters.Add(new SqlParameter("@RefrenceColumnsInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.RefrenceColumns == "[]" ? DBNull.Value : createForm.RefrenceColumns });
//                            //command.Parameters.Add(new SqlParameter("@RefrenceColumnNamesInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.RefrenceColumnValue == "[]" ? DBNull.Value : createForm.RefrenceColumnValue });
//                            //command.Parameters.Add(new SqlParameter("@GridColumnInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.GridColumnInJsonFormat });

//                            command.Parameters.Add(new SqlParameter("@OutputMessage", SqlDbType.NVarChar, -1) { Direction = ParameterDirection.Output });

//                            await command.ExecuteNonQueryAsync();

//                            string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString() ?? string.Empty;

//                            await connection.CloseAsync();

//                            var apiResult = new { apidata = jsonDataOutput };

//                            return Ok(apiResult);
//                        }

//                    }

//                    //return Ok("Table created successfully.");
//                }
//                else
//                {
//                    return Ok("Column name and table name is missing");
//                }

//            }
//            catch (ArgumentException ex)
//            {
//                return BadRequest(ex.Message);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, $"Internal server error: {ex.Message}");
//            }

//        }
        
//        [Route("AddColumns")]
//        [HttpPost]
//        public async Task<ActionResult> AddColumn(CreateForm createForm)
//        {
//            try
//            {

//                if ((!string.IsNullOrEmpty(createForm.TableName)) || (!string.IsNullOrEmpty(createForm.ColumnNames)))
//                {
//                    using (SqlConnection connection = new SqlConnection(_connectionString))
//                    {
//                        await connection.OpenAsync();
//                        using (SqlCommand command = new SqlCommand("SP_UpdateFormAndDataStoreTable", connection))
//                        {
//                            command.CommandType = CommandType.StoredProcedure; 

//                            command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, 128) { Value = createForm.TableName });
//                            command.Parameters.Add(new SqlParameter("@FormCode", SqlDbType.NVarChar, 128) { Value = createForm.FormCode });
//                            // command.Parameters.Add(new SqlParameter("@ColumnsInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.ColumnNames });
//                            command.Parameters.Add(new SqlParameter("@FormControlsJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.FormControls });
//                            //command.Parameters.Add(new SqlParameter("@RefrenceColumnsInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.RefrenceColumns == "[]" ? DBNull.Value : createForm.RefrenceColumns });
//                            //command.Parameters.Add(new SqlParameter("@RefrenceColumnNamesInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.RefrenceColumnValue == "[]" ? DBNull.Value : createForm.RefrenceColumnValue });
//                            //command.Parameters.Add(new SqlParameter("@GridColumnInJsonFormat", SqlDbType.NVarChar, -1) { Value = createForm.GridColumnInJsonFormat });

//                            command.Parameters.Add(new SqlParameter("@OutputMessage", SqlDbType.NVarChar, -1) { Direction = ParameterDirection.Output });

//                            await command.ExecuteNonQueryAsync();

//                            string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString() ?? string.Empty;

//                            await connection.CloseAsync();

//                            var apiResult = new { apidata = jsonDataOutput };

//                            return Ok(apiResult);

//                        }

//                    }
//                    // return Ok($"Column '{createForm.ColumnNames}' added from table '{createForm.TableName}' successfully.");
//                }
//                else
//                {
//                    return Ok("Column name and table name is missing");
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                return BadRequest(ex.Message);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, $"Internal server error: {ex.Message}");
//            }
//        }

//        [Route("RemoveColumns")]
//        [HttpPost]
//        public async Task<ActionResult> RemoveColumns(CreateForm createForm)
//        {
//            try
//            {
//                if ((!string.IsNullOrEmpty(createForm.TableName)) || (!string.IsNullOrEmpty(createForm.ColumnNames)))
//                {
//                    using (SqlConnection connection = new SqlConnection(_connectionString))
//                    {
//                        await connection.OpenAsync();
//                        using (SqlCommand command = new SqlCommand("RemoveColumnFromTable", connection))
//                        {
//                            command.CommandType = CommandType.StoredProcedure;

//                            command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, 128) { Value = createForm.TableName });
//                            command.Parameters.Add(new SqlParameter("@AlterCommand", SqlDbType.NVarChar, -1) { Value = createForm.ColumnNames });

//                            command.Parameters.Add(new SqlParameter("@OutputMessage", SqlDbType.NVarChar, -1) { Direction = ParameterDirection.Output });

//                            await command.ExecuteNonQueryAsync();

//                            string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString() ?? string.Empty;

//                            await connection.CloseAsync();

//                            var apiResult = new { apidata = jsonDataOutput };

//                            return Ok(apiResult);

//                        }

//                    }
//                    // return Ok($"Columns '{createForm.ColumnNames}' removed from table '{createForm.TableName}' successfully.");
//                }
//                else
//                {
//                    return Ok("Column name and table name is missing");
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                return BadRequest(ex.Message);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, $"Internal server error: {ex.Message}");
//            }
//        }

//        [Route("DeleteTable")]
//        [HttpPost]
//        public async Task<ActionResult> DeleteTable(CreateForm createForm)
//        {
//            try
//            {
//                if ((!string.IsNullOrEmpty(createForm.TableName)) || (!string.IsNullOrEmpty(createForm.ColumnNames)))
//                {
//                    using (SqlConnection connection = new SqlConnection(_connectionString))
//                    {
//                        await connection.OpenAsync();
//                        using (SqlCommand command = new SqlCommand("DropTableIfExists", connection))
//                        {
//                            command.CommandType = CommandType.StoredProcedure;

//                            command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, 128) { Value = createForm.TableName });

//                            command.Parameters.Add(new SqlParameter("@OutputMessage", SqlDbType.NVarChar, -1) { Direction = ParameterDirection.Output });

//                            await command.ExecuteNonQueryAsync();

//                            string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString();

//                            await connection.CloseAsync();

//                            var apiResult = new { apidata = jsonDataOutput };

//                            return Ok(apiResult);

//                        }

//                    }

//                    // return Ok($"Columns '{createForm.ColumnNames}' removed from table '{createForm.TableName}' successfully.");
//                }
//                else
//                {
//                    return Ok("Column name and table name is missing");
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                return BadRequest(ex.Message);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, $"Internal server error: {ex.Message}");
//            }
//        }

//        [Route("GetTableColumn/{formCode}")]
//        [HttpGet]
//        public async Task<List<TableColumnInfo>> GetTableColumnsInfo(string formCode)
//        {
//            string errorMessage = "";
//            List<TableColumnInfo> tableColumns = new List<TableColumnInfo>();
//            // Extract user email
//            //var userEmail = _headerTokenValidationService.GetUserEmail(); // Use the instance field
//            try
//            {
//                if (!string.IsNullOrEmpty(formCode))
//                {
//                    using (SqlConnection connection = new SqlConnection(_connectionString))
//                    {
//                        await connection.OpenAsync();
//                        using (SqlCommand command = new SqlCommand("GetTableColumnsInfo", connection))
//                        {
//                            command.CommandType = CommandType.StoredProcedure;
//                            command.Parameters.Add(new SqlParameter("@formCode", SqlDbType.NVarChar, -1) { Value = formCode });
//                            //command.Parameters.Add(new SqlParameter("@LoggedInUser", SqlDbType.NVarChar, -1) { Value = userEmail });

//                            using (SqlDataReader reader = await command.ExecuteReaderAsync())
//                            {
//                                while (reader.Read())
//                                {
//                                    TableColumnInfo columnInfo = new TableColumnInfo();

//                                    columnInfo.OrdinalPosition = reader.IsDBNull(0) ? 0 : reader.GetInt32(0);
//                                    columnInfo.ColumnName = reader.IsDBNull(1) ? null : reader.GetString(1);
//                                    columnInfo.DataType = reader.IsDBNull(2) ? null : reader.GetString(2) == "varchar" ? "VARCHAR(MAX)" : reader.GetString(2);

//                                    columnInfo.IsEnabled = reader.IsDBNull(3) ? false : reader.GetBoolean(3);
//                                    columnInfo.IsVisible = reader.IsDBNull(4) ? false : reader.GetBoolean(4);
//                                    columnInfo.Label = reader.IsDBNull(5) ? null : reader.GetString(5);
//                                    columnInfo.PlaceHolder = reader.IsDBNull(6) ? null : reader.GetString(6);
//                                    columnInfo.ControlType = reader.IsDBNull(7) ? null : reader.GetString(7);
//                                    columnInfo.RegxPattern = reader.IsDBNull(8) ? null : reader.GetString(8);
//                                    columnInfo.ControlCSS = reader.IsDBNull(9) ? null : reader.GetString(9);
//                                    columnInfo.AttachedTable = reader.IsDBNull(10) ? null : reader.GetString(10);
//                                    columnInfo.AttachedColumn = reader.IsDBNull(11) ? null : reader.GetString(11);
//                                    columnInfo.IsRequired = reader.IsDBNull(12) ? false : reader.GetBoolean(12);
//                                    columnInfo.LoadDataInDropdown = reader.IsDBNull(13) ? null : reader.GetString(13);
//                                    columnInfo.PositionInForm = reader.IsDBNull(14) ? 0 : reader.GetInt32(14);
//                                    columnInfo.DataFormat = reader.IsDBNull(15) ? null : reader.GetString(15);
//                                    columnInfo.FieldLock = reader.IsDBNull(16) ? null : reader.GetBoolean(16); 
//                                    columnInfo.Field9 = reader.IsDBNull(17) ? null : reader.GetString(17);
//                                    columnInfo.Field10 = reader.IsDBNull(18) ? null : reader.GetString(18);
//                                    columnInfo.ClientFormName = reader.IsDBNull(19) ? null : reader.GetString(19);
//                                    //columnInfo.ClientCode = reader.IsDBNull(20) ? null : reader.GetString(20);
//                                    columnInfo.ErrorMessage = reader.IsDBNull(20) ? null : reader.GetString(20);
//                                    columnInfo.AttachedColumnNamesForValues = reader.IsDBNull(21) ? null : reader.GetString(21);
//                                    columnInfo.PatternType = reader.IsDBNull(22) ? null : reader.GetString(22);
//                                    columnInfo.RecordId = reader.IsDBNull(23) ? Guid.Empty : reader.GetGuid(23);

//                                    //columnInfo.ClientFormName = reader.IsDBNull(24) ? null : reader.GetString(24);


//                                    //string dataType = reader.GetString(2);

//                                    //if (!string.IsNullOrEmpty(dataType))
//                                    //{
//                                    //    if (dataType.Equals("int"))
//                                    //    {
//                                    //        // Handle INTEGER type
//                                    //        // You can add specific logic here if needed
//                                    //    }
//                                    //    else if (dataType.Equals("varchar") || dataType.Equals("char") || dataType.Equals("text"))
//                                    //    {
//                                    //        columnInfo.Column_Length = reader.GetInt32(3);

//                                    //    }
//                                    //    else if (dataType.Equals("numeric") || dataType.Equals("float") || dataType.Equals("real"))
//                                    //    {
//                                    //        // Handle NUMERIC, FLOAT, REAL types
//                                    //        columnInfo.Column_Length = reader.GetInt32(3); // Adjust as per your database schema

//                                    //    }
//                                    //    else if (dataType.Equals("date"))
//                                    //    {
//                                    //        // Handle DATE type
//                                    //        // Example: columnInfo.DefaultValue = reader.GetDateTime(5);
//                                    //    }
//                                    //    else if (dataType.Equals("time"))
//                                    //    {
//                                    //        // Handle TIME type
//                                    //        // Example: columnInfo.DefaultValue = reader.GetTimeSpan(6);
//                                    //    }
//                                    //    else if (dataType.Equals("bit"))
//                                    //    {
//                                    //        // Handle BOOLEAN (BIT) type
//                                    //        // Example: columnInfo.IsNullable = reader.GetBoolean(7);
//                                    //    }
//                                    //    // Add more conditions as needed for other data types like TIMESTAMP, INTERVAL, BINARY, UUID, etc.
//                                    //}

//                                    tableColumns.Add(columnInfo);
//                                }
//                            }

//                            await connection.CloseAsync();
//                        }
//                    }


//                }
//                else
//                {
//                    return null; // Ok("Table created successfully.");
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                errorMessage = $"Bad Request: {ex.Message}";
//            }
//            catch (Exception ex)
//            {
//                errorMessage = $"Internal Server Error: {ex.Message}";
//            }

//            return tableColumns;

//        }

//        [Route("GetAllDataTypes")]
//        [HttpGet]
//        public async Task<ActionResult<List<DataType>>> GetAllDataTypes()
//        {
//            try
//            {
//                List<DataType> dataTypes = new List<DataType>();

//                using (SqlConnection connection = new SqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();

//                    using (SqlCommand command = new SqlCommand("GetAllDataTypes", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;

//                        using (SqlDataReader reader = await command.ExecuteReaderAsync())
//                        {
//                            while (await reader.ReadAsync())
//                            {
//                                DataType dataType = new DataType
//                                {
//                                    DataTypeID = reader.GetInt32(0),
//                                    DataTypeName = reader.GetString(1),
//                                    Description = reader.GetString(2),
//                                    SampleValues = reader.GetString(3)
//                                };

//                                dataTypes.Add(dataType);
//                            }
//                        }
//                    }

//                    await connection.CloseAsync();
//                }

//                return Ok(dataTypes);
//            }
//            catch (ArgumentException ex)
//            {
//                return BadRequest(ex.Message);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, $"Internal server error: {ex.Message}");
//            }
//        }

//        [Route("GetAllFormControls")]
//        [HttpGet]
//        public async Task<ActionResult<List<DataType>>> GetAllFormControls()
//        {
//            try
//            {
//                List<ControlType> controlType = new List<ControlType>();

//                using (SqlConnection connection = new SqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();

//                    using (SqlCommand command = new SqlCommand("GetAllFormControls", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;

//                        using (SqlDataReader reader = await command.ExecuteReaderAsync())
//                        {
//                            while (await reader.ReadAsync())
//                            {
//                                ControlType item = new ControlType
//                                {
//                                    Id = reader.GetInt64(0),
//                                    ControlName = reader.GetString(1),
//                                    ControlValue = reader.GetString(2)

//                                };
//                                if (controlType != null)
//                                {
//                                    controlType.Add(item);
//                                }

//                            }
//                        }
//                    }

//                    await connection.CloseAsync();
//                }

//                return Ok(controlType);
//            }
//            catch (ArgumentException ex)
//            {
//                return BadRequest(ex.Message);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, $"Internal server error: {ex.Message}");
//            }
//        }


//        [Route("GetAllValidationPatterns")]
//        [HttpGet]
//        public async Task<ActionResult<List<TableColumnInfo>>> GetAllValidationPatterns()
//        {
//            try
//            {
//                List<TableColumnInfo> dataTypes = new List<TableColumnInfo>();

//                using (SqlConnection connection = new SqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();

//                    using (SqlCommand command = new SqlCommand("FormFieldValidationTypes", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;

//                        using (SqlDataReader reader = await command.ExecuteReaderAsync())
//                        {
//                            while (await reader.ReadAsync())
//                            {
//                                TableColumnInfo dataType = new TableColumnInfo
//                                {
//                                    RegxPattern = reader.GetString(0),
//                                    DataText = reader.GetString(0),
//                                    DataValue = reader.GetString(1)
//                                };

//                                dataTypes.Add(dataType);
//                            }
//                        }
//                    }

//                    await connection.CloseAsync();
//                }

//                return Ok(dataTypes);
//            }
//            catch (ArgumentException ex)
//            {
//                return BadRequest(ex.Message);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, $"Internal server error: {ex.Message}");
//            }
//        }

//        [Route("LoadAllTableColumnListForDropDown")]
//        [HttpGet]
//        public async Task<ActionResult<List<LoadDropdown2>>> LoadAllTableColumnListForDropDown()
//        {
//            try
//            {
//                List<LoadDropdown2> dataTypes = new List<LoadDropdown2>();

//                using (SqlConnection connection = new SqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();

//                    using (SqlCommand command = new SqlCommand("LoadAllTableColumnListForDropDown", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;

//                        using (SqlDataReader reader = await command.ExecuteReaderAsync())
//                        {
//                            while (await reader.ReadAsync())
//                            {
//                                LoadDropdown2 dataType = new LoadDropdown2
//                                {
//                                    DataValue = reader.GetString(0),
//                                    DataText = reader.GetString(1),
//                                };

//                                dataTypes.Add(dataType);
//                            }
//                        }
//                    }

//                    await connection.CloseAsync();
//                }

//                return Ok(dataTypes);
//            }
//            catch (ArgumentException ex)
//            {
//                return BadRequest(ex.Message);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, $"Internal server error: {ex.Message}");
//            }
//        }


//        //[Route("GetAllForms")]
//        //[HttpGet]
//        //public async Task<ActionResult<List<FormNames>>> GetAllForms()
//        //{
//        //    try
//        //    {
//        //        List<FormNames> dataTypes = new List<FormNames>();

//        //        using (SqlConnection connection = new SqlConnection(_connectionString))
//        //        {
//        //            await connection.OpenAsync();

//        //            using (SqlCommand command = new SqlCommand("GetAllBaseTables", connection))
//        //            {
//        //                command.CommandType = CommandType.StoredProcedure;

//        //                using (SqlDataReader reader = await command.ExecuteReaderAsync())
//        //                {
//        //                    while (await reader.ReadAsync())
//        //                    {
//        //                        FormNames dataType = new FormNames
//        //                        {
//        //                            Icon = "dashboard",
//        //                            TableName = reader.GetString(1),
//        //                            FormName = reader.GetString(1),
//        //                            ClientFormName = reader.GetString(2),

//        //                        };

//        //                        dataTypes.Add(dataType);
//        //                    }
//        //                }
//        //            }

//        //            await connection.CloseAsync();
//        //        }

//        //        return Ok(dataTypes);
//        //    }
//        //    catch (ArgumentException ex)
//        //    {
//        //        return BadRequest(ex.Message);
//        //    }
//        //    catch (Exception ex)
//        //    {
//        //        return StatusCode(500, $"Internal server error: {ex.Message}");
//        //    }
//        //}

//        //[Route("FormFieldInformation/{tableName}")]
//        //[HttpGet]
//        //public async Task<IActionResult> FormFieldInformation(string tableName)
//        //{
//        //    try
//        //    {
//        //        if (string.IsNullOrWhiteSpace(tableName))
//        //        {
//        //            return BadRequest("Table name cannot be null or empty.");
//        //        }

//        //        List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

//        //        using (SqlConnection connection = new SqlConnection(_connectionString))
//        //        {
//        //            await connection.OpenAsync();

//        //            using (SqlCommand command = new SqlCommand("FormFieldInfo", connection))
//        //            {
//        //                command.CommandType = CommandType.StoredProcedure;
//        //                command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, 128) { Value = tableName });

//        //                using (SqlDataAdapter da = new SqlDataAdapter(command))
//        //                {
//        //                    DataSet ds = new DataSet();
//        //                    da.Fill(ds);

//        //                    if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
//        //                    {
//        //                        foreach (DataRow row in ds.Tables[0].Rows)
//        //                        {
//        //                            Dictionary<string, object> rowDict = new Dictionary<string, object>();

//        //                            foreach (DataColumn column in ds.Tables[0].Columns)
//        //                            {
//        //                                object value = row[column];
//        //                                rowDict[column.ColumnName] = value == DBNull.Value ? null : value.ToString();
//        //                            }

//        //                            dataList.Add(rowDict);
//        //                        }
//        //                    }
//        //                }
//        //            }

//        //            await connection.CloseAsync();

//        //            var apiResult = new { apidata = dataList };

//        //            return Ok(apiResult);
//        //        }
//        //    }
//        //    catch (ArgumentException ex)
//        //    {
//        //        return BadRequest(ex.Message);
//        //    }
//        //    catch (Exception ex)
//        //    {
//        //        return StatusCode(500, $"Internal server error: {ex.Message}");
//        //    }

//        //}

//        //[Route("FormFieldInformationForMobile/{tableName}")]
//        //[HttpGet]
//        //public async Task<IActionResult> FormFieldInformationForMobile(string tableName)
//        //{
//        //    try
//        //    {
//        //        if (string.IsNullOrWhiteSpace(tableName))
//        //        {
//        //            return BadRequest("Table name cannot be null or empty.");
//        //        }

//        //        List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

//        //        using (SqlConnection connection = new SqlConnection(_connectionString))
//        //        {
//        //            await connection.OpenAsync();

//        //            using (SqlCommand command = new SqlCommand("FormFieldInfoForMobile", connection))
//        //            {
//        //                command.CommandType = CommandType.StoredProcedure;
//        //                command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, 128) { Value = tableName });

//        //                using (SqlDataAdapter da = new SqlDataAdapter(command))
//        //                {
//        //                    DataSet ds = new DataSet();
//        //                    da.Fill(ds);

//        //                    if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
//        //                    {
//        //                        foreach (DataRow row in ds.Tables[0].Rows)
//        //                        {
//        //                            Dictionary<string, object> rowDict = new Dictionary<string, object>();

//        //                            foreach (DataColumn column in ds.Tables[0].Columns)
//        //                            {
//        //                                object value = row[column];
//        //                                rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
//        //                            }

//        //                            dataList.Add(rowDict);
//        //                        }
//        //                    }
//        //                }
//        //            }

//        //            await connection.CloseAsync();

//        //            var apiResult = new { apidata = dataList };

//        //            return Ok(apiResult);
//        //        }
//        //    }
//        //    catch (ArgumentException ex)
//        //    {
//        //        return BadRequest(ex.Message);
//        //    }
//        //    catch (Exception ex)
//        //    {
//        //        return StatusCode(500, $"Internal server error: {ex.Message}");
//        //    }

//        //}



//        //[Route("LoadDropDownSingleColumnValues")]
//        //[HttpPost]
//        //public async Task<IActionResult> LoadDropDownSingleColumnValues(LoadDropdown loadDropdown)
//        //{
//        //    List<LoadDropdown> dataList = new List<LoadDropdown>();

//        //    try
//        //    {
//        //        using (SqlConnection connection = new SqlConnection(_connectionString))
//        //        {
//        //            await connection.OpenAsync();

//        //            using (SqlCommand command = new SqlCommand("LoadDropDownSingleColumnValues", connection))
//        //            {
//        //                command.CommandType = CommandType.StoredProcedure;
//        //                command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, 128) { Value = loadDropdown.TableName });
//        //                command.Parameters.Add(new SqlParameter("@FieldName", SqlDbType.NVarChar, -1) { Value = loadDropdown.FieldName });

//        //                using (SqlDataReader reader = await command.ExecuteReaderAsync())
//        //                {
//        //                    while (await reader.ReadAsync())
//        //                    {
//        //                        LoadDropdown dataType = new LoadDropdown
//        //                        {
//        //                            //  DataValue = reader.GetInt32(0),
//        //                            DataText = reader.GetString(0)
//        //                        };
//        //                        dataList.Add(dataType);
//        //                    }
//        //                }
//        //            }
//        //        }

//        //        if (dataList.Count > 0)
//        //        {
//        //            var apiResult = new { apidata = dataList };
//        //            return Ok(apiResult);
//        //        }
//        //        else
//        //        {
//        //            return NotFound("No data found.");
//        //        }
//        //    }
//        //    catch (Exception ex)
//        //    {
//        //        // Log the exception (not implemented here)
//        //        return StatusCode(500, $"Internal server error: {ex.Message}");
//        //    }
//        //}

//        //    [Route("GetFormFieldSettingsInformation")]
//        //    [HttpPost]
//        //    public async Task<List<TableColumnInfo>> UpdateFormFieldSettings(FormOperation formOperation)
//        //    {
//        //        List<TableColumnInfo> tableColumns = new List<TableColumnInfo>();
//        //        string errorMessage = "";
//        //        try
//        //        {
//        //            if (!formOperation.TableName.Equals("") || formOperation.TableName != null)
//        //            {
//        //                //List<TableColumnInfo> tableColumns = new List<TableColumnInfo>();

//        //                using (SqlConnection connection = new SqlConnection(_connectionString))
//        //                {
//        //                    await connection.OpenAsync();
//        //                    using (SqlCommand command = new SqlCommand("GetFormFieldSettingsInformation", connection))
//        //                    {
//        //                        command.CommandType = CommandType.StoredProcedure;
//        //                        command.Parameters.Add(new SqlParameter("@TableName", SqlDbType.NVarChar, 128) { Value = formOperation.TableName });
//        //                        command.Parameters.Add(new SqlParameter("@RecordId", SqlDbType.NVarChar, 128) { Value = formOperation.RecordId });

//        //                        using (SqlDataReader reader = await command.ExecuteReaderAsync())
//        //                        {
//        //                            while (reader.Read())
//        //                            {
//        //                                TableColumnInfo columnInfo = new TableColumnInfo();

//        //                                //columnInfo.OrdinalPosition = reader.IsDBNull(0) ? 0 : reader.GetInt32(0);
//        //                                //columnInfo.ColumnName = reader.IsDBNull(1) ? null : reader.GetString(1);
//        //                                //columnInfo.DataType = reader.IsDBNull(2) ? null : reader.GetString(2) == "varchar" ? "VARCHAR(MAX)" : reader.GetString(2);

//        //                                //                               [Label] ,[IsEnable],	[IsVisible],[InGridView],[PlaceHolder],[RegxPattern],[ErrorMessage],
//        //                                //[ControlCSS],[GridLabel],[Field3],[Field4],[Field5],[Field6],[Field7],[Field8],[Field9],[Field10]

//        //                                columnInfo.Label = reader.IsDBNull(0) ? null : reader.GetString(0);
//        //                                columnInfo.IsEnabled = reader.IsDBNull(1) ? false : reader.GetBoolean(1);
//        //                                columnInfo.IsVisible = reader.IsDBNull(2) ? false : reader.GetBoolean(2);
//        //                                //columnInfo.InGridView = reader.IsDBNull(3) ? false : reader.GetBoolean(3);
//        //                                columnInfo.PlaceHolder = reader.IsDBNull(3) ? null : reader.GetString(3);
//        //                                columnInfo.RegxPattern = reader.IsDBNull(4) ? null : reader.GetString(4);
//        //                                columnInfo.ErrorMessage = reader.IsDBNull(5) ? null : reader.GetString(5);
//        //                                columnInfo.ControlCSS = reader.IsDBNull(6) ? null : reader.GetString(6);
//        //                                //  columnInfo.GridLabel = reader.IsDBNull(8) ? null : reader.GetString(8);
//        //                                columnInfo.IsRequired = reader.IsDBNull(7) ? false : reader.GetBoolean(7);
//        //                                // columnInfo.GridPosition = reader.IsDBNull(10) ? 0 : reader.GetInt32(10);
//        //                                columnInfo.LoadDataInDropdown = reader.IsDBNull(8) ? null : reader.GetString(8);
//        //                                columnInfo.PositionInForm = reader.IsDBNull(9) ? 0 : reader.GetInt32(9);
//        //                                columnInfo.DataFormat = reader.IsDBNull(10) ? null : reader.GetString(10);
//        //                                columnInfo.FieldLock = reader.IsDBNull(11) ? null : reader.GetBoolean(11);
//        //                                columnInfo.Field9 = reader.IsDBNull(12) ? null : reader.GetString(12);
//        //                                columnInfo.Field10 = reader.IsDBNull(13) ? null : reader.GetString(13);
//        //                                //columnInfo.ClientFormName = reader.IsDBNull(20) ? null : reader.GetString(27);
//        //                                //columnInfo.ClientCode = reader.IsDBNull(21) ? null : reader.GetString(21);

//        //                                //columnInfo.AttachedColumnNamesForValues = reader.IsDBNull(23) ? null : reader.GetString(23);
//        //                                //columnInfo.PatternType = reader.IsDBNull(24) ? null : reader.GetString(24);
//        //                                //columnInfo.ClientFormName = reader.IsDBNull(24) ? null : reader.GetString(24);
//        //                                tableColumns.Add(columnInfo);
//        //                            }
//        //                        }

//        //                        await connection.CloseAsync();
//        //                    }
//        //                }


//        //            }
//        //            else
//        //            {
//        //                return null; // Ok("Table created successfully.");
//        //            }
//        //        }
//        //        catch (ArgumentException ex)
//        //        {
//        //            errorMessage = $"Bad Request: {ex.Message}";
//        //        }
//        //        catch (Exception ex)
//        //        {
//        //            errorMessage = $"Internal Server Error: {ex.Message}";
//        //        }

//        //        return tableColumns;

//        //    }

//    }

//}


////for Create ,add  column , drop column
////[{\"columnName\":\"Field1\",\"dataType\":\"INT\"},{\"columnName\":\"Field2\",\"dataType\":\"VARCHAR(MAX)\"},{\"columnName\":\"Field3\",\"dataType\":\"BIT\"}]


////Sample Text

//// { formName: "Users Form",  when find the space then replace the first character
////   columnNames: '[{"columnName":"RoleName","dataType":"VARCHAR(MAX)"},{"columnName":"RoleType","dataType":"VARCHAR(MAX)"},{"columnName":"Role Description","dataType":"VARCHAR(MAX)"}]',
////   formControls: '[
////                      {"columnName":"RoleName","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""},
////                      {"columnName":"RoleType","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""},
////                      {"columnName":"Role Description","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""}
////                  ]',
////   refrenceColumns: '[{"relationFromColumnName":"RoleId","relationTo":"ApplicationRoles","relationToColumnName":"ID"},{"relationFromColumnName":"MenuId","relationTo":"ApplicationMenu","relationToColumnName":"ID"}]',
////   refrenceValue: '[{"tableName" : "ApplicationRoles" ,"columnName" :"Role"},{"tableName" : "ApplicationRoles" ,"columnName" :"RoleType"},{"tableName" : "ApplicationMenu" ,"columnName" :"MenuName"},{"tableName" : "ApplicationMenu" ,"columnName" :"MenuInfo"}]'
//// }


////formName
////columnNames
////formControls
////refrenceColumns
////refrenceValue
