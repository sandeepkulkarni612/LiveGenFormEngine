using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.EntityFrameworkCore.Metadata.Internal;
using Npgsql;
using NpgsqlTypes;
using System.Data;
using System.Diagnostics;
using System.Text.Json;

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
        string errorMessage = "";
        bool prod = false;

        public FormOperationsRepository(SqlConnectionService sqlConnectionService, PdfGenerationService pdfGenerationService,
                            IHeaderTokenValidationService headerTokenValidationService, DataConversionHelper dataConversionHelper,
                            PgSqlQueryExecutor pgSqlQueryExecutor, PostgreSqlDataTypeHelper pgTypeHelper)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            this.pdfGenerationService = pdfGenerationService;
            this._headerTokenValidationService = headerTokenValidationService;
            _dataConversionHelper = dataConversionHelper;
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _pgTypeHelper = pgTypeHelper;
        }

        public async Task<List<Dictionary<string, object>>> ExecuteOperation(FormOperation formOperation)
        {
            if (formOperation == null)
                throw new ArgumentNullException(nameof(formOperation));

            formOperation.UserEmail = _headerTokenValidationService.GetUserEmail();

            try
            {

                // ---------- GET USER ALL Details ----------
                var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", formOperation.UserEmail);

                if (userDetails == null || userDetails.Count == 0)
                    return new List<Dictionary<string, object>>();

                string userSchema = userDetails[0]["UserSchemaName"]?.ToString();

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
                    var checkLock = await _pgSqlQueryExecutor.GetSingleRowValueAsync("FormFieldsInformation", "FormCode", formOperation.FormCode);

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

                        object value = jsonItem.GetProperty("value").ValueKind == JsonValueKind.Null
                            ? DBNull.Value
                            : jsonItem.GetProperty("value").ToString();

                        parameters2.Add(new NpgsqlParameter("@" + lockedColumn, value));
                    }

                    string existsSql = "";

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
                    else if (string.Equals(formOperation.Action, "UPDATE", StringComparison.OrdinalIgnoreCase))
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
                        var response2 = new List<Dictionary<string, object>>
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

                        return response2;
                    }
                }


                if (string.Equals(formOperation.Action, "SELECT", StringComparison.OrdinalIgnoreCase))
                {
                    // ---------- GET ALL VISIBLE COLUMN ----------
                    var gridVisibleColumns = await _pgSqlQueryExecutor.GetGridVisibleColumnList(formOperation.UserEmail, formOperation.FormCode);

                    var getJoinedTables = await _pgSqlQueryExecutor.GetJoinedTableList(formOperation.UserEmail, formOperation.FormCode, userSchema);

                    // IMPORTANT: gridVisibleColumns must be pre-sanitized
                    // Example: "first_name,last_name,email"
                    // NEVER accept raw user input here
                    string safeColumns = gridVisibleColumns;

                    // ---------- COUNT SQL ----------
                    string countSql = $@"
                                            SELECT COUNT(id)
                                            FROM {userSchema}.{originalTableName}
                                            WHERE created_by = @userEmail
                                              AND CAST(created_at As date) BETWEEN @fromDate AND @toDate
                                              AND form_code = @formCode AND is_active = true;
                                        ";

                    // ---------- DATA SQL ---------- AND created_at < @toDate + INTERVAL '1 day' , created_at As ""CreatedDate""
                    string dataSql = $@"
                                           SELECT
                                               {originalTableName}.record_id AS ""RecordId"", 
                                               {safeColumns} 
                                           FROM {userSchema}.{originalTableName} 
                                           {getJoinedTables}
                                           WHERE {originalTableName}.created_by = @userEmail
                                             AND {originalTableName}.created_at >= @fromDate                                             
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

                                // ---------- Get ControlType with cache ----------
                                if (fieldName != "RecordId")
                                {
                                    controlType = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormFieldsInformation", "ControlType", "FormFieldUniqueName", fieldName);

                                    string checkFieldIsJoinedOrNot = await _pgSqlQueryExecutor.IdentifyJoinColumnNames("FormFieldsInformation", "FormCode", "FormFieldUniqueName", fieldName, formOperation.FormCode);

                                    if (checkFieldIsJoinedOrNot == null)
                                    {

                                        string getJointTableName = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormGridableInfo", "JointTableName", "FormFieldUniqueName", fieldName);

                                        // ---------- Fetch display text ----------
                                        string sql2 = $@"
                                            SELECT {fieldName} AS ""DataText""
                                            FROM {userSchema}.{getJointTableName}
                                            WHERE id = @id
                                              AND is_deleted = false;
                                        ";

                                        var dropdownOptions = await _pgSqlQueryExecutor.QueryListAsync(sql2,
                                                                                                        new NpgsqlParameter("@id", fieldValue));






                                        List<Dictionary<string, string>> textValue = await pdfGenerationService.GetJoinedColumnNameDataTextValue(formOperation.FormCode, fieldName, fieldValue.ToString(), userSchema);

                                        if (textValue != null && textValue.Count > 0)
                                        {
                                            rowDict[fieldName] = fieldValue;

                                            string jointColumnName = textValue[0]["JointColumnName"];

                                            rowDict[jointColumnName] = textValue[0]["DataText"];

                                        }

                                        continue;
                                    }

                                }

                                // ---------- DATE ----------
                                if (controlType == "date-picker" && DateTime.TryParse(fieldValue.ToString(), out DateTime dateOnly))
                                {
                                    rowDict[fieldName] = dateOnly.ToString("dd-MM-yyyy");
                                }

                                // ---------- DATETIME ----------
                                else if (controlType == "mat-date-picker" || fieldName == "CreatedAt")
                                {
                                    if (DateTime.TryParse(fieldValue.ToString(), out DateTime dateTime))
                                    {
                                        rowDict[fieldName] = dateTime.ToString("dd-MM-yyyy hh:mm:ss tt");
                                    }
                                }

                                // ---------- TIME ----------
                                else if (controlType == "time-picker" && DateTime.TryParse(fieldValue.ToString(), out DateTime time))
                                {
                                    rowDict[fieldName] = time.ToString("hh:mm:ss tt");
                                }

                                // ---------- CHECKBOX ----------
                                else if (controlType == "mat-checkbox")
                                {
                                    rowDict[fieldName] = bool.TryParse(fieldValue.ToString(), out bool isChecked) ? (isChecked ? "Yes" : "No") : "No";
                                }

                                // ---------- Mat Radio Button ----------
                                else if (controlType == "mat-radio-button" && long.TryParse(fieldValue.ToString(), out _))
                                {

                                    //List<Dictionary<string, string>> textValue = await pdfGenerationService.GetJoinedColumnNameDataTextValue(formOperation.FormCode, fieldName, fieldValue.ToString(), userSchema);

                                    //if (textValue != null && textValue.Count > 0)
                                    //{
                                        rowDict[fieldName] = fieldValue;

                                    //    string jointColumnName = textValue[0]["JointColumnName"];

                                      //  rowDict[jointColumnName] = textValue[0]["DataText"];

                                   // }
                                }

                                // ---------- Mat Select ----------
                                else if (controlType == "mat-select" && long.TryParse(fieldValue.ToString(), out _))
                                {
                                    //List<Dictionary<string, string>> textValue = await pdfGenerationService.GetJoinedColumnNameDataTextValue(formOperation.FormCode, fieldName, fieldValue.ToString(), userSchema);

                                    //if (textValue != null && textValue.Count > 0)
                                    //{
                                        rowDict[fieldName] = fieldValue;

                                    //    string jointColumnName = textValue[0]["JointColumnName"];

                                      //  rowDict[jointColumnName] = textValue[0]["DataText"];

                                    //}
                                }
                                // ---------- Multiple CHECKBOX List ----------
                                else if (controlType == "mat-checkbox-list" && Guid.TryParse(fieldValue.ToString(), out _))
                                {
                                    //List<Dictionary<string, string>> textValue = await pdfGenerationService.GetMulitpleCheckBoxDataTextByRecordId(formOperation.FormCode, fieldName, fieldValue.ToString(), userSchema);

                                    //if (textValue != null && textValue.Count > 0)
                                    //{
                                        rowDict[fieldName] = fieldValue;

                                    //    string jointColumnName = textValue[0]["JointColumnName"];

                                     //   rowDict[jointColumnName] = textValue[0]["DataText"];

                                   // }
                                }
                                // ---------- DEFAULT ----------
                                else
                                {
                                    rowDict[fieldName] = string.IsNullOrEmpty(fieldValue.ToString()) ? null : fieldValue;
                                }
                            }

                            result.Add(rowDict);
                        }
                    }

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
                                       WHERE created_by = @userEmail
                                         
                                         AND form_code = @formCode
                                         AND record_id = @recordId;
                                   ";

                    var result = new List<Dictionary<string, object>>();

                    await using var connection = new NpgsqlConnection(_connectionString);
                    await connection.OpenAsync();
                    await using var cmd = new NpgsqlCommand(sql, connection);

                    // ---------- PARAMETERS ---------- AND CAST(created_at AS DATE) BETWEEN @fromDate AND @toDate
                    cmd.Parameters.AddRange(new[]
                                    {
                                        new NpgsqlParameter("@formCode", NpgsqlDbType.Text)
                                        {
                                            Value = formOperation.FormCode
                                        },
                                        new NpgsqlParameter("@userEmail", NpgsqlDbType.Text)
                                        {
                                            Value = formOperation.UserEmail
                                        },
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

                    foreach (var item in list)
                    {
                        string column = item.GetProperty("key").GetString();

                        // Get DB field data type (cached version is recommended)
                        string fieldDataType = await _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                            "FormFieldsInformation",
                            "FieldDataType",
                            "FormFieldUniqueName",
                            column
                        );

                        object value = DBNull.Value;
                        var pgResult = _pgTypeHelper.GetPgValueDataType(item.GetProperty("value").ToString(), fieldDataType);

                        cmd.Parameters.Add(new NpgsqlParameter
                        {
                            ParameterName = $"@{column}",
                            Value = pgResult.Value,
                            NpgsqlDbType = pgResult.DbType
                        });


                        columns.Add(column);
                        parameters.Add("@" + column);

                        cmd.Parameters.Add(new NpgsqlParameter("@" + column, pgResult)
                        {
                            Value = value
                        });
                    }



                    // ---------- SYSTEM COLUMNS ----------
                    columns.Add("created_by");
                    parameters.Add("@createdBy");

                    columns.Add("created_at");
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
                        string sql = @" SELECT form_field_unique_name FROM livegen.form_fields_information                 
                                        WHERE form_code = @formCode
                                        AND is_delete = false
                                        AND control_type IN (
                                            'file',
                                            'photoWithComment',
                                            'documentWithExpiration',
                                            'documentWithExpirationAndRemarkNote',
                                            'mat-checkbox-list'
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

                                string column = getFileControlList[0]["FormFieldUniqueName"]?.ToString();

                                string getTempRecordIdOfDocuments = @" SELECT {originalTableName}.{column} AS data_text FROM {userSchema}.{originalTableName}
                                                                     where record_id = @record_id and is_active = true";

                                var getUploadTimeRecordId = await _pgSqlQueryExecutor.QueryListAsync(getTempRecordIdOfDocuments, new NpgsqlParameter("@record_id", new Guid(insertedRecordId.ToString())));

                                string updateInsertedRecordIdInDocumentsTable = @" UPDATE livegen.form_document_details SET record_id_for_table_join = @record_id 
                                                                                  where record_id_for_table_join = @record_id_for_table_join and is_active = true";

                                string joinRecordId = getUploadTimeRecordId[0]["DataText"].ToString();

                                var updatedRecordIdInFormDocumentTable = await _pgSqlQueryExecutor.QueryListAsync(updateInsertedRecordIdInDocumentsTable,
                                                                                                           new NpgsqlParameter("@record_id", new Guid(insertedRecordId.ToString())),
                                                                                                           new NpgsqlParameter("@record_id_for_table_join", new Guid(joinRecordId.ToString())));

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
                                setClauses.Add($"\"{column}\" = {paramName}");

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

                    foreach (var item in list)
                    {
                        string column = item.GetProperty("key").GetString();
                        //string valueElement = item.GetProperty("value");

                        // Get DB field data type (cached version is recommended)
                        string fieldDataType = await _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                            "FormFieldsInformation",
                            "FieldDataType",
                            "FormFieldUniqueName",
                            column
                        );

                        object value = DBNull.Value;
                        var pgResult = _pgTypeHelper.GetPgValueDataType(item.GetProperty("value").ToString(), fieldDataType);

                        cmd.Parameters.Add(new NpgsqlParameter
                        {
                            ParameterName = $"@{column}",
                            Value = pgResult.Value,
                            NpgsqlDbType = pgResult.DbType
                        });

                        columns.Add(column);
                        parameters.Add("@" + column);

                        setClauses.Add($"{column} = {"@" + column}");

                        cmd.Parameters.Add(new NpgsqlParameter("@" + column, pgResult)
                        {
                            Value = value
                        });

                    }

                    // ---------- SYSTEM COLUMNS ----------
                    setClauses.Add("updated_by = @updatedBy");
                    setClauses.Add("updated_at = NOW()");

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
                                            RETURNING record_id;
                                        ";

                    // ---------- EXECUTE ----------
                    var updatedRecordId = (Guid)await cmd.ExecuteScalarAsync();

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
                                          is_deleted = TRUE
                                      WHERE created_by = @userEmail
                                        AND created_at::date BETWEEN @fromDate AND @toDate
                                        AND form_code = @formCode
                                        AND record_id = @recordId;
                                  ";


                    var result = new List<Dictionary<string, object>>();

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

                    try
                    {
                        string deleteMobileJobsQuery = @" UPDATE livegen.mobile_jobs Set is_active = false, is_delete = true, updated_date = NOW() ,updated_by  = @userEmail
                                                            where record_id_for_table_join = @record_id and job_status = 'New' and is_active = true";

                        var deleteMobileJobs = await _pgSqlQueryExecutor.QueryListAsync(deleteMobileJobsQuery, new NpgsqlParameter("@record_id", formOperation.RecordId.ToString()),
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
                            { "totalRowCount", result.Count },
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

        public async Task<object> UpdateFieldData(FormOperation formOperation)
        {
            try
            {
                string sql = @"UPDATE livegen.form_document_details  SET record_id_for_table_join = @recordId  WHERE form_code = @formCode AND record_id_for_table_join = @newTempRecordId AND is_delete = false;";

                var list = await _pgSqlQueryExecutor.ExecuteAsync(sql, new NpgsqlParameter("@formCode", formOperation.FormCode),
                                                                         new NpgsqlParameter("@recordId", formOperation.RecordId.ToLower()),
                                                                         new NpgsqlParameter("@newTempRecordId", formOperation.NewRecordTempRecordId.ToLower()));

                var apiResult = new { apidata = list };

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
                // ⚠ Identifiers must be injected, NOT parameterized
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
            //        var apiResult = new { apidata = dataList };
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
            //        var apiResult = new { apidata = dataList };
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

        //try
        //{
        //    using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
        //    {
        //        await connection.OpenAsync();

        //        using (NpgsqlCommand command = new NpgsqlCommand("SP_GetDataForReport", connection))
        //        {
        //            command.CommandType = CommandType.StoredProcedure;
        //            command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GETTABLEDATAFORREPORT" });
        //            command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formOperation.FormCode });
        //            command.Parameters.Add(new NpgsqlParameter("@TableName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formOperation.TableName });
        //            command.Parameters.Add(new NpgsqlParameter("@RecordId", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formOperation.RecordId.ToUpper() });
        //            //command.Parameters.Add(new NpgsqlParameter("@JsonData", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formOperation.JsonData });

        //            // Add output parameter for JSON data
        //            //command.Parameters.Add(new NpgsqlParameter("@JsonOutput", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

        //            using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
        //            {
        //                DataSet ds = new DataSet();
        //                da.Fill(ds);

        //                if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
        //                {
        //                    foreach (DataRow row in ds.Tables[0].Rows)
        //                    {
        //                        Dictionary<string, object> rowDict = new Dictionary<string, object>();

        //                        foreach (DataColumn column in ds.Tables[0].Columns)
        //                        {
        //                            if (column.ToString() != "RecordId")
        //                            {

        //                                object orignalFieldName = "";
        //                                //object fieldValue = "";
        //                                if (StringUtilityService.ShouldProcessFieldName(column.ToString()))
        //                                {
        //                                    // object value = column.ToString();
        //                                    object value = row[column];
        //                                    //fieldValue = 
        //                                    rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
        //                                    //orignalFieldName = value;
        //                                }
        //                                else
        //                                {

        //                                    //    object value = row[column];
        //                                    //    rowDict[fieldName] = value == DBNull.Value ? null : value;
        //                                    string fieldName = StringUtilityService.ExtractFieldName(column.ToString(), "FieldName");
        //                                    string fieldValue = row[column].ToString();
        //                                    //object value = row[column];
        //                                    // fieldValue = fieldName;
        //                                    //rowDict[fieldName] = value == DBNull.Value ? null : value;
        //                                    //orignalFieldName = fieldName;


        //                                    string identifyThefileControl = this.pdfGenerationService.GetControlType(formCode, column?.ToString()).GetAwaiter().GetResult();

        //                                    //if (identifyThefileControl != "mat-input")
        //                                    //{


        //                                    if ((identifyThefileControl == "file" || identifyThefileControl == "photoWithComment" || identifyThefileControl == "documentWithExpiration" || identifyThefileControl == "documentWithExpirationAndRemarkNote") && row[column] != null && Guid.TryParse(fieldValue.ToString(), out Guid guidValue2))
        //                                    {
        //                                        var imageData = this.pdfGenerationService.GetPhotoImages(formCode, fieldValue, column?.ToString()).Result;
        //                                        string fileList = "";
        //                                        for (int i = 0; i < imageData.Count; i++)
        //                                        {
        //                                            if (prod)
        //                                            {
        //                                                //fileList += "https://localhost:7069/api/FileUpload/DownloadFile/"
        //                                                fileList += "https://livegenformengine.com/api/FileUpload/DownloadFile/"
        //                                                             + formCode + "/"
        //                                                             + imageData[i]["RecordGuid"].ToString()
        //                                                             + imageData[i]["FileExtenssion"].ToString()
        //                                                             // + imageData[i]["OrignalFileName"].ToString()
        //                                                             + " , \n\n ";
        //                                            }
        //                                            else
        //                                            {
        //                                                fileList += "https://localhost:7257/api/FileUpload/DownloadFile/"
        //                                                             //fileList += Environment.UserDomainName + "/api/FileUpload/DownloadFile/"
        //                                                             + formCode + "/"
        //                                                             + imageData[i]["RecordGuid"].ToString()
        //                                                             + imageData[i]["FileExtenssion"].ToString()
        //                                                             // + imageData[i]["OrignalFileName"].ToString()
        //                                                             + " , \n\n ";
        //                                            }

        //                                        }
        //                                        // Add some text
        //                                        rowDict[fieldName] = "List of Documents <br> " + "" + fileList + "";
        //                                    }
        //                                    else
        //                                    if (identifyThefileControl == "mat-checkbox-list" && fieldValue != null && Guid.TryParse(fieldValue.ToString(), out Guid guidValue3))
        //                                    {
        //                                        string getDataColumnName = this.pdfGenerationService.GetJoinedColumnName(formCode, column.ToString()).GetAwaiter().GetResult();

        //                                        string getDropdownDataValues = this.pdfGenerationService.GetSelectedCheckBoxListData(formCode, fieldValue, column.ToString()).GetAwaiter().GetResult();

        //                                        rowDict[fieldName] = getDropdownDataValues;
        //                                    }
        //                                    else
        //                                    if (identifyThefileControl == "date-picker")
        //                                    {
        //                                        if (DateTime.TryParse(row[column]?.ToString(), out DateTime parsedDate))
        //                                        {
        //                                            string formattedDate = parsedDate.ToString("dd-MM-yyyy");
        //                                            rowDict[fieldName] = formattedDate;
        //                                        }
        //                                    }
        //                                    else
        //                                    if (identifyThefileControl == "mat-date-picker" || column.ToString() == "CreatedAt")
        //                                    {
        //                                        if (DateTime.TryParse(row[column]?.ToString(), out DateTime parsedDate))
        //                                        {
        //                                            string formattedDate = parsedDate.ToString("dd-MM-yyyy hh:mm:ss tt");
        //                                            rowDict[fieldName] = formattedDate;
        //                                        }
        //                                    }
        //                                    else
        //                                    if (identifyThefileControl == "time-picker")
        //                                    {
        //                                        if (DateTime.TryParse(row[column]?.ToString(), out DateTime parsedDate))
        //                                        {
        //                                            string formattedTime = parsedDate.ToString("hh:mm:ss tt"); // 12-hour format with AM/PM
        //                                            rowDict[fieldName] = formattedTime;
        //                                        }
        //                                    }
        //                                    else
        //                                    if (identifyThefileControl == "mat-checkbox")
        //                                    {
        //                                        if (bool.TryParse(row[column]?.ToString(), out bool isChecked))
        //                                        {
        //                                            rowDict[fieldName] = isChecked ? "Yes" : "No";
        //                                        }
        //                                        else
        //                                        {
        //                                            rowDict[fieldName] = "No"; // Default to "No" if parsing fails
        //                                        }

        //                                    }
        //                                    else
        //                                    if (identifyThefileControl == "mat-input")
        //                                    {
        //                                        object value = row[column];
        //                                        rowDict[fieldName] = value == DBNull.Value ? null : value;
        //                                    }
        //                                    else
        //                                    if (identifyThefileControl == "mat-select")
        //                                    {
        //                                        object value = row[column];

        //                                        string getDropdownDataValues = await this.pdfGenerationService.GetJoinedColumnNameDataTextValue(formCode, column.ToString(), fieldValue);

        //                                        rowDict[fieldName] = getDropdownDataValues;
        //                                    }
        //                                    else
        //                                    {
        //                                        object value = row[column];
        //                                        rowDict[fieldName] = value == DBNull.Value ? null : value;
        //                                    }
        //                                }
        //                                //if (column.ToString() != "RecordId" && Guid.TryParse(row[column]?.ToString(), out Guid guidValue))
        //                                //{
        //                                //    // Synchronously get control type (should be refactored to async if possible)
        //                                //    string getControlTypeText = this.pdfGenerationService.GetControlType(formCode, column.ToString()).GetAwaiter().GetResult();

        //                                //    if (!string.IsNullOrEmpty(getControlTypeText) && getControlTypeText == "mat-checkbox-list")
        //                                //    {
        //                                //        string getDataColumnName = this.pdfGenerationService.GetJoinedColumnName(formCode, column.ToString()).GetAwaiter().GetResult();

        //                                //        string getDropdownDataValues = this.pdfGenerationService.GetSelectedCheckBoxListData(formCode, row[column].ToString(), column.ToString()).GetAwaiter().GetResult();

        //                                //        var dict = (IDictionary<string, object>)tbldata[i];
        //                                //        if (dict.ContainsKey(getDataColumnName))
        //                                //        {
        //                                //            dict[getDataColumnName] = getDropdownDataValues; // update value
        //                                //        }
        //                                //    }
        //                                //    else if (!string.IsNullOrEmpty(getControlTypeText) && getControlTypeText == "file")
        //                                //    {
        //                                //        this._reportRecordId = guidValue.ToString();
        //                                //        this._imageColumnName = column.Key.ToString();

        //                                //        var rowDetails = new Dictionary<string, object>
        //                                //        {
        //                                //            { "RecordId", this._reportRecordId },
        //                                //            { "ImageColumnName", this._imageColumnName }
        //                                //        };

        //                                //        this.DocumentData.Add(rowDetails);
        //                                //    }
        //                                //}
        //                            }

        //                            //if (StringUtilityService.ShouldProcessFieldName(column.ColumnName))
        //                            //{
        //                            //    object value = row[column];
        //                            //    rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
        //                            //}
        //                            //else
        //                            //{
        //                            //    string fieldName = StringUtilityService.ExtractFieldName(column.ColumnName, "FieldName");
        //                            //    object value = row[column];
        //                            //    rowDict[fieldName] = value == DBNull.Value ? null : value;
        //                            //}
        //                        }
        //                        dataList.Add(rowDict);
        //                    }
        //                }
        //            }
        //        }

        //        await connection.CloseAsync();

        //        // var apiResult = new { apidata = dataList };

        //        return dataList;
        //    }
        //}
        //catch (ArgumentException ex)
        //{
        //    errorMessage = $"Bad Request: {ex.Message}";
        //}
        //catch (Exception ex)
        //{
        //    errorMessage = $"Internal Server Error: {ex.Message}";
        //}
        //return dataList;
        //}



        public async Task<object> ExecuteOperationByLink(FormOperation formOperation)
        {
            //// 1️⃣ Call your existing ExecuteOperation
            //var result = 

            //// 2️⃣ Convert to JObject for easier key/value access
            //JObject keyValuePairs = JObject.FromObject(result);

            //// 3️⃣ Extract 'apidata' array
            //var formControls = keyValuePairs["apidata"] as JArray;
            //if (formControls == null)
            //{
            //    return new
            //    {
            //        OriginalData = new List<Dictionary<string, object>>(),
            //        Controls = new List<Dictionary<string, object>>()
            //    };
            //}

            // 4️⃣ Prepare lists for output
            var originalData = new List<Dictionary<string, object>>();
            var controlDetails = new List<Dictionary<string, object>>();

            controlDetails = await GetFormControlDetailsForMobile(formOperation.FormCode);
            originalData = await ExecuteOperation(formOperation);

            return new
            {
                OriginalData = originalData,
                Controls = controlDetails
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

                // var apiResult = new { apidata = dataList };

                return dataList;
            }

        }

        public async Task<List<Dictionary<string, object>>> DeleteMultipleRecords(FormOperation formOperation)
        {

            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            string[] recordIdList = formOperation.RecordId.Split(',');

            foreach (var record in recordIdList)
            {
                formOperation.RecordId = record;
                List<Dictionary<string, object>> result = await ExecuteOperation(formOperation);
                dataList.AddRange(result);
            }

            var response = new List<Dictionary<string, object>>
            {
                new Dictionary<string, object>
                {
                    { "Result", "Success" },
                    { "ResultMessage", "Record deleted successfully" },
                    { "ResultGuid", formOperation.RecordId }
                }
            };

            return response;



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

