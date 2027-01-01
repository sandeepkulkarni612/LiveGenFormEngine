using LiveGenFormEngineServer.Background_Workers;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore.Metadata.Internal;
using Npgsql;
using NpgsqlTypes;
using System.Data;
using System.Diagnostics;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Repository
{
    public class FormOperationsRepository
    {

        private readonly string _connectionString;
        private readonly DataConversionHelper _dataConversionHelper;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        PdfGenerationService pdfGenerationService;
        private IHeaderTokenValidationService _headerTokenValidationService;
        private readonly PostgreSqlDataTypeHelper _pgTypeHelper;
        private readonly FormFieldOptionResolverService _optionResolver;
        private readonly INotificationRepository _notificationRepository;
        private readonly WebSocketService _webSocketService;
        private readonly JwtTokenGenerationService _jwtTokenGenerationService;
        string errorMessage = "";
        bool prod = false;

        public FormOperationsRepository(SqlConnectionService sqlConnectionService, PdfGenerationService pdfGenerationService,
                            IHeaderTokenValidationService headerTokenValidationService, DataConversionHelper dataConversionHelper,
                            PgSqlQueryExecutor pgSqlQueryExecutor, PostgreSqlDataTypeHelper pgTypeHelper,
                            FormFieldOptionResolverService optionResolver,
                            INotificationRepository notificationRepository,
                            WebSocketService webSocketService,
                            JwtTokenGenerationService jwtTokenGenerationService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            this.pdfGenerationService = pdfGenerationService;
            this._headerTokenValidationService = headerTokenValidationService;
            _dataConversionHelper = dataConversionHelper;
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _pgTypeHelper = pgTypeHelper;
            _optionResolver = optionResolver;
            _notificationRepository = notificationRepository;
            _webSocketService = webSocketService;
            _jwtTokenGenerationService = jwtTokenGenerationService;
        }

        public static bool IsRepeaterFileReference(string? fullJsonData, string columnName, Guid recordId)
        {
            if (string.IsNullOrWhiteSpace(fullJsonData))
                return false;

            using var document = JsonDocument.Parse(fullJsonData);
            return ContainsRepeaterFileReference(document.RootElement, columnName, recordId, false);
        }

        private static bool ContainsRepeaterFileReference(JsonElement element, string columnName, Guid recordId, bool insideArray)
        {
            if (element.ValueKind == JsonValueKind.Array)
                return element.EnumerateArray().Any(item => ContainsRepeaterFileReference(item, columnName, recordId, true));

            if (element.ValueKind != JsonValueKind.Object)
                return false;

            foreach (var property in element.EnumerateObject())
            {
                if (insideArray && string.Equals(property.Name, columnName, StringComparison.OrdinalIgnoreCase)
                    && property.Value.ValueKind == JsonValueKind.String
                    && Guid.TryParse(property.Value.GetString(), out var value) && value == recordId)
                    return true;

                if (ContainsRepeaterFileReference(property.Value, columnName, recordId, insideArray))
                    return true;
            }

            return false;
        }

        public async Task<List<Dictionary<string, object>>> ExecuteOperation(FormOperation formOperation)
        {
            if (formOperation == null)
                throw new ArgumentNullException(nameof(formOperation));

            try
            {
                string userSchema = "";

                if (!string.IsNullOrWhiteSpace(formOperation.SecretToken))
                {
                    var tokenData = _jwtTokenGenerationService.ValidateMobileQrSecrateToken(formOperation.SecretToken);

                    if (tokenData.ContainsKey("Error") && !string.IsNullOrWhiteSpace(tokenData["Error"]))
                    {
                        throw new ArgumentException(tokenData["Error"]);
                    }

                    string tokenQrSecrateKey = tokenData.ContainsKey("QrSecrateKey") ? tokenData["QrSecrateKey"] : string.Empty;
                    string tokenUserEmail = tokenData.ContainsKey("UserEmail") ? tokenData["UserEmail"] : string.Empty;

                    if (string.IsNullOrWhiteSpace(tokenQrSecrateKey) || string.IsNullOrWhiteSpace(tokenUserEmail))
                    {
                        throw new ArgumentException("Invalid secret token payload.");
                    }

                    string getMobileUserDetails = await _pgSqlQueryExecutor.GetTableColumnSingleValue("MobileUsers", "CreatedBy", "QrSecrateKey", tokenQrSecrateKey);

                    var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", getMobileUserDetails);

                    if (userDetails == null || userDetails.Count == 0)
                        return new List<Dictionary<string, object>>();

                    userSchema = userDetails[0]["UserSchemaName"]?.ToString();
                    formOperation.UserEmail = tokenUserEmail;
                    formOperation.QrSecrateKey = tokenQrSecrateKey;
                }
                else if (!string.IsNullOrWhiteSpace(formOperation.QrSecrateKey))
                {
                    string getMobileUserDetails = await _pgSqlQueryExecutor.GetTableColumnSingleValue("MobileUsers", "CreatedBy", "QrSecrateKey", formOperation.QrSecrateKey);

                    var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", getMobileUserDetails);

                    if (userDetails == null || userDetails.Count == 0)
                        return new List<Dictionary<string, object>>();

                    userSchema = userDetails[0]["UserSchemaName"]?.ToString();
                }
                else if (!string.IsNullOrWhiteSpace(formOperation.LicenseCode))
                {
                    //var tokenData = _jwtTokenGenerationService.ValidateMobileQrSecrateToken(formOperation.DeviceToken);

                    string getMobileUserDetails = await _pgSqlQueryExecutor.GetTableColumnSingleValue("MobileUsers", "CreatedBy", "LicenseCode", formOperation.LicenseCode);

                    var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", getMobileUserDetails);

                    if (userDetails == null || userDetails.Count == 0)
                        return new List<Dictionary<string, object>>();

                    userSchema = userDetails[0]["UserSchemaName"]?.ToString();

                    //formOperation.UserEmail = await _pgSqlQueryExecutor.GetTableColumnSingleValue("MobileUsers", "Email", "LicenseCode", formOperation.LicenseCode);
                }
                else
                {
                    if (string.IsNullOrWhiteSpace(formOperation.UserEmail))
                    {
                        formOperation.UserEmail = _headerTokenValidationService.GetUserEmail();
                    }

                    if (string.IsNullOrWhiteSpace(formOperation.UserEmail))
                    {
                        throw new ArgumentException("UserEmail is required for this operation.");
                    }

                    // ---------- GET USER ALL Details ----------
                    var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", formOperation.UserEmail);

                    if (userDetails == null || userDetails.Count == 0)
                        return new List<Dictionary<string, object>>();

                    userSchema = userDetails[0]["UserSchemaName"]?.ToString();

                   // var excludedActions = new[] { "INSERT", "UPDATE", "DELETE" };

                    var excludedActions = new[] { "SELECT"};

                    //if (formOperation.UserEmail.Contains("livegenformengine") && excludedActions.Contains(formOperation.Action, StringComparer.OrdinalIgnoreCase))
                    //{
                    //    formOperation.UserEmail = userDetails[0]["CreatedBy"]?.ToString();
                    //}
                   

                   
                        
                    
                        //formOperation.UserEmail = await _pgSqlQueryExecutor.GetTableColumnSingleValue("UserRegistration", "CreatedBy", "Email", formOperation.UserEmail);
                    
                }


                // ---------- GET Original Table Name ----------
                if (string.IsNullOrWhiteSpace(userSchema))
                    return new List<Dictionary<string, object>>();

                var originalTableName = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormCss", "FormName", "FormCode", formOperation.FormCode);

                if (string.IsNullOrWhiteSpace(originalTableName))
                    return new List<Dictionary<string, object>>();



                // ---------- Check Lock Field Data Allready Exits And All Operations ----------
                if (string.Equals(formOperation.Action, "INSERT", StringComparison.OrdinalIgnoreCase) || string.Equals(formOperation.Action, "UPDATE", StringComparison.OrdinalIgnoreCase))
                {
                    var columns = new List<string>();
                    var parameters = new List<string>();

                    await using var connection = new NpgsqlConnection(_connectionString);
                    await connection.OpenAsync();

                    await using var cmd = new NpgsqlCommand();
                    cmd.Connection = connection;

                    var list = JsonSerializer.Deserialize<List<JsonElement>>(formOperation.JsonData);

                    // Find the columns and parameters check lock exits or not
                    var checkLock = await _pgSqlQueryExecutor.GetSingleRowValueAsync("FormGridTableInfo", "FormCode", formOperation.FormCode);

                    // Filter locked fields and get unique names
                    var lockedFieldNames = checkLock
                        .Where(x =>
                            x.ContainsKey("FieldLock") &&
                            x["FieldLock"] != null &&
                            Convert.ToBoolean(x["FieldLock"]) == true
                        )
                        .Select(x => x["FormFieldUniqueName"]?.ToString())
                        .Where(x => !string.IsNullOrWhiteSpace(x))
                        .ToHashSet(StringComparer.OrdinalIgnoreCase);


                    var whereConditions = new List<string>();
                    var parameters2 = new List<NpgsqlParameter>();

                    foreach (var lockedColumn in lockedFieldNames)
                    {
                        var jsonItem = list.FirstOrDefault(x =>
                            x.TryGetProperty("key", out var keyProp) &&
                            string.Equals(keyProp.GetString(), lockedColumn, StringComparison.OrdinalIgnoreCase)
                        );

                        if (jsonItem.ValueKind == JsonValueKind.Undefined)
                            continue;

                        whereConditions.Add($"\"{lockedColumn}\" = @{lockedColumn}");

                        var valueElement = jsonItem.GetProperty("value");

                        if (valueElement.ValueKind == JsonValueKind.Null)
                        {
                            parameters2.Add(new NpgsqlParameter("@" + lockedColumn, DBNull.Value));
                        }
                        else
                        {
                            string fieldDataType = await _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                                "FormGridTableInfo",
                                "DataType",
                                "FormFieldUniqueName",
                                lockedColumn
                            );

                            if (fieldDataType != null)
                            {
                                var pgResult = _pgTypeHelper.GetPgValueDataType(valueElement.ToString(), fieldDataType);
                                parameters2.Add(new NpgsqlParameter
                                {
                                    ParameterName = "@" + lockedColumn,
                                    Value = pgResult.Value,
                                    NpgsqlDbType = pgResult.DbType
                                });
                            }
                            else
                            {
                                parameters2.Add(new NpgsqlParameter("@" + lockedColumn, valueElement.ToString()));
                            }
                        }
                    }

                    // Only perform the duplicate check when all locked fields are present
                    // in the incoming payload. If none matched (e.g. a partial update that
                    // only touches a single column), skip the check to avoid an invalid
                    // WHERE clause and let the operation proceed.
                    if (whereConditions.Count > 0)
                    {
                        string existsSql;

                        if (string.Equals(formOperation.Action, "INSERT", StringComparison.OrdinalIgnoreCase))
                        {
                            existsSql = $@"
                                            SELECT record_id
                                            FROM {userSchema}.{originalTableName}
                                            WHERE {string.Join(" AND ", whereConditions)}
                                              AND is_active = TRUE  
                                            LIMIT 1;
                                        ";
                        }
                        else
                        {
                            existsSql = $@"
                                            SELECT record_id
                                            FROM {userSchema}.{originalTableName}
                                            WHERE {string.Join(" AND ", whereConditions)}
                                              AND is_active = TRUE
                                              AND record_id <> '{new Guid(formOperation.RecordId)}'
                                            LIMIT 1;
                                        ";
                        }

                        await using var cmdExits = new NpgsqlCommand(existsSql, connection);
                        cmdExits.Parameters.AddRange(parameters2.ToArray());

                        var exitsResult = await cmdExits.ExecuteScalarAsync();

                        if (exitsResult != null)
                        {
                            return new List<Dictionary<string, object>>
                            {
                                new Dictionary<string, object>
                                {
                                    { "totalRowCount", 1 },
                                    {
                                        "apiData",
                                        new Dictionary<string, object>
                                        {
                                            { "Result", "Error" },
                                            { "ResultMessage", "Record already exists" },
                                            { "ResultGuid", exitsResult.ToString() }
                                        }
                                    }
                                }
                            };
                        }
                    }
                }


                if (string.Equals(formOperation.Action, "SELECT", StringComparison.OrdinalIgnoreCase))
                {
                    // ---------- GET ALL VISIBLE COLUMN ----------
                    var gridVisibleColumns = await _pgSqlQueryExecutor.GetGridVisibleColumnList(formOperation.UserEmail, formOperation.FormCode);

                    //var getJoinedTables = await _pgSqlQueryExecutor.GetJoinedTableList(formOperation.UserEmail, formOperation.FormCode, userSchema);

                    // IMPORTANT: gridVisibleColumns must be pre-sanitized
                    // Example: "first_name,last_name,email"
                    // NEVER accept raw user input here
                    string safeColumns = gridVisibleColumns;

                    // ---------- COUNT SQL ---------- created_by = @userEmail       AND
                    string countSql = $@"
                                            SELECT COUNT(id)
                                            FROM {userSchema}.{originalTableName}
                                            WHERE  CAST(created_date As date) BETWEEN @fromDate AND @toDate
                                              AND form_code = @formCode AND is_active = true;
                                        ";

                    // ---------- DATA SQL ---------- {originalTableName}.created_by = @userEmail    AND {safeColumns} , {originalTableName}.created_by AS ""Created By"",                    { safeColumns} , { originalTableName}.created_date AS ""Created Date""
                    string dataSql = $@"
                                           SELECT
                                                {originalTableName}.record_id AS ""RecordId"", 
                                                {safeColumns},
                                                {originalTableName}.created_by AS ""Created By"",    
                                                {originalTableName}.created_date AS ""Created Date""
                                           FROM {userSchema}.{originalTableName}                                     
                                           WHERE CAST({originalTableName}.created_date AS date) BETWEEN @fromDate AND @toDate
                                             AND {originalTableName}.form_code = @formCode
                                             AND {originalTableName}.is_active = TRUE
                                           ORDER BY {originalTableName}.id DESC
                                           OFFSET @offset ROWS
                                           FETCH NEXT @limit ROWS ONLY;
                                       ";



                    var result = new List<Dictionary<string, object>>();
                    long totalRowCount;

                    await using var connection = new NpgsqlConnection(_connectionString);
                    await connection.OpenAsync();

                    // ================= COUNT QUERY =================
                    await using (var countCmd = new NpgsqlCommand(countSql, connection))
                    {
                        countCmd.Parameters.AddRange(new[]
                        {
                             new NpgsqlParameter("@formCode", NpgsqlDbType.Text)
                             {
                                 Value = formOperation.FormCode
                             },
                             new NpgsqlParameter("@userEmail", NpgsqlDbType.Text)
                             {
                                 Value = formOperation.UserEmail
                             },
                             new NpgsqlParameter("@fromDate", NpgsqlDbType.Date)
                             {
                                 Value = DateTime.Parse(formOperation.FromDate).Date
                             },
                             new NpgsqlParameter("@toDate", NpgsqlDbType.Date)
                             {
                                 Value = DateTime.Parse(formOperation.ToDate).Date
                             }
                        });

                        totalRowCount = (long)await countCmd.ExecuteScalarAsync();
                    }

                    // ================= DATA QUERY =================
                    await using (var dataCmd = new NpgsqlCommand(dataSql, connection))
                    {
                        dataCmd.Parameters.AddRange(new[]
                        {
                             new NpgsqlParameter("@formCode", NpgsqlDbType.Text)
                             {
                                 Value = formOperation.FormCode
                             },
                             new NpgsqlParameter("@userEmail", NpgsqlDbType.Text)
                             {
                                 Value = formOperation.UserEmail
                             },
                             new NpgsqlParameter("@fromDate", NpgsqlDbType.Date)
                             {
                                 Value = DateTime.Parse(formOperation.FromDate).Date
                             },
                             new NpgsqlParameter("@toDate", NpgsqlDbType.Date)
                             {
                                 Value = DateTime.Parse(formOperation.ToDate).Date
                             },
                             new NpgsqlParameter("@offset", NpgsqlDbType.Integer)
                             {
                                 Value = formOperation.FromRowNumber == 1 ? 0 : formOperation.FromRowNumber
                             },
                             new NpgsqlParameter("@limit", NpgsqlDbType.Integer)
                             {
                                 Value = formOperation.ToRowNumber
                             }
                        });

                        await using var reader = await dataCmd.ExecuteReaderAsync();

                        // cache control types (VERY important for performance)
                        //var controlTypeCache = new Dictionary<string, string>();

                        while (await reader.ReadAsync())
                        {
                            var rowDict = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);

                            for (int i = 0; i < reader.FieldCount; i++)
                            {
                                string fieldName = reader.GetName(i);
                                object fieldValue = reader.GetValue(i).ToString();
                                string controlType = "";

                                //// ---------- Get ControlType with cache ----------
                                //if (fieldName != "RecordId")
                                //{
                                //    controlType = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormFieldsInformation", "ControlType", "FormFieldUniqueName", fieldName);

                                //    string checkFieldIsJoinedOrNot = await _pgSqlQueryExecutor.IdentifyJoinColumnNames("FormFieldsInformation", "FormCode", "FormFieldUniqueName", fieldName, formOperation.FormCode);

                                //    if (checkFieldIsJoinedOrNot == null)
                                //    {

                                //        string getJointTableName = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormGridableInfo", "JointTableName", "FormFieldUniqueName", fieldName);

                                //        // ---------- Fetch display text ----------
                                //        string sql2 = $@"
                                //            SELECT {fieldName} AS ""DataText""
                                //            FROM {userSchema}.{getJointTableName}
                                //            WHERE id = @id
                                //              AND is_deleted = false;
                                //        ";

                                //        var dropdownOptions = await _pgSqlQueryExecutor.QueryListAsync(sql2,
                                //                                                                        new NpgsqlParameter("@id", fieldValue));






                                //        List<Dictionary<string, string>> textValue = await pdfGenerationService.GetJoinedColumnNameDataTextValue(formOperation.FormCode, fieldName, fieldValue.ToString(), userSchema);

                                //        if (textValue != null && textValue.Count > 0)
                                //        {
                                //            rowDict[fieldName] = fieldValue;

                                //            string jointColumnName = textValue[0]["JointColumnName"];

                                //            rowDict[jointColumnName] = textValue[0]["DataText"];

                                //        }

                                //        continue;
                                //    }

                                //}

                                //// ---------- DATE ----------
                                //if (controlType == "date-picker" && DateTime.TryParse(fieldValue.ToString(), out DateTime dateOnly))
                                //{
                                //    rowDict[fieldName] = dateOnly.ToString("dd-MM-yyyy");
                                //}

                                //// ---------- DATETIME ----------
                                //else if (controlType == "mat-date-picker" || fieldName == "CreatedAt")
                                //{
                                //    if (DateTime.TryParse(fieldValue.ToString(), out DateTime dateTime))
                                //    {
                                //        rowDict[fieldName] = dateTime.ToString("dd-MM-yyyy hh:mm:ss tt");
                                //    }
                                //}

                                //// ---------- TIME ----------
                                //else if (controlType == "time-picker" && DateTime.TryParse(fieldValue.ToString(), out DateTime time))
                                //{
                                //    rowDict[fieldName] = time.ToString("hh:mm:ss tt");
                                //}

                                //// ---------- CHECKBOX ----------
                                //else if (controlType == "mat-checkbox")
                                //{
                                //    rowDict[fieldName] = bool.TryParse(fieldValue.ToString(), out bool isChecked) ? (isChecked ? "Yes" : "No") : "No";
                                //}

                                //// ---------- Mat Radio Button ----------
                                //else if (controlType == "mat-radio-button" && long.TryParse(fieldValue.ToString(), out _))
                                //{

                                //    //List<Dictionary<string, string>> textValue = await pdfGenerationService.GetJoinedColumnNameDataTextValue(formOperation.FormCode, fieldName, fieldValue.ToString(), userSchema);

                                //    //if (textValue != null && textValue.Count > 0)
                                //    //{
                                //        rowDict[fieldName] = fieldValue;

                                //    //    string jointColumnName = textValue[0]["JointColumnName"];

                                //      //  rowDict[jointColumnName] = textValue[0]["DataText"];

                                //   // }
                                //}

                                //// ---------- Mat Select ----------
                                //else if (controlType == "mat-select" && long.TryParse(fieldValue.ToString(), out _))
                                //{
                                //    //List<Dictionary<string, string>> textValue = await pdfGenerationService.GetJoinedColumnNameDataTextValue(formOperation.FormCode, fieldName, fieldValue.ToString(), userSchema);

                                //    //if (textValue != null && textValue.Count > 0)
                                //    //{
                                //        rowDict[fieldName] = fieldValue;

                                //    //    string jointColumnName = textValue[0]["JointColumnName"];

                                //      //  rowDict[jointColumnName] = textValue[0]["DataText"];

                                //    //}
                                //}
                                //// ---------- Multiple CHECKBOX List ----------
                                //else if (controlType == "mat-checkbox-list" && Guid.TryParse(fieldValue.ToString(), out _))
                                //{
                                //    //List<Dictionary<string, string>> textValue = await pdfGenerationService.GetMulitpleCheckBoxDataTextByRecordId(formOperation.FormCode, fieldName, fieldValue.ToString(), userSchema);

                                //    //if (textValue != null && textValue.Count > 0)
                                //    //{
                                //        rowDict[fieldName] = fieldValue;

                                //    //    string jointColumnName = textValue[0]["JointColumnName"];

                                //     //   rowDict[jointColumnName] = textValue[0]["DataText"];

                                //   // }
                                //}
                                //// ---------- DEFAULT ----------
                                //else
                                //{
                                rowDict[fieldName] = string.IsNullOrEmpty(fieldValue.ToString()) ? null : fieldValue;
                                //}
                            }

                            result.Add(rowDict);
                        }
                    }
                    // For Multi select
                    await ApplyMultiSelectDisplayValuesAsync(result, formOperation.FormCode, userSchema);

                    // For Dropdown / Radio
                    await ApplySelectDisplayValuesAsync(result, formOperation.FormCode);

                    // For Checkbox / Toggle
                    await ApplyBooleanDisplayValuesAsync(result, formOperation.FormCode);

                    // ---------- RESPONSE ----------
                    return new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "totalRowCount", totalRowCount },
                            { "apiData", result }
                        }
                    };
                }

                else if (string.Equals(formOperation.Action, "GETBYRECORDID", StringComparison.OrdinalIgnoreCase))
                {

                    string sql = $@"
                                       SELECT record_id, *
                                       FROM {userSchema}.{originalTableName}
                                       WHERE                                          
                                          form_code = @formCode
                                         AND record_id = @recordId;
                                   ";

                    var result = new List<Dictionary<string, object>>();

                    await using var connection = new NpgsqlConnection(_connectionString);
                    await connection.OpenAsync();
                    await using var cmd = new NpgsqlCommand(sql, connection);

                    // ---------- PARAMETERS ---------- AND CAST(created_at AS DATE) BETWEEN @fromDate AND @toDate created_by = @userEmail AND
                    cmd.Parameters.AddRange(new[]
                                    {
                                        new NpgsqlParameter("@formCode", NpgsqlDbType.Text)
                                        {
                                            Value = formOperation.FormCode
                                        },
                                        //new NpgsqlParameter("@userEmail", NpgsqlDbType.Text)
                                        //{
                                        //    Value = formOperation.UserEmail
                                        //},
                                        //new NpgsqlParameter("@fromDate", NpgsqlDbType.Date)
                                        //{
                                        //    Value = DateTime.Parse(formOperation.FromDate).Date
                                        //},
                                        //new NpgsqlParameter("@toDate", NpgsqlDbType.Date)
                                        //{
                                        //    Value = DateTime.Parse(formOperation.ToDate).Date
                                        //},
                                        new NpgsqlParameter("@recordId", NpgsqlDbType.Uuid)
                                        {
                                            Value = Guid.Parse(formOperation.RecordId)
                                        }

                                    });

                    // ---------- DATA QUERY ----------
                    await using var reader = await cmd.ExecuteReaderAsync();

                    while (await reader.ReadAsync())
                    {
                        var row = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);

                        for (int i = 0; i < reader.FieldCount; i++)
                        {
                            row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                        }

                        result.Add(row);
                    }

                    // ---------- RESPONSE ----------
                    var response = new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "totalRowCount", result.Count },
                            { "apiData", result }
                        }
                    };

                    return response;

                }

                else if (string.Equals(formOperation.Action, "INSERT", StringComparison.OrdinalIgnoreCase))
                {
                    var columns = new List<string>();
                    var parameters = new List<string>();

                    await using var connection = new NpgsqlConnection(_connectionString);
                    await connection.OpenAsync();

                    await using var cmd = new NpgsqlCommand();
                    cmd.Connection = connection;

                    var list = JsonSerializer.Deserialize<List<JsonElement>>(formOperation.JsonData);

                    // ---------- BULK-LOAD field metadata in ONE query (avoids N2 per-field round-trips) ----------
                    var fieldMetaRows = await _pgSqlQueryExecutor.QueryListAsync(
                        @"SELECT form_field_unique_name, data_type, control_type
                          FROM livegen.form_grid_table_info
                          WHERE form_code = @formCode AND is_delete = false",
                        new NpgsqlParameter("@formCode", formOperation.FormCode));

                    var fieldMeta = fieldMetaRows.ToDictionary(
                        r => r["FormFieldUniqueName"]?.ToString() ?? "",
                        r => (DataType: r["DataType"]?.ToString(), ControlType: r["ControlType"]?.ToString()),
                        StringComparer.OrdinalIgnoreCase);

                    foreach (var item in list)
                    {
                        string column = item.GetProperty("key").GetString();

                        // Resolve from pre-loaded dictionary  no extra DB round-trip
                        var fieldDataType = fieldMeta.TryGetValue(column ?? "", out var m1) ? m1.DataType : null;
                        var fieldControlType = fieldMeta.TryGetValue(column ?? "", out var m2) ? m2.ControlType : null;

                        if (fieldDataType != null)
                        {

                            var pgResult = _pgTypeHelper.GetPgValueDataType(item.GetProperty("value").ToString(), fieldDataType);
                            if (fieldControlType == "time")
                            {
                                TimeSpan birthTime = DateTime.Parse(pgResult.Value.ToString()).TimeOfDay;

                                cmd.Parameters.Add(new NpgsqlParameter
                                {
                                    ParameterName = $"@{column}",
                                    Value = birthTime,
                                    NpgsqlDbType = NpgsqlTypes.NpgsqlDbType.Time
                                });
                            }
                            else
                            {
                                cmd.Parameters.Add(new NpgsqlParameter
                                {
                                    ParameterName = $"@{column}",
                                    Value = pgResult.Value,
                                    NpgsqlDbType = pgResult.DbType
                                });
                            }

                            columns.Add(column.ToLower());
                            parameters.Add("@" + column);
                        }
                    }



                    // ---------- SYSTEM COLUMNS ----------
                    columns.Add("created_by");
                    parameters.Add("@createdBy");

                    columns.Add("created_date");
                    parameters.Add("NOW()");

                    columns.Add("form_code");
                    parameters.Add("@formCode");

                    columns.Add("client_code");
                    parameters.Add("@clientCode");

                    columns.Add("is_active");
                    parameters.Add("@isActive");

                    cmd.Parameters.Add(new NpgsqlParameter("@createdBy", NpgsqlDbType.Text)
                    {
                        Value = formOperation.UserEmail
                    });
                    cmd.Parameters.Add(new NpgsqlParameter("@formCode", NpgsqlDbType.Text)
                    {
                        Value = formOperation.FormCode
                    });
                    cmd.Parameters.Add(new NpgsqlParameter("@clientCode", NpgsqlDbType.Text)
                    {
                        Value = "SAND"
                    });
                    cmd.Parameters.AddWithValue("@isActive", true);

                    bool hasJsonDataColumn = false;
                    await using (var hasJsonColCmd = new NpgsqlCommand(@"
                            SELECT EXISTS (
                                SELECT 1
                                FROM information_schema.columns
                                WHERE table_schema = @schema
                                  AND table_name = @table
                                  AND column_name = 'json_data'
                            );", connection))
                    {
                        hasJsonColCmd.Parameters.AddWithValue("@schema", userSchema);
                        hasJsonColCmd.Parameters.AddWithValue("@table", originalTableName.ToLower());
                        hasJsonDataColumn = Convert.ToBoolean(await hasJsonColCmd.ExecuteScalarAsync());
                    }

                    if (hasJsonDataColumn && !string.IsNullOrWhiteSpace(formOperation.FullJsonData))
                    {
                        columns.Add("json_data");
                        parameters.Add("@fullJsonData");
                        cmd.Parameters.Add("@fullJsonData", NpgsqlDbType.Jsonb).Value = formOperation.FullJsonData;
                    }

                    // ---------- INSERT SQL ----------
                    cmd.CommandText = $@"
                                            INSERT INTO {userSchema}.{originalTableName}
                                            ({string.Join(",", columns)})
                                            VALUES
                                            ({string.Join(",", parameters)})
                                            RETURNING record_id;
                                        ";

                    // ---------- EXECUTE ----------
                    Guid insertedRecordId = (Guid)await cmd.ExecuteScalarAsync();

                    //---- Update File column Guid ----

                    try
                    {
                        string sql = @" SELECT form_field_unique_name FROM livegen.form_grid_table_info                 
                                        WHERE form_code = @formCode
                                        AND is_delete = false
                                        AND control_type IN (
                                            'file',
                                            'photowithcomment',
                                            'documentwithexpiration',
                                            'documentwithexpirationandremarknote',
                                            'multiselect',
                                            'webcamphoto',
                                            'imageannotation'
                                        );
                        ";

                        var getFileControlList = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formOperation.FormCode));

                        if (getFileControlList.Count > 0)
                        {
                            var setClauses = new List<string>();
                            var getFileControlRecordId = new List<string>();
                            int i = 0;
                            try
                            {

                                foreach (var item in getFileControlList)
                                {
                                    string column = item["FormFieldUniqueName"]?.ToString();

                                    // Reuse pre-loaded metadata  no extra DB round-trip
                                    string? getControType = fieldMeta.TryGetValue(column ?? "", out var fmInsert) ? fmInsert.ControlType : null;

                                    if (getControType == "multiselect")
                                    {

                                        string updateTempRecordIdOfDocuments = $@"
                                                            UPDATE {userSchema}.{originalTableName}
                                                            SET {column} = @new_value
                                                            WHERE record_id = @record_id
                                                              AND is_active = true;";

                                        var rowsAffected = await _pgSqlQueryExecutor.ExecuteAsync(
                                            updateTempRecordIdOfDocuments,
                                            new NpgsqlParameter("@new_value", insertedRecordId), // put your new value here
                                            new NpgsqlParameter("@record_id", new Guid(insertedRecordId.ToString()))
                                        );

                                    }
                                    else
                                    {
                                        string getTempRecordIdOfDocuments = $@" SELECT {originalTableName}.{column} AS data_text FROM {userSchema}.{originalTableName}
                                                                     where record_id = @record_id and is_active = true";

                                        var getUploadTimeRecordId = await _pgSqlQueryExecutor.QueryListAsync(getTempRecordIdOfDocuments, new NpgsqlParameter("@record_id", new Guid(insertedRecordId.ToString())));


                                        string updateInsertedRecordIdInDocumentsTable = @" UPDATE livegen.form_document_details SET record_id_for_table_join = @record_id 
                                                                                  where form_code = @form_code and file_upload_column_name = @file_upload_column_name and user_email = @user_email and record_id_for_table_join = @record_id_for_table_join and is_active = true";

                                        // No uploaded temp file for this control yet; skip link sync.
                                        if (getUploadTimeRecordId.Count == 0 || getUploadTimeRecordId[0]["DataText"] == null)
                                            continue;

                                        string joinRecordId = getUploadTimeRecordId[0]["DataText"].ToString();
                                        if (!Guid.TryParse(joinRecordId, out var joinRecordGuid))
                                            continue;
                                        if (IsRepeaterFileReference(formOperation.FullJsonData, column, joinRecordGuid))
                                            continue;

                                        var updatedRecordIdInFormDocumentTable = await _pgSqlQueryExecutor.ExecuteAsync(updateInsertedRecordIdInDocumentsTable,
                                                                                                                   new NpgsqlParameter("@form_code", formOperation.FormCode),
                                                                                                                   new NpgsqlParameter("@user_email", formOperation.UserEmail),
                                                                                                                   new NpgsqlParameter("@file_upload_column_name", column),
                                                                                                                   new NpgsqlParameter("@record_id", new Guid(insertedRecordId.ToString())),
                                                                                                                   new NpgsqlParameter("@record_id_for_table_join", joinRecordGuid));

                                        // If a notification was created with the old temp UUID before the form was saved,
                                        // update it now so the notification correctly points to the permanent record.
                                        string updateNotificationsWithPermanentRecordId = @"UPDATE livegen.notifications
                                                                                              SET reference_table_record_id = @new_record_id
                                                                                              WHERE reference_table_record_id = @old_record_id
                                                                                                AND form_code = @form_code
                                                                                                AND is_active = true";

                                        await _pgSqlQueryExecutor.ExecuteAsync(updateNotificationsWithPermanentRecordId,
                                                                                new NpgsqlParameter("@new_record_id", insertedRecordId.ToString()),
                                                                                new NpgsqlParameter("@old_record_id", joinRecordGuid.ToString()),
                                                                                new NpgsqlParameter("@form_code", formOperation.FormCode));
                                    }

                                }
                            }
                            catch (Exception ex)
                            {
                                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                                throw;
                            }

                            cmd.Parameters.Clear();

                            foreach (var item in getFileControlList)
                            {
                                string column = item["FormFieldUniqueName"]?.ToString();

                                if (string.IsNullOrWhiteSpace(column))
                                    continue;

                                // SAFE parameter name
                                string paramName = $"@p{i++}";

                                // QUOTE column name
                                setClauses.Add($"\"{column.ToLower()}\" = {paramName}");

                                cmd.Parameters.AddWithValue(paramName, insertedRecordId);
                            }

                            // WHERE
                            cmd.Parameters.AddWithValue("@recordId", new Guid(insertedRecordId.ToString()));
                            cmd.Parameters.AddWithValue("@formCode", formOperation.FormCode);

                            cmd.CommandText = $@" UPDATE {userSchema}.{originalTableName}
                                                SET {string.Join(", ", setClauses)}
                                                WHERE record_id = @recordId
                                                  AND form_code = @formCode
                                                  AND is_active = TRUE
                                                RETURNING record_id;
                                            ";

                            var updatedRecordId = await cmd.ExecuteScalarAsync();

                            if (updatedRecordId == null)
                                Debug.WriteLine("No rows updated (WHERE clause mismatch).");
                        }
                    }
                    catch (Exception ex)
                    {
                        Debug.WriteLine($"Error updating file fields: {ex}");
                        throw;
                    }


                    // ---------- NOTIFICATION ----------
                    _ = Task.Run(async () =>
                    {
                        try
                        {
                            await _notificationRepository.InsertNewRecordNotificationAsync(
                                formOperation.FormCode,
                                null, // form_name not available here; repo uses formCode as fallback
                                insertedRecordId.ToString(),
                                formOperation.UserEmail,
                                "INSERT"
                            );
                            // Push real-time update to the user
                            var payload = new { type = "notification_update", timestamp = DateTime.UtcNow };
                            await _webSocketService.SendToUserAsync(formOperation.UserEmail, payload);
                        }
                        catch (Exception ex)
                        {
                            Debug.WriteLine($"Notification insert failed: {ex.Message}");
                        }
                    });

                    // ---------- RESPONSE ----------
                    var response = new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "totalRowCount", 1 },
                            {
                                "apiData",
                                new Dictionary<string, object>
                                {
                                    { "Result", "Success" },
                                    { "ResultMessage", "Record inserted successfully" },
                                    { "ResultGuid", insertedRecordId }
                                }
                            }
                        }
                    };

                    return response;

                }

                else if (string.Equals(formOperation.Action, "UPDATE", StringComparison.OrdinalIgnoreCase))
                {
                    var setClauses = new List<string>();

                    var columns = new List<string>();
                    var parameters = new List<string>();

                    await using var connection = new NpgsqlConnection(_connectionString);
                    await connection.OpenAsync();

                    await using var cmd = new NpgsqlCommand();
                    cmd.Connection = connection;

                    var list = JsonSerializer.Deserialize<List<JsonElement>>(formOperation.JsonData);

                    // ---------- BULK-LOAD field metadata in ONE query ----------
                    var fieldMetaRowsUpd = await _pgSqlQueryExecutor.QueryListAsync(
                        @"SELECT form_field_unique_name, data_type, control_type
                          FROM livegen.form_grid_table_info
                          WHERE form_code = @formCode AND is_delete = false",
                        new NpgsqlParameter("@formCode", formOperation.FormCode));

                    var fieldMetaUpd = fieldMetaRowsUpd.ToDictionary(
                        r => r["FormFieldUniqueName"]?.ToString() ?? "",
                        r => (DataType: r["DataType"]?.ToString(), ControlType: r["ControlType"]?.ToString()),
                        StringComparer.OrdinalIgnoreCase);

                    foreach (var item in list)
                    {
                        string column = item.GetProperty("key").GetString();
                        //string valueElement = item.GetProperty("value");

                        // Resolve from pre-loaded dictionary  no extra DB round-trip
                        var fieldDataType = fieldMetaUpd.TryGetValue(column ?? "", out var mu1) ? mu1.DataType : null;
                        var fieldControlType = fieldMetaUpd.TryGetValue(column ?? "", out var mu2) ? mu2.ControlType : null;

                        if (fieldDataType != null)
                        {

                            var pgResult = _pgTypeHelper.GetPgValueDataType(item.GetProperty("value").ToString(), fieldDataType);

                            if (fieldControlType == "time")
                            {
                                TimeSpan birthTime = DateTime.Parse(pgResult.Value.ToString()).TimeOfDay;

                                cmd.Parameters.Add(new NpgsqlParameter
                                {
                                    ParameterName = $"@{column}",
                                    Value = birthTime,
                                    NpgsqlDbType = NpgsqlTypes.NpgsqlDbType.Time
                                });
                            }
                            else
                            {
                                cmd.Parameters.Add(new NpgsqlParameter
                                {
                                    ParameterName = $"@{column}",
                                    Value = pgResult.Value ?? DBNull.Value,
                                    NpgsqlDbType = pgResult.DbType
                                });
                            }


                            columns.Add(column);
                            parameters.Add("@" + column);

                            setClauses.Add($"{column} = {"@" + column}");
                        }
                    }

                    // ---------- SYSTEM COLUMNS ----------
                    setClauses.Add("updated_by = @updatedBy");
                    setClauses.Add("updated_date = NOW()");

                    bool hasJsonDataColumn = false;
                    await using (var hasJsonColCmd = new NpgsqlCommand(@"
                            SELECT EXISTS (
                                SELECT 1
                                FROM information_schema.columns
                                WHERE table_schema = @schema
                                  AND table_name = @table
                                  AND column_name = 'json_data'
                            );", connection))
                    {
                        hasJsonColCmd.Parameters.AddWithValue("@schema", userSchema);
                        hasJsonColCmd.Parameters.AddWithValue("@table", originalTableName.ToLower());
                        hasJsonDataColumn = Convert.ToBoolean(await hasJsonColCmd.ExecuteScalarAsync());
                    }

                    if (hasJsonDataColumn && !string.IsNullOrWhiteSpace(formOperation.FullJsonData))
                    {
                        setClauses.Add("json_data = @fullJsonData");
                        cmd.Parameters.Add("@fullJsonData", NpgsqlDbType.Jsonb).Value = formOperation.FullJsonData;
                    }

                    if (!string.IsNullOrWhiteSpace(formOperation.ExpectedFullJsonData))
                    {
                        if (!hasJsonDataColumn)
                            throw new InvalidOperationException("The record does not support nested data updates.");
                        cmd.Parameters.Add("@expectedFullJsonData", NpgsqlDbType.Jsonb).Value = formOperation.ExpectedFullJsonData;
                    }

                    cmd.Parameters.AddWithValue("@updatedBy", formOperation.UserEmail);

                    // ---------- WHERE ----------
                    cmd.Parameters.AddWithValue("@recordId", new Guid(formOperation.RecordId));
                    cmd.Parameters.AddWithValue("@formCode", formOperation.FormCode);

                    // ---------- UPDATE SQL ----------
                    cmd.CommandText = $@"
                                            UPDATE {userSchema}.{originalTableName}
                                            SET {string.Join(",", setClauses)}
                                            WHERE record_id = @recordId
                                              AND form_code = @formCode
                                              AND is_active = TRUE
                                              {(string.IsNullOrWhiteSpace(formOperation.ExpectedFullJsonData) ? "" : "AND json_data = @expectedFullJsonData")}
                                            RETURNING record_id;
                                        ";

                    // ---------- EXECUTE ----------
                    var updateResult = await cmd.ExecuteScalarAsync();
                    if (updateResult == null && !string.IsNullOrWhiteSpace(formOperation.ExpectedFullJsonData))
                        throw new InvalidOperationException("The record has changed. Reload it before saving.");
                    Guid updatedRecordId = (Guid)updateResult;

                    //---- Update File column Guid ----
                    Guid insertedRecordId = updatedRecordId;
                    try
                    {
                        string sql = @" SELECT form_field_unique_name FROM livegen.form_grid_table_info                 
                                        WHERE form_code = @formCode
                                        AND is_delete = false
                                        AND control_type IN (
                                            'file',
                                            'photoWithComment',
                                            'documentWithExpiration',
                                            'documentWithExpirationAndRemarkNote',
                                            'multiselect'
                                        );
                        ";

                        var getFileControlList = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formOperation.FormCode));

                        if (getFileControlList.Count > 0)
                        {
                            var setClauses6 = new List<string>();
                            var getFileControlRecordId = new List<string>();
                            int i = 0;
                            try
                            {

                                foreach (var item in getFileControlList)
                                {
                                    string column = item["FormFieldUniqueName"]?.ToString();

                                    // Reuse pre-loaded metadata  no extra DB round-trip
                                    string? getControType = fieldMetaUpd.TryGetValue(column ?? "", out var fmUpd) ? fmUpd.ControlType : null;

                                    if (getControType == "multiselect")
                                    {

                                        string updateTempRecordIdOfDocuments = $@"
                                                            UPDATE {userSchema}.{originalTableName}
                                                            SET {column} = @new_value
                                                            WHERE record_id = @record_id
                                                              AND is_active = true;";

                                        var rowsAffected = await _pgSqlQueryExecutor.ExecuteAsync(
                                            updateTempRecordIdOfDocuments,
                                            new NpgsqlParameter("@new_value", insertedRecordId), // put your new value here
                                            new NpgsqlParameter("@record_id", new Guid(insertedRecordId.ToString()))
                                        );

                                    }
                                    else
                                    {
                                        string getTempRecordIdOfDocuments = $@" SELECT {originalTableName}.{column} AS data_text FROM {userSchema}.{originalTableName}
                                                                     where record_id = @record_id and is_active = true";

                                        var getUploadTimeRecordId = await _pgSqlQueryExecutor.QueryListAsync(getTempRecordIdOfDocuments, new NpgsqlParameter("@record_id", new Guid(insertedRecordId.ToString())));


                                        string updateInsertedRecordIdInDocumentsTable = @" UPDATE livegen.form_document_details SET record_id_for_table_join = @record_id 
                                                                                  where form_code = @form_code and file_upload_column_name = @file_upload_column_name and user_email = @user_email and record_id_for_table_join = @record_id_for_table_join and is_active = true";

                                        // No uploaded temp file for this control yet; skip link sync.
                                        if (getUploadTimeRecordId.Count == 0 || getUploadTimeRecordId[0]["DataText"] == null)
                                            continue;

                                        string joinRecordId = getUploadTimeRecordId[0]["DataText"].ToString();
                                        if (!Guid.TryParse(joinRecordId, out var joinRecordGuid))
                                            continue;
                                        if (IsRepeaterFileReference(formOperation.FullJsonData, column, joinRecordGuid))
                                            continue;

                                        var updatedRecordIdInFormDocumentTable = await _pgSqlQueryExecutor.ExecuteAsync(updateInsertedRecordIdInDocumentsTable,
                                                                                                                   new NpgsqlParameter("@form_code", formOperation.FormCode),
                                                                                                                   new NpgsqlParameter("@user_email", formOperation.UserEmail),
                                                                                                                   new NpgsqlParameter("@file_upload_column_name", column),
                                                                                                                   new NpgsqlParameter("@record_id", new Guid(insertedRecordId.ToString())),
                                                                                                                   new NpgsqlParameter("@record_id_for_table_join", joinRecordGuid));

                                        // If a notification was created with the old temp UUID before the form was saved,
                                        // update it now so the notification correctly points to the permanent record.
                                        string updateNotificationsWithPermanentRecordId = @"UPDATE livegen.notifications
                                                                                              SET reference_table_record_id = @new_record_id
                                                                                              WHERE reference_table_record_id = @old_record_id
                                                                                                AND form_code = @form_code
                                                                                                AND is_active = true";

                                        var notificationUpdated = await _pgSqlQueryExecutor.ExecuteAsync(updateNotificationsWithPermanentRecordId,
                                                                                                                    new NpgsqlParameter("@new_record_id", insertedRecordId.ToString()),
                                                                                                                    new NpgsqlParameter("@old_record_id", joinRecordGuid.ToString()),
                                                                                                                    new NpgsqlParameter("@form_code", formOperation.FormCode));

                                    }
                                }
                            }
                            catch (Exception ex)
                            {
                                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                                throw;
                            }


                            foreach (var item in getFileControlList)
                            {
                                string column = item["FormFieldUniqueName"]?.ToString();

                                if (string.IsNullOrWhiteSpace(column))
                                    continue;

                                // SAFE parameter name
                                string paramName = $"@p{i++}";

                                // QUOTE column name
                                setClauses6.Add($"\"{column.ToLower()}\" = {paramName}");

                                cmd.Parameters.AddWithValue(paramName, insertedRecordId);
                            }

                            // WHERE
                            cmd.Parameters.AddWithValue("@recordId", new Guid(insertedRecordId.ToString()));
                            cmd.Parameters.AddWithValue("@formCode", formOperation.FormCode);

                            cmd.CommandText = $@" UPDATE {userSchema}.{originalTableName}
                                                SET {string.Join(", ", setClauses6)}
                                                WHERE record_id = @recordId
                                                  AND form_code = @formCode
                                                  AND is_active = TRUE
                                                RETURNING record_id;
                                            ";

                            var updatedRecordId3 = await cmd.ExecuteScalarAsync();
                            updatedRecordId = new Guid(updatedRecordId3.ToString());
                            if (updatedRecordId3 == null)
                                Debug.WriteLine("No rows updated (WHERE clause mismatch).");
                        }
                    }
                    catch (Exception ex)
                    {
                        Debug.WriteLine($"Error updating file fields: {ex}");
                        throw;
                    }

                    // ---------- DOC-EXPIRY NOTIFICATION (only if form has expirable file controls) ----------
                    _ = Task.Run(async () =>
                    {
                        try
                        {
                            await _notificationRepository.SyncDocumentExpirationNotificationsAsync();
                            await _notificationRepository.CleanupStaleDocExpiryNotificationsAsync();
                            var users = await _notificationRepository.GetUsersWithNewNotificationsAsync();
                            foreach (var u in users)
                            {
                                var payload = new { type = "notification_update", timestamp = DateTime.UtcNow };
                                await _webSocketService.SendToUserAsync(u, payload);
                            }
                        }
                        catch (Exception ex)
                        {
                            Debug.WriteLine($"Post-update doc expiry sync failed: {ex.Message}");
                        }
                    });

                    //-------------------------------- Mobile Job Status Complete -------------------------------------------------------

                    if (formOperation.DeviceType == "MobileApp")
                    {
                        try
                        {
                            const string updateMobileJobStatus = @"
                                UPDATE livegen.mobile_jobs
                                SET job_status = 'Completed', job_submitted_date = CURRENT_TIMESTAMP, updated_date = CURRENT_TIMESTAMP, updated_by = @job_assigned_user
                                WHERE form_code = @form_code AND job_assigned_user = @job_assigned_user
                                  AND is_active = TRUE
                                  AND record_id_for_table_join = @record_id_for_table_join;
                            ";

                            await using var jobConn = new NpgsqlConnection(_connectionString);
                            await jobConn.OpenAsync();
                            await using var jobCmd = new NpgsqlCommand(updateMobileJobStatus, jobConn);
                            jobCmd.Parameters.Add(new NpgsqlParameter("@form_code", NpgsqlDbType.Text) { Value = formOperation.FormCode });
                            jobCmd.Parameters.Add(new NpgsqlParameter("@job_assigned_user", NpgsqlDbType.Text) { Value = formOperation.UserEmail });
                            jobCmd.Parameters.Add(new NpgsqlParameter("@record_id_for_table_join", NpgsqlDbType.Uuid) { Value = new Guid(formOperation.RecordId.ToString())});

                            var rowsAffected = await jobCmd.ExecuteNonQueryAsync();
                            if (rowsAffected == 0)
                            {
                                Debug.WriteLine($"Mobile job status update: no matching rows for user={formOperation.UserEmail}, record={formOperation.RecordId}");
                            }
                        }
                        catch (Exception ex)
                        {
                            // Do not fail the main form update when background job status sync fails.
                            Debug.WriteLine($"Mobile job status update failed: {ex}");
                        }
                    }

                    // ---------- RESPONSE ----------
                    var response = new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "totalRowCount", 1 },
                            {
                                "apiData",
                                new Dictionary<string, object>
                                {
                                    { "Result", "Success" },
                                    { "ResultMessage", "Record updated successfully" },
                                    { "ResultGuid", updatedRecordId }
                                }
                            }
                        }
                    };

                    return response;
                }

                else if (string.Equals(formOperation.Action, "DELETE", StringComparison.OrdinalIgnoreCase))
                {
                    string sql = $@"
                                      UPDATE {userSchema}.{originalTableName}
                                      SET is_active = FALSE,
                                          is_delete = TRUE,
                                            updated_date = NOW()
                                      WHERE is_active = TRUE
                                        AND form_code = @formCode
                                        AND record_id = @recordId;
                                  ";

                    await using var connection = new NpgsqlConnection(_connectionString);
                    await connection.OpenAsync();
                    await using var cmd = new NpgsqlCommand(sql, connection);

                    // ---------- PARAMETERS ----------
                    cmd.Parameters.AddRange(new[]
                    {
                        new NpgsqlParameter("@formCode", NpgsqlDbType.Text)
                        {
                            Value = formOperation.FormCode
                        },
                        new NpgsqlParameter("@recordId", NpgsqlDbType.Uuid)
                        {
                            Value = Guid.Parse(formOperation.RecordId)
                        }
                    });

                    // ---------- EXECUTE ----------
                    int rowsAffected = await cmd.ExecuteNonQueryAsync();

                    if (rowsAffected == 0)
                    {
                        return new List<Dictionary<string, object>>
                        {
                            new()
                            {
                                { "totalRowCount", 0 },
                                {
                                    "apiData",
                                    new Dictionary<string, object>
                                    {
                                        { "Result", "Error" },
                                        { "ResultMessage", "Record was not found or has already been deleted." },
                                        { "ResultGuid", formOperation.RecordId }
                                    }
                                }
                            }
                        };
                    }

                    try
                    {
                        string deleteMobileJobsQuery = @" UPDATE livegen.mobile_jobs Set is_active = false, is_delete = true, updated_date = NOW() ,updated_by  = @userEmail
                                                            where record_id_for_table_join = @record_id and job_status = 'New' and is_active = true";

                        var deleteMobileJobs = await _pgSqlQueryExecutor.QueryListAsync(deleteMobileJobsQuery, new NpgsqlParameter("@record_id", NpgsqlDbType.Uuid) { Value = Guid.Parse(formOperation.RecordId!) },
                                                                                                               new NpgsqlParameter("@userEmail", formOperation.UserEmail.ToString()));

                        string deleteDocumentsQuery = @" UPDATE livegen.form_document_details Set is_active = false, is_delete = true,  updated_date = NOW() ,updated_by  = @userEmail
                                                            where record_id_for_table_join = @record_id";

                        var deleteUploadedImages = await _pgSqlQueryExecutor.QueryListAsync(deleteDocumentsQuery, new NpgsqlParameter("@record_id", new Guid(formOperation.RecordId.ToString())),
                                                                                                                  new NpgsqlParameter("@userEmail", formOperation.UserEmail.ToString()));

                        string deleteMultipleCheckBoxListdataQuery = @" UPDATE livegen.check_box_list_data Set is_active = false, is_delete = true,  updated_date = NOW() ,updated_by  = @userEmail
                                                                        where record_id_for_table_join = @record_id";

                        var deleteMultipleCheckbox = await _pgSqlQueryExecutor.QueryListAsync(deleteMultipleCheckBoxListdataQuery, new NpgsqlParameter("@record_id", new Guid(formOperation.RecordId.ToString())),
                                                                                                                                   new NpgsqlParameter("@userEmail", formOperation.UserEmail.ToString()));

                    }
                    catch (Exception ex)
                    {
                        Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                        throw;
                    }

                    //----------RESPONSE----------
                    var response = new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "totalRowCount", rowsAffected },
                            {
                                "apiData",
                                new Dictionary<string, object>
                                {
                                    { "Result", "Success" },
                                    { "ResultMessage", "Record deleted successfully" },
                                    { "ResultGuid", formOperation.RecordId }
                                }
                            }
                        }
                    };

                    return response;

                }

                else
                {
                    return new List<Dictionary<string, object>>();
                }


            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in ExecuteOperation: {ex}");
                throw;
            }


            // Default: unsupported action
            //return apiResult;

            //try
            //{
            //    if ((formOperation.Action.Equals("SELECT") || formOperation.Action.Equals("INSERT") || formOperation.Action.Equals("GETBYRECORDID") ||
            //        formOperation.Action.Equals("UPDATE") || formOperation.Action.Equals("DELETE")))
            //    {
            //        using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
            //        {
            //            await connection.OpenAsync();
            //            using (NpgsqlCommand command = new NpgsqlCommand("PerformActionOnTable3", connection))
            //            {
            //                command.CommandType = CommandType.StoredProcedure;

            //                command.Parameters.Add(new NpgsqlParameter("@TableName", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.TableName });
            //                command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.Action });
            //                command.Parameters.Add(new NpgsqlParameter("@RecordId", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.RecordId });
            //                command.Parameters.Add(new NpgsqlParameter("@JsonData", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.JsonData });
            //                command.Parameters.Add(new NpgsqlParameter("@ClientCode", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.ClientCode });
            //                command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.FormCode });
            //                string userEmail = _headerTokenValidationService.GetUserEmail();
            //                command.Parameters.Add(new NpgsqlParameter("@UserEmail", NpgsqlTypes.NpgsqlDbType.Text) { Value = userEmail });
            //                command.Parameters.Add(new NpgsqlParameter("@FromDate", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.FromDate });
            //                command.Parameters.Add(new NpgsqlParameter("@ToDate", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.ToDate });
            //                command.Parameters.Add(new NpgsqlParameter("@FromRowNumber", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.FromRowNumber });
            //                command.Parameters.Add(new NpgsqlParameter("@ToRowNumber", NpgsqlTypes.NpgsqlDbType.Text) { Value = formOperation.ToRowNumber });

            //                // Add output parameter for JSON data
            //                //command.Parameters.Add(new SqlParameter("@JsonOutput", SqlDbType.NVarChar, -1) { Direction = ParameterDirection.Output });

            //                if ((formOperation.Action == "SELECT") || (formOperation.Action == "GETBYRECORDID"))
            //                {

            //                    NpgsqlDataAdapter da = new NpgsqlDataAdapter();
            //                    da.SelectCommand = command;

            //                    DataSet ds = new DataSet();
            //                    da.Fill(ds);

            //                    int totalRowCount = 0;
            //                    if (formOperation.Action == "SELECT")
            //                    {
            //                        if (ds.Tables[0].Rows.Count > 0)
            //                        {
            //                            var storeTotalRowCount = ds.Tables[0].Rows[0]["TotalRowCount"];
            //                            // If you want to convert to int:
            //                            totalRowCount = Convert.ToInt32(storeTotalRowCount);

            //                            // Now remove the column from the DataTable
            //                            //ds.Tables[0].Columns.Remove("TotalRowCount");
            //                        }
            //                    }

            //                    if (ds != null && ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
            //                    {

            //                        List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            //                        if (ds.Tables[0].Rows.Count > 0)
            //                        {
            //                            foreach (DataRow row in ds.Tables[0].Rows)
            //                            {
            //                                Dictionary<string, object> rowDict = new Dictionary<string, object>();

            //                                foreach (DataColumn column in ds.Tables[0].Columns)
            //                                {
            //                                    if (column.ToString() != "TotalRowCount" && column.ToString() != "RowNum")
            //                                    {
            //                                        object value = row[column] == DBNull.Value ? "" : row[column];
            //                                        if (value != null)
            //                                        {
            //                                            // Console.WriteLine(value.GetType().ToString() + " -: " + value);
            //                                            if (value.GetType() == typeof(long)) // BIGINT
            //                                            {
            //                                                long bigIntValue = (long)value;
            //                                                rowDict[column.ColumnName] = bigIntValue;
            //                                                //Console.WriteLine($"BIGINT: {bigIntValue}");
            //                                            }
            //                                            else if (value.GetType() == typeof(int)) // INT
            //                                            {
            //                                                int intValue = (int)value;
            //                                                rowDict[column.ColumnName] = intValue;
            //                                                //Console.WriteLine($"INT: {intValue}");
            //                                            }
            //                                            else if (value.GetType() == typeof(bool))// BIT
            //                                            {
            //                                                bool boolValue = (bool)(value);
            //                                                rowDict[column.ColumnName] = boolValue;
            //                                                //Console.WriteLine($"BIT: {(boolValue ? "Yes" : "No")}");
            //                                            }
            //                                            else if (value.GetType() == typeof(decimal)) // DECIMAL, MONEY, SMALLMONEY
            //                                            {
            //                                                decimal decimalValue = (decimal)value;
            //                                                rowDict[column.ColumnName] = decimalValue;
            //                                                //Console.WriteLine($"DECIMAL: {decimalValue}");
            //                                            }
            //                                            else if (value.GetType() == typeof(DateTime)) // Check if value is of type DateTime is DateTime dateTimeValue
            //                                            {
            //                                                // Get the DateOnly and TimeOnly parts
            //                                                DateTime dateTimeValue = DateTime.Parse(value.ToString());
            //                                                DateOnly dateOnlyValue = DateOnly.FromDateTime(dateTimeValue);
            //                                                TimeOnly timeOnlyValue = TimeOnly.FromDateTime(dateTimeValue);

            //                                                if (timeOnlyValue == TimeOnly.MinValue) // DATE only
            //                                                {
            //                                                    rowDict[column.ColumnName] = dateOnlyValue;
            //                                                    // Console.WriteLine($"DATE Only: {dateOnlyValue}");
            //                                                }
            //                                                else if (dateOnlyValue == DateOnly.MinValue && timeOnlyValue != TimeOnly.MinValue) // TIME only
            //                                                {
            //                                                    string formattedTime = timeOnlyValue.ToString("HH:mm");
            //                                                    rowDict[column.ColumnName] = formattedTime;
            //                                                    // Console.WriteLine($"TIME Only: {formattedTime}");
            //                                                }
            //                                                else // DATETIME
            //                                                {
            //                                                    rowDict[column.ColumnName] = dateTimeValue;
            //                                                    // Console.WriteLine($"DATETIME: {dateTimeValue}");
            //                                                }
            //                                            }
            //                                            //else if (value.GetType() == typeof(TimeOnly)) // TIME,
            //                                            //{
            //                                            //    TimeOnly timeValue = (TimeOnly)value;
            //                                            //    string formattedTime = timeValue.ToString("HH-mm");
            //                                            //    rowDict[column.ColumnName] = formattedTime;
            //                                            //    //Console.WriteLine($"DATETIME2: {dateTimeValue}");
            //                                            //}
            //                                            else if (value.GetType() == typeof(char)) // CHAR
            //                                            {
            //                                                char charValue = (char)value;
            //                                                rowDict[column.ColumnName] = charValue;
            //                                                //Console.WriteLine($"CHAR: {charValue}");
            //                                            }
            //                                            else if (value.GetType() == typeof(string))  // VARCHAR(MAX), TEXT
            //                                            {
            //                                                string stringValue = (string)value;
            //                                                rowDict[column.ColumnName] = stringValue == "{}" ? "" : stringValue;
            //                                                //Console.WriteLine($"VARCHAR(MAX): {stringValue}");
            //                                            }
            //                                            else if (value.GetType() == typeof(byte[])) // IMAGE
            //                                            {
            //                                                byte[] binaryValue = Encoding.UTF8.GetBytes(value.ToString());// (byte[])value;
            //                                                rowDict[column.ColumnName] = binaryValue;
            //                                                //Console.WriteLine($"IMAGE: {BitConverter.ToString(binaryValue)}");
            //                                            }
            //                                            else if (value.GetType() == typeof(Guid))  // UNIQUEIDENTIFIER
            //                                            {
            //                                                Guid guidValue = (Guid)value;
            //                                                rowDict[column.ColumnName] = guidValue;
            //                                                //Console.WriteLine($"UNIQUEIDENTIFIER: {guidValue}");
            //                                            }
            //                                            else if (value.GetType() == typeof(object))
            //                                            {
            //                                                rowDict[column.ColumnName] = "";
            //                                            }
            //                                            else
            //                                            {

            //                                                rowDict[column.ColumnName] = value == "{}" ? "" : value;
            //                                                //Console.WriteLine($"Unknown type: {value.GetType()} with value: {value}");
            //                                            }

            //                                            string identifyThefileControl = this.pdfGenerationService.GetControlType(formOperation.FormCode, column?.ToString()).GetAwaiter().GetResult();

            //                                            if (identifyThefileControl == "mat-checkbox-list" && value != null && Guid.TryParse(value.ToString(), out Guid guidValue3))
            //                                            {
            //                                                //string getDataColumnName = this.pdfGenerationService.GetJoinedColumnName(formOperation.FormCode, column.ToString()).GetAwaiter().GetResult();

            //                                                string getDropdownDataValues = this.pdfGenerationService.GetSelectedCheckBoxListData(formOperation.FormCode, value.ToString(), column.ToString()).GetAwaiter().GetResult();

            //                                                rowDict[column.ColumnName] = getDropdownDataValues;
            //                                            }
            //                                        }
            //                                        else
            //                                        {
            //                                            Console.WriteLine("Value is null");
            //                                        }
            //                                    }
            //                                }


            //                                dataList.Add(rowDict);
            //                            }
            //                        }


            //                        await connection.CloseAsync();

            //                        var apiResult = DbOutputConversion.ConvertToWebApiResult(DbOperationIsPerformed.AndRetrievedWithTable, dataList, totalRowCount,"");

            //                        return apiResult;

            //                    }
            //                    else
            //                    {
            //                        var apiResult = DbOutputConversion.ConvertToWebApiResult(DbOperationIsPerformed.AndRetrievedWithTable, new List<Dictionary<string,object>> { }, totalRowCount, "");
            //                        return apiResult;
            //                    }
            //                }
            //                else
            //                {
            //                    List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            //                    using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
            //                    {
            //                        DataSet ds = new DataSet();
            //                        da.Fill(ds);

            //                        if (ds.Tables.Count > 0)
            //                        {
            //                            dataList = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
            //                        }
            //                    }

            //                    await connection.CloseAsync();

            //                    if (formOperation.Action.Equals("INSERT"))
            //                    {
            //                        var apiResult = DbOutputConversion.ConvertToWebApiResult(DbOperationIsPerformed.AndRetrievedWithInsertedOutput, dataList, 0, ""); 

            //                        return apiResult;
            //                    }

            //                    else
            //                    if (formOperation.Action.Equals("UPDATE") || formOperation.Action.Equals("DELETE"))
            //                    {
            //                        var apiResult = DbOutputConversion.ConvertToWebApiResult(DbOperationIsPerformed.AndRetrievedWithUpdateOutput, dataList, 0, ""); 

            //                        return apiResult;
            //                    }
            //                    else
            //                    {
            //                         var apiResult = DbOutputConversion.ConvertToWebApiResult(DbOperationIsPerformed.AndRetrievedWithTable, dataList, 0, ""); 

            //                         return apiResult;
            //                    }
            //                }
            //            }
            //        }
            //    }
            //    else
            //    {

            //        var apiResult = DbOutputConversion.ConvertToWebApiResult(DbOperationIsPerformed.UnknownError, new List<Dictionary<string, object>> { }, null,"Wrong Command");

            //        return apiResult;
            //    }
            //}
            //catch (ArgumentException ex)
            //{
            //    var apiResult = DbOutputConversion.ConvertToWebApiResult(DbOperationIsPerformed.UnknownError, new List<Dictionary<string, object>> { }, null, ex.Message);

            //    return apiResult;
            //}
            //catch (Exception ex)
            //{
            //    var apiResult = DbOutputConversion.ConvertToWebApiResult(DbOperationIsPerformed.UnknownError, new List<Dictionary<string, object>> { }, null, $"Internal server error: {ex.Message}");

            //    return apiResult;
            //}


        }

        private async Task ApplyMultiSelectDisplayValuesAsync(
            List<Dictionary<string, object>> rows, string formCode, string userSchema)
        {
            if (rows == null || rows.Count == 0 || string.IsNullOrWhiteSpace(formCode))
                return;

            var recordIds = rows
                .Select(r => r.TryGetValue("RecordId", out var val) ? val?.ToString() : null)
                .Where(v => Guid.TryParse(v, out _))
                .Select(v => Guid.Parse(v!))
                .Distinct()
                .ToArray();

            if (recordIds.Length == 0)
                return;

            // Find all multiselect columns for this form
            const string multiSelectColumnSql = @"
                SELECT form_field_unique_name AS ""FormFieldUniqueName""
                FROM livegen.form_grid_table_info
                WHERE form_code = @formCode
                  AND lower(control_type) IN ('multiselect', 'mat-checkbox-list')
                  AND is_delete = false;";

            var multiSelectColumns = await _pgSqlQueryExecutor.QueryListAsync(
                multiSelectColumnSql,
                new NpgsqlParameter("@formCode", formCode));

            if (multiSelectColumns == null || multiSelectColumns.Count == 0)
                return;

            foreach (var col in multiSelectColumns)
            {
                var fieldName = col.TryGetValue("FormFieldUniqueName", out var nameObj)
                    ? nameObj?.ToString()
                    : null;

                if (string.IsNullOrWhiteSpace(fieldName))
                    continue;

                // Use reusable resolver  batch fetch for all recordIds at once
                var valueMap = await _optionResolver.ResolveMultiSelectBatchAsync(
                    formCode, fieldName, recordIds);

                if (valueMap == null || valueMap.Count == 0)
                    continue;

                foreach (var row in rows)
                {
                    if (!row.TryGetValue("RecordId", out var recordIdObj))
                        continue;

                    var key = recordIdObj?.ToString();
                    if (string.IsNullOrWhiteSpace(key))
                        continue;

                    if (valueMap.TryGetValue(key, out var displayValue) &&
                        !string.IsNullOrEmpty(displayValue))
                    {
                        row[fieldName] = displayValue;
                    }
                }
            }
        }

        private async Task ApplySelectDisplayValuesAsync(
            List<Dictionary<string, object>> rows, string formCode)
        {
            if (rows == null || rows.Count == 0 || string.IsNullOrWhiteSpace(formCode))
                return;

            // Find all select columns for this form
            const string selectColumnSql = @"
                SELECT form_field_unique_name AS ""FormFieldUniqueName""
                FROM livegen.form_grid_table_info
                WHERE form_code = @formCode
                  AND lower(control_type) IN ('select', 'mat-select', 'radio', 'mat-radio-button')
                  AND is_delete = false;";

            var selectColumns = await _pgSqlQueryExecutor.QueryListAsync(
                selectColumnSql,
                new NpgsqlParameter("@formCode", formCode));

            if (selectColumns == null || selectColumns.Count == 0)
                return;

            foreach (var col in selectColumns)
            {
                var fieldName = col.TryGetValue("FormFieldUniqueName", out var nameObj)
                    ? nameObj?.ToString()
                    : null;

                if (string.IsNullOrWhiteSpace(fieldName))
                    continue;

                foreach (var row in rows)
                {
                    if (!row.TryGetValue(fieldName, out var rawObj))
                        continue;

                    var rawValue = rawObj?.ToString();
                    if (string.IsNullOrWhiteSpace(rawValue))
                        continue;

                    var displayText = await _optionResolver.ResolveSelectDisplayTextAsync(
                        formCode, fieldName, rawValue);

                    if (!string.IsNullOrEmpty(displayText) &&
                        !string.Equals(displayText, rawValue, StringComparison.Ordinal))
                    {
                        row[fieldName] = displayText;
                    }
                }
            }
        }

        private async Task ApplyBooleanDisplayValuesAsync(
            List<Dictionary<string, object>> rows, string formCode)
        {
            if (rows == null || rows.Count == 0 || string.IsNullOrWhiteSpace(formCode))
                return;

            const string boolColumnSql = @"
                SELECT form_field_unique_name AS ""FormFieldUniqueName""
                FROM livegen.form_grid_table_info
                WHERE form_code = @formCode
                  AND lower(control_type) IN ('checkbox', 'mat-checkbox', 'toggle')
                  AND is_delete = false;";

            var boolColumns = await _pgSqlQueryExecutor.QueryListAsync(
                boolColumnSql,
                new NpgsqlParameter("@formCode", formCode));

            if (boolColumns == null || boolColumns.Count == 0)
                return;

            foreach (var col in boolColumns)
            {
                var fieldName = col.TryGetValue("FormFieldUniqueName", out var nameObj)
                    ? nameObj?.ToString()
                    : null;

                if (string.IsNullOrWhiteSpace(fieldName))
                    continue;

                foreach (var row in rows)
                {
                    if (!row.TryGetValue(fieldName, out var rawObj))
                        continue;

                    var rawValue = rawObj?.ToString();
                    row[fieldName] = bool.TryParse(rawValue, out bool isChecked)
                        ? (isChecked ? "Yes" : "No")
                        : "No";
                }
            }
        }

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

        public async Task<object> UpdateFieldData(FormOperation formOperation)
        {
            try
            {
                string sql = @"UPDATE livegen.form_document_details  SET record_id_for_table_join = @recordId  WHERE form_code = @formCode AND record_id_for_table_join = @newTempRecordId AND is_delete = false;";

                var list = await _pgSqlQueryExecutor.ExecuteAsync(sql, new NpgsqlParameter("@formCode", formOperation.FormCode),
                                                                         new NpgsqlParameter("@recordId", formOperation.RecordId.ToLower()),
                                                                         new NpgsqlParameter("@newTempRecordId", formOperation.NewRecordTempRecordId.ToLower()));

                var apiResult = new { apiData = list };

                return list;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

        }

        public async Task<List<Dictionary<string, object>>> LoadDropDownValues(LoadDropdown loadDropdown)
        {
            List<Dictionary<string, object>> apiData = new();

            var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", loadDropdown.UserEmail);

            if (userDetails == null || userDetails.Count == 0)
                return new List<Dictionary<string, object>>();

            string userSchema = userDetails[0]["UserSchemaName"]?.ToString();

            if (string.IsNullOrWhiteSpace(userSchema) ||
                string.IsNullOrWhiteSpace(loadDropdown.TableName) ||
                string.IsNullOrWhiteSpace(loadDropdown.FieldName))
            {
                throw new ArgumentException("Schema, table name, or field name is invalid.");
            }

            try
            {
                //  Identifiers must be injected, NOT parameterized
                string sql = $@" 
                                SELECT id As data_value, {loadDropdown.FieldName} As data_text FROM 
                                {userSchema}.{loadDropdown.TableName}
                                WHERE is_deleted = false  ";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql);

                if (list.Count > 0)
                {
                    apiData = list;
                    return apiData;

                }
                else
                {
                    return new List<Dictionary<string, object>>();
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }
        }


        public async Task<List<Dictionary<string, object>>> LoadDropDownValuesForMobile(LoadDropdown loadDropdown)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            //try
            //{
            //    using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
            //    {
            //        await connection.OpenAsync();

            //        using (NpgsqlCommand command = new NpgsqlCommand("LoadDropDownValuesForMobile", connection))
            //        {
            //            command.CommandType = CommandType.StoredProcedure;
            //            command.Parameters.Add(new NpgsqlParameter("@TableName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = loadDropdown.TableName });
            //            command.Parameters.Add(new NpgsqlParameter("@FieldName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = loadDropdown.FieldName });

            //            using (NpgsqlDataReader reader = await command.ExecuteReaderAsync())
            //            {
            //                while (await reader.ReadAsync())
            //                {
            //                    Dictionary<string, object> dataType = new Dictionary<string, object>
            //                    {
            //                        { "DataValue", reader.GetInt32(0) },
            //                        { "DataText", reader.GetString(1) },
            //                        { "RecordId", reader.GetGuid(2).ToString() },
            //                    };
            //                    dataList.Add(dataType);
            //                }
            //            }
            //        }
            //    }

            //    if (dataList.Count > 0)
            //    {
            //        var apiResult = new { apiData = dataList };
            //        return apiResult;
            //    }
            //    else
            //    {
            //        return "No data found.";
            //    }
            //}
            //catch (ArgumentException ex)
            //{
            //    return ex.Message;
            //}
            //catch (Exception ex)
            //{
            //    return $"Internal server error: {ex.Message}";
            //}
            return dataList;
        }

        public async Task<List<Dictionary<string, object>>> GetTableColumnsNameForMobileOnEditList(string tableName)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            //try
            //{
            //    using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
            //    {
            //        await connection.OpenAsync();

            //        using (NpgsqlCommand command = new NpgsqlCommand("GetTableColumnsNameForMobileOnEditList", connection))
            //        {
            //            command.CommandType = CommandType.StoredProcedure;
            //            command.Parameters.Add(new NpgsqlParameter("@TableName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = tableName });

            //            using (NpgsqlDataReader reader = await command.ExecuteReaderAsync())
            //            {
            //                while (await reader.ReadAsync())
            //                {
            //                    Dictionary<string, object> dataType = new Dictionary<string, object>
            //                    {
            //                        { "DataText", reader.GetString(0) }
            //                    };
            //                    dataList.Add(dataType);
            //                }
            //            }
            //        }
            //    }

            //    if (dataList.Count > 0)
            //    {
            //        var apiResult = new { apiData = dataList };
            //        return apiResult;
            //    }
            //    else
            //    {
            //        return "No data found.";
            //    }
            //}
            //catch (ArgumentException ex)
            //{
            //    return ex.Message;
            //}
            //catch (Exception ex)
            //{
            //    return $"Internal server error: {ex.Message}";
            //}
            return dataList;
        }


        public async Task<List<Dictionary<string, object>>> ListOFAllFormsForMobile()
        {
            List<Dictionary<string, object>> dataTypes = new List<Dictionary<string, object>>();
            //try
            //{

            //    using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
            //    {
            //        await connection.OpenAsync();

            //        using (NpgsqlCommand command = new NpgsqlCommand("ListOFAllFormsForMobile", connection))
            //        {
            //            command.CommandType = CommandType.StoredProcedure;

            //            using (NpgsqlDataReader reader = await command.ExecuteReaderAsync())
            //            {
            //                while (await reader.ReadAsync())
            //                {
            //                    Dictionary<string, object> dataType = new Dictionary<string, object>
            //                    {
            //                        { "Icon", reader.IsDBNull(0) ? null : reader.GetString(0) },
            //                        { "TableName", reader.IsDBNull(1) ? null : reader.GetString(1) },
            //                        { "FormName", reader.IsDBNull(2) ? null : reader.GetString(2) },
            //                        { "ClientFormName", reader.IsDBNull(3) ? null : reader.GetString(3) },
            //                        { "FormActive", reader.IsDBNull(4) ? null : reader.GetBoolean(4) },
            //                        { "RoleName", reader.IsDBNull(5) ? null : reader.GetString(5) },

            //                    };

            //                    dataTypes.Add(dataType);
            //                }
            //            }
            //        }

            //        await connection.CloseAsync();
            //    }

            //    return dataTypes;
            //}
            //catch (ArgumentException ex)
            //{
            //    return ex.Message;
            //}
            //catch (Exception ex)
            //{
            //    return $"Internal server error: {ex.Message}";
            //}

            return dataTypes;
        }


        public async Task<List<Dictionary<string, object>>> GetReportData(FormOperation formOperation)
        {
            List<Dictionary<string, object>> dataList = new();

            var keyValueMapWithGridLabelAndControlType = new List<Dictionary<string, object>>();

            try
            {
                string formCode = formOperation.FormCode;
                string tableName = formOperation.TableName;
                //formOperation.Action = "GETBYRECORDID";

                var getDataforReport = await ExecuteOperation(formOperation);

                if (getDataforReport.Count > 0 &&
                    getDataforReport[0].ContainsKey("apiData") &&
                    getDataforReport[0]["apiData"] is List<Dictionary<string, object>> apiData)
                {
                    dataList = apiData;
                }

                foreach (var item in dataList)
                {
                    foreach (var kv in item)
                    {
                        string column = kv.Key;
                        object value = kv.Value;

                        if (column.Equals("record_id", StringComparison.OrdinalIgnoreCase))
                            continue;

                        var gridLabel = await _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                            "FormGridTableInfo",
                            "GridLabel",
                            "FormFieldUniqueName",
                            column
                        );

                        var controlType = await _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                            "FormFieldsInformation",
                            "ControlType",
                            "FormFieldUniqueName",
                            column
                        );

                        //  Add to result list
                        keyValueMapWithGridLabelAndControlType.Add(

                            new Dictionary<string, object>
                            {
                                ["fieldName"] = column,
                                ["value"] = value,
                                ["gridLabel"] = gridLabel,
                                ["controlType"] = controlType
                            }
                        );
                    }
                }

            }
            catch (Exception ex)
            {

            }

            return keyValueMapWithGridLabelAndControlType;
        }


        public async Task<object> ExecuteOperationByLink(FormOperation formOperation)
        {
            // 4 Prepare lists for output
            var originalData = new List<Dictionary<string, object>>();
            string formJson = null;

            // Fetch form control details from form_css.form_json
            const string getFormJsonSql = @"
                SELECT form_json
                FROM livegen.form_css
                WHERE LOWER(form_code) = LOWER(@formCode)
                  AND COALESCE(is_delete, false) = false
                LIMIT 1;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            await using var cmd = new NpgsqlCommand(getFormJsonSql, connection);
            cmd.Parameters.Add(new NpgsqlParameter("@formCode", NpgsqlDbType.Text) { Value = formOperation.FormCode });

            var formJsonResult = await cmd.ExecuteScalarAsync();
            formJson = formJsonResult?.ToString();

            originalData = await ExecuteOperation(formOperation);

            return new
            {
                OriginalData = originalData,
                Controls = formJson
            };
        }

        public async Task<List<Dictionary<string, object>>> GetByRecordForQr(FormOperation formOperation)
        {
            if (formOperation == null)
                throw new ArgumentNullException(nameof(formOperation));

            if (string.IsNullOrWhiteSpace(formOperation.FormCode))
                throw new ArgumentException("FormCode is required.");

            if (string.IsNullOrWhiteSpace(formOperation.RecordId))
                throw new ArgumentException("RecordId is required.");

            if (!Guid.TryParse(formOperation.RecordId, out var recordGuid))
                throw new ArgumentException("RecordId must be a valid GUID.");

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            const string resolveSql = @"
                SELECT fc.form_name, ur.user_schema_name
                FROM livegen.form_css fc
                LEFT JOIN livegen.user_registration ur
                       ON LOWER(ur.email) = LOWER(fc.created_by)
                WHERE LOWER(fc.form_code) = LOWER(@formCode)
                  AND COALESCE(fc.is_delete, false) = false
                LIMIT 1;";

            string? tableName = null;
            string? userSchema = null;

            await using (var resolveCmd = new NpgsqlCommand(resolveSql, connection))
            {
                resolveCmd.Parameters.Add(new NpgsqlParameter("@formCode", NpgsqlDbType.Text) { Value = formOperation.FormCode });
                await using var resolveReader = await resolveCmd.ExecuteReaderAsync();
                if (await resolveReader.ReadAsync())
                {
                    tableName = resolveReader["form_name"]?.ToString();
                    userSchema = resolveReader["user_schema_name"]?.ToString();
                }
            }

            if (string.IsNullOrWhiteSpace(tableName))
                return new List<Dictionary<string, object>>();

            if (string.IsNullOrWhiteSpace(userSchema))
                userSchema = "livegen";

            if (!Regex.IsMatch(userSchema, @"^[A-Za-z_][A-Za-z0-9_]*$") ||
                !Regex.IsMatch(tableName, @"^[A-Za-z_][A-Za-z0-9_]*$"))
            {
                throw new ArgumentException("Invalid schema or table name resolved for form.");
            }

            var sql = $@"
                SELECT record_id, *
                FROM {userSchema}.{tableName}
                WHERE form_code = @formCode
                  AND record_id = @recordId
                LIMIT 1;";

            var result = new List<Dictionary<string, object>>();

            await using (var cmd = new NpgsqlCommand(sql, connection))
            {
                cmd.Parameters.Add(new NpgsqlParameter("@formCode", NpgsqlDbType.Text) { Value = formOperation.FormCode });
                cmd.Parameters.Add(new NpgsqlParameter("@recordId", NpgsqlDbType.Uuid) { Value = recordGuid });

                await using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    var row = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);
                    for (int i = 0; i < reader.FieldCount; i++)
                    {
                        row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                    }
                    result.Add(row);
                }
            }

            return new List<Dictionary<string, object>>
            {
                new Dictionary<string, object>
                {
                    { "totalRowCount", result.Count },
                    { "apiData", result }
                }
            };
        }

        public async Task<List<Dictionary<string, object>>> GetFormControlDetailsForMobile(string formCode)
        {

            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            string jsonDataOutput = null;

            using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
            {
                await connection.OpenAsync();

                using (NpgsqlCommand command = new NpgsqlCommand("PerformActionOnTable3", connection))
                {
                    command.CommandType = CommandType.StoredProcedure;
                    command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GETFORMCONTROLDETAILS" });
                    command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });
                    //command.Parameters.Add(new NpgsqlParameter("@FieldName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = fieldName });
                    //command.Parameters.Add(new NpgsqlParameter("@CheckBoxListColumnName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = fileUploadColumnName });
                    //command.Parameters.Add(new NpgsqlParameter("@JsonData", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formOperation.JsonData });

                    // Add output parameter for JSON data
                    //command.Parameters.Add(new NpgsqlParameter("@JsonOutput", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                    // await command.ExecuteNonQueryAsync();

                    // jsonDataOutput = command.Parameters["@JsonOutput"].Value.ToString() ?? string.Empty;

                    using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                    {
                        DataSet ds = new DataSet();
                        da.Fill(ds);
                        dataList = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                    }
                }

                await connection.CloseAsync();

                // var apiResult = new { apiData = dataList };

                return dataList;
            }

        }

        public async Task<List<Dictionary<string, object>>> DeleteMultipleRecords(FormOperation formOperation)
        {
            if (formOperation == null) throw new ArgumentNullException(nameof(formOperation));

            formOperation.UserEmail = _headerTokenValidationService.GetUserEmail();

            // Resolve user schema
            var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", formOperation.UserEmail);
            if (userDetails == null || userDetails.Count == 0)
                return new List<Dictionary<string, object>>();

            string userSchema = userDetails[0]["UserSchemaName"]?.ToString();
            if (string.IsNullOrWhiteSpace(userSchema))
                return new List<Dictionary<string, object>>();

            var originalTableName = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormCss", "FormName", "FormCode", formOperation.FormCode);
            if (string.IsNullOrWhiteSpace(originalTableName))
                return new List<Dictionary<string, object>>();

            // Parse the comma-separated record IDs into a UUID array
            var recordIds = (formOperation.RecordId ?? "")
                .Split(',', StringSplitOptions.RemoveEmptyEntries)
                .Select(id => Guid.Parse(id.Trim()))
                .ToArray();

            if (recordIds.Length == 0)
                return new List<Dictionary<string, object>>();

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var transaction = await connection.BeginTransactionAsync();

            try
            {
                // 1. Bulk soft-delete main form table records in one statement
                var mainSql = $@"
                    UPDATE {userSchema}.{originalTableName}
                    SET is_active = FALSE,
                        is_delete = TRUE,
                        updated_date = NOW()
                    WHERE form_code = @formCode
                      AND is_active = TRUE
                      AND record_id = ANY(@recordIds)
                    RETURNING record_id;";

                var deletedRecordIds = new List<Guid>();
                await using (var mainCmd = new NpgsqlCommand(mainSql, connection, transaction))
                {
                    mainCmd.Parameters.Add(new NpgsqlParameter("@formCode", NpgsqlDbType.Text) { Value = formOperation.FormCode });
                    mainCmd.Parameters.Add(new NpgsqlParameter("@recordIds", NpgsqlDbType.Array | NpgsqlDbType.Uuid) { Value = recordIds });
                    await using var reader = await mainCmd.ExecuteReaderAsync();
                    while (await reader.ReadAsync())
                        deletedRecordIds.Add(reader.GetGuid(0));
                }
                int rowsAffected = deletedRecordIds.Count;

                if (rowsAffected == 0)
                {
                    await transaction.CommitAsync();
                    return new List<Dictionary<string, object>>
                    {
                        new()
                        {
                            { "totalRowCount", 0 },
                            {
                                "apiData", new Dictionary<string, object>
                                {
                                    { "Result", "Error" },
                                    { "ResultMessage", "No selected records were found or they have already been deleted." },
                                    { "ResultGuid", "" }
                                }
                            },
                            { "deletedRecordIds", deletedRecordIds }
                        }
                    };
                }

                var successfullyDeletedIds = deletedRecordIds.ToArray();

                // 2. Bulk soft-delete related mobile jobs
                var mobileJobsSql = @"
                    UPDATE livegen.mobile_jobs
                    SET is_active = false, is_delete = true, updated_date = NOW(), updated_by = @userEmail
                    WHERE record_id_for_table_join = ANY(@recordIds)
                      AND job_status = 'New' AND is_active = true";

                await using var mobileCmd = new NpgsqlCommand(mobileJobsSql, connection, transaction);
                mobileCmd.Parameters.Add(new NpgsqlParameter("@userEmail", NpgsqlDbType.Text) { Value = formOperation.UserEmail });
                mobileCmd.Parameters.Add(new NpgsqlParameter("@recordIds", NpgsqlDbType.Array | NpgsqlDbType.Uuid) { Value = successfullyDeletedIds });
                await mobileCmd.ExecuteNonQueryAsync();

                // 3. Bulk soft-delete related uploaded documents
                var docsSql = @"
                    UPDATE livegen.form_document_details
                    SET is_active = false, is_delete = true, updated_date = NOW(), updated_by = @userEmail
                    WHERE record_id_for_table_join = ANY(@recordIds)";

                await using var docsCmd = new NpgsqlCommand(docsSql, connection, transaction);
                docsCmd.Parameters.Add(new NpgsqlParameter("@userEmail", NpgsqlDbType.Text) { Value = formOperation.UserEmail });
                docsCmd.Parameters.Add(new NpgsqlParameter("@recordIds", NpgsqlDbType.Array | NpgsqlDbType.Uuid) { Value = successfullyDeletedIds });
                await docsCmd.ExecuteNonQueryAsync();

                // 4. Bulk soft-delete related checkbox-list data
                var checkboxSql = @"
                    UPDATE livegen.check_box_list_data
                    SET is_active = false, is_delete = true, updated_date = NOW(), updated_by = @userEmail
                    WHERE record_id_for_table_join = ANY(@recordIds)";

                await using var checkboxCmd = new NpgsqlCommand(checkboxSql, connection, transaction);
                checkboxCmd.Parameters.Add(new NpgsqlParameter("@userEmail", NpgsqlDbType.Text) { Value = formOperation.UserEmail });
                checkboxCmd.Parameters.Add(new NpgsqlParameter("@recordIds", NpgsqlDbType.Array | NpgsqlDbType.Uuid) { Value = successfullyDeletedIds });
                await checkboxCmd.ExecuteNonQueryAsync();

                await transaction.CommitAsync();

                var resultStatus = rowsAffected > 0 ? "Success" : "Error";
                var resultMessage = rowsAffected > 0
                    ? $"{rowsAffected} record(s) deleted successfully"
                    : "No selected records were found or they have already been deleted.";
                return new List<Dictionary<string, object>>
                {
                    new Dictionary<string, object>
                    {
                        { "totalRowCount", rowsAffected },
                        {
                            "apiData", new Dictionary<string, object>
                            {
                                { "Result", resultStatus },
                                { "ResultMessage", resultMessage },
                                { "ResultGuid", "" }
                            }
                        },
                        { "deletedRecordIds", deletedRecordIds }
                    }
                };
            }
            catch (Exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

    }

}


//  DataColumn demo
//{
//  "tableName": "Employees",
//  "action": "Update",
//  "recordId": "1002",
//  "formOperation": "Update",  // Added formOperation field
//  "jsonData": "{\"name\": \"Dnyanada\", \"age\": 5, \"department\": \"CEO\"}"  // jsonData as a string
//}


// Do not delete this is a sample to access json elements from the result of ExecuteOperation method

//foreach (var record in recordIdList)
//{
//    formOperation.RecordId = record;

//    List<Dictionary<string, object>> result = await ExecuteOperation(formOperation);

//    if (result != null && result.Count > 0)
//    {
//        if (result[0].ContainsKey("apiData"))
//        {
//            var apiData = result[0]["apiData"] as List<Dictionary<string, object>>;

//            if (apiData != null && apiData.Count > 0)
//            {
//                var resultValue = apiData[0]["Result"]?.ToString();

//                if (!string.IsNullOrEmpty(resultValue) &&
//                    resultValue.ToLower() == "success")
//                {
//                    // success logic here
//                }
//            }
//        }
//    }
//}

//----------RESPONSE----------
//var response = new List<Dictionary<string, object>>
//                    {
//                        new Dictionary<string, object>
//                        {
//                            { "totalRowCount", result.Count },
//                            {
//                                "apiData",
//                                new Dictionary<string, object>
//                                {
//                                    { "Result", "Success" },
//                                    { "ResultMessage", "Record deleted successfully" },
//                                    { "ResultGuid", formOperation.RecordId }
//                                }
//                            }
//                        }
//                    };


