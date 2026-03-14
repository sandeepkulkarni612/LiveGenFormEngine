
using DocumentFormat.OpenXml.Office.Word;
using DocumentFormat.OpenXml.Presentation;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using Newtonsoft.Json;
using Npgsql;
using NpgsqlTypes;
using Org.BouncyCastle.Bcpg.OpenPgp;
using PdfSharp.Pdf.Content.Objects;
using QuestPDF.Helpers;
using System.Data;
using System.Diagnostics;
using System.Diagnostics.Metrics;
using System.Globalization;
using System.Text.Json;
using System.Xml;

namespace LiveGenFormEngineServer.Repository
{
    public interface IDatabaseRepository
    {
        Task<string> CreateFormAsync(CreateForm model);
        Task<string> AddColumnsAsync(CreateForm model);
        Task<string> RemoveColumnsAsync(CreateForm model);
        Task<string> DeleteTableAsync(CreateForm model);
        Task<List<Dictionary<string, object>>> GetTableColumnsInfoAsync(string formCode);
        Task<List<Dictionary<string, object>>> GetAllDataTypesAsync();
        Task<List<Dictionary<string, object>>> GetAllFormControlsAsync();
        Task<List<Dictionary<string, object>>> GetAllValidationPatternsAsync();
        Task<List<Dictionary<string, object>>> LoadAllTableColumnListForDropDownAsync(string formCode);
    }


    public class DatabaseRepository : IDatabaseRepository
    {
        private readonly string _connectionString;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;

        public DatabaseRepository(SqlConnectionService connectionService, PgSqlQueryExecutor pgSqlQueryExecutor)
        {
            _connectionString = connectionService.GetConnectionString();
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
        }

        //public async Task<string> CreateFormAsync(CreateForm model)
        //{
        //    using var connection = new NpgsqlConnection(_connectionString);
        //    await connection.OpenAsync();

        //    using var command = new NpgsqlCommand("SP_GenerateFormAndDataStoreTable", connection);
        //    command.CommandType = CommandType.StoredProcedure;

        //    command.Parameters.AddWithValue("@TableName", model.TableName);
        //    command.Parameters.AddWithValue("@FormControlsJsonFormat", model.FormControls);
        //    command.Parameters.AddWithValue("@UserEmail", model.UserEmail);

        //    command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Text, -1) { Direction = ParameterDirection.Output });

        //    await command.ExecuteNonQueryAsync();

        //    string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString() ?? string.Empty;

        //    await connection.CloseAsync();

        //    return jsonDataOutput;
        //}

        //public class FormField
        //{
        //    public string FieldName { get; set; }
        //    public string DataType { get; set; }
        //    public string ControlType { get; set; }
        //    public string ValidationType { get; set; }
        //    public bool Required { get; set; }
        //    public bool Lock { get; set; }
        //    public string JointTableName { get; set; }
        //    public string JointColumnName { get; set; }
        //    public string DropdownColumn { get; set; }
        //}

        private static string MapPgType(string inputType)
        {
            return inputType.ToLower() switch
            {
                //  Text types
                "string" => "TEXT",   // Max: unlimited | Format: plain text | Example: "John Doe"
                "text" => "TEXT",   // Max: unlimited | Format: plain text | Example: "Remarks here"
                "varchar" => "TEXT",   // Max: unlimited | Format: plain text | Example: "ABC123"

                //  Integer types
                "int" => "INTEGER", // Max: 2,147,483,647 | Format: number | Example: 25
                "integer" => "INTEGER", // Max: 2,147,483,647 | Format: number | Example: 100
                "bigint" => "BIGINT",  // Max: 9,223,372,036,854,775,807 | Format: number | Example: 9876543210

                //  Decimal / Numeric
                "decimal" => "NUMERIC(18,4)", // Max: 999,999,999,999,99.9999 | Format: 1.2-4 | Example: 12345.6789
                "numeric" => "NUMERIC(18,4)", // Max: 999,999,999,999,99.9999 | Format: 1.2-4 | Example: 99.5000

                //  Floating point
                "float" => "DOUBLE PRECISION", // Max: ~1.7E308 | Format: scientific | Example: 123.456
                "double" => "DOUBLE PRECISION", // Max: ~1.7E308 | Format: scientific | Example: 0.00012

                //  Boolean
                "boolean" => "BOOLEAN", // Values: true / false | Format: Yes/No | Example: true
                "bool" => "BOOLEAN", // Values: true / false | Format: Yes/No | Example: false

                //  Date & Time
                "date" => "DATE",        // Format: YYYY-MM-DD | Example: 2024-07-19
                "datetime" => "TIMESTAMPTZ", // Format: YYYY-MM-DD HH:MI:SS+TZ | Example: 2024-07-19 12:34:56+05:30
                "timestamp" => "TIMESTAMPTZ", // Format: YYYY-MM-DD HH:MI:SS+TZ | Example: 2024-07-19 08:04:56+00

                //  Identifiers
                "uuid" => "UUID",  // Format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx | Example: 550e8400-e29b-41d4-a716-446655440000

                //  JSON
                "json" => "JSONB", // Format: JSON | Example: {"key":"value"}
                "jsonb" => "JSONB", // Format: JSON | Example: {"items":[1,2,3]}

                //  Default fallback
                _ => "TEXT" // Default text storage
            };
        }


        //private static string dataFormat(string inputType)
        //{
        //    return inputType.ToLower() switch
        //    {
        //        ////  Text types
        //        //"string" => "TEXT",   // Max: unlimited | Format: plain text | Example: "John Doe"
        //        //"text" => "TEXT",   // Max: unlimited | Format: plain text | Example: "Remarks here"
        //        //"varchar" => "TEXT",   // Max: unlimited | Format: plain text | Example: "ABC123"

        //        ////  Integer types
        //        //"int" => "INTEGER", // Max: 2,147,483,647 | Format: number | Example: 25
        //        //"integer" => "INTEGER", // Max: 2,147,483,647 | Format: number | Example: 100
        //        //"bigint" => "BIGINT",  // Max: 9,223,372,036,854,775,807 | Format: number | Example: 9876543210

        //        //  Decimal / Numeric
        //        "decimal" => "1.2-4",// | Example: 12345.6789
        //        "numeric" => "1.2-4",// | Example: 99.5000

        //        ////  Floating point
        //        //"float" => "DOUBLE PRECISION", // Max: ~1.7E308 | Format: scientific | Example: 123.456
        //        //"double" => "DOUBLE PRECISION", // Max: ~1.7E308 | Format: scientific | Example: 0.00012

        //        //  Boolean
        //        "boolean" => "Yes/No",// | Example: true
        //        "bool" => "Yes/No",// | Example: false

        //        //  Date & Time
        //        "date" => "YYYY-MM-DD",// | Example: 2024-07-19
        //        "datetime" => "YYYY-MM-DD HH:MI:SS+TZ",// | Example: 2024-07-19 12:34:56+05:30
        //        "timestamp" => "YYYY-MM-DD HH:MI:SS+TZ",// | Example: 2024-07-19 08:04:56+00

        //        ////  Identifiers
        //        //"uuid" => "UUID",  // Format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx | Example: 550e8400-e29b-41d4-a716-446655440000

        //        ////  JSON
        //        //"json" => "JSONB", // Format: JSON | Example: {"key":"value"}
        //        //"jsonb" => "JSONB", // Format: JSON | Example: {"items":[1,2,3]}

        //        //  Default fallback
        //        _ => "TEXT" // Default text storage
        //    };
        //}


        object ToDbValue(object value)
        {
            if (value == null)
                return DBNull.Value;

            if (value is JsonElement je)
            {
                return je.ValueKind switch
                {
                    JsonValueKind.Null => DBNull.Value,
                    JsonValueKind.String => je.GetString(),
                    JsonValueKind.Number => je.GetRawText(),
                    JsonValueKind.True => true,
                    JsonValueKind.False => false,
                    _ => je.GetRawText()
                };
            }

            return value;
        }

        public async Task<List<Dictionary<string, object>>> GetJoinedTableColumnsAsync(string getAllJoinedTables, NpgsqlConnection conn, NpgsqlTransaction tx)
        {
            var result = new List<Dictionary<string, object>>();

            try
            {
                // Convert comma-separated string into string[]
                var codes = getAllJoinedTables
                    .Replace("'", "").Replace("\"", "")
                    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

                if (codes.Length == 0)
                    return result;

                // SQL using ANY() for array parameter
                string sql = @"
                                  SELECT form_name, form_field_guid, form_field_unique_name, field_name, field_data_type, label, control_type
                                  FROM livegen.form_fields_information
                                  WHERE form_code = ANY(@codes);
                              ";

                // Create command
                await using var cmd = new NpgsqlCommand(sql, conn, tx);

                // Add ARRAY parameter correctly
                cmd.Parameters.Add(
                    new NpgsqlParameter("@codes",
                        NpgsqlDbType.Text | NpgsqlDbType.Array)
                    {
                        Value = codes   // MUST be string[]
                    });

                // Execute reader
                await using var reader = await cmd.ExecuteReaderAsync();

                // Read rows dynamically
                while (await reader.ReadAsync())
                {
                    var row = new Dictionary<string, object>(reader.FieldCount);

                    for (int i = 0; i < reader.FieldCount; i++)
                    {
                        row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                    }

                    result.Add(row);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine("ERROR: " + ex);
                throw;
            }

            return result;
        }

        public async Task<string> CreateFormAsync(CreateForm model)
        {
            string tableName = model.TableName;
            string formControlsJson = model.FormControls;
            string userEmail = model.UserEmail;

            //string tableName = "NewFormTest";
            //string formControlsJson = "";
            //string userEmail = "sandeep.kulkarni612@gmail.com";

            //formControlsJson = @"[
            //                         {""fieldName"":""FirstName"",""dataType"":""TEXT"",""controlType"":""mat-input"",""validationType"":""Text"",""required"":true,""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""LastName"",""dataType"":""TEXT"",""controlType"":""mat-input"",""validationType"":""Text"",""required"":true,""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""Email"",""dataType"":""TEXT"",""controlType"":""mat-input"",""validationType"":""Email"",""required"":true,""lock"":true,""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""MobileNumber"",""dataType"":""TEXT"",""controlType"":""mat-input"",""validationType"":""Mobile"",""required"":true,""lock"":true,""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""Address"",""dataType"":""TEXT"",""controlType"":""textarea"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""Gender"",""dataType"":""BIGINT"",""controlType"":""mat-select"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":""GENDE7808"",""jointColumnName"":""ID"",""dropdownColumn"":""gende_7808_gendertable.gende_7808_gender_type_ca3c155bfefd43a79ca84d5125a907ee""},
            //                         {""fieldName"":""WebLogin"",""dataType"":""BOOLEAN"",""controlType"":""mat-checkbox"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""MobileLogin"",""dataType"":""BOOLEAN"",""controlType"":""mat-checkbox"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""BillPayment"",""dataType"":""BIGINT"",""controlType"":""mat - radio - button"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":""PAYME2300"",""jointColumnName"":""ID"",""dropdownColumn"":""payme_2300_paymenttable.payme_2300_payment_type_57de3ed3fe844f28a1e67d426582d408""},
            //                         {""fieldName"":""DateOfBirth"",""dataType"":""DATE"",""controlType"":""date-picker"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""BirthTime"",""dataType"":""TIME"",""controlType"":""time-picker"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""MeetingDateAndTime"",""dataType"":""TIMESTAMP"",""controlType"":""mat-date-picker"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""SecrateFile"",""dataType"":""TEXT"",""controlType"":""file"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""Hobbies"",""dataType"":""TEXT"",""controlType"":""mat - checkbox - list"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":""HOBBI4958"",""jointColumnName"":""ID"",""dropdownColumn"":""hobbi_4958_hobbiestable.hobbi_4958_hobby_type_7498d11cd5a343529e5d5c7373eba6b5""},
            //                         {""fieldName"":""PhotoIdentityWithNumber"",""dataType"":""TEXT"",""controlType"":""photoWithComment"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""DocumentWithJobPeriod"",""dataType"":""TEXT"",""controlType"":""documentWithExpiration"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            //                         {""fieldName"":""DocumentWithJobPeriodAndNote"",""dataType"":""TEXT"",""controlType"":""documentWithExpirationAndRemarkNote"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""}
            //]";


            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var tx = await conn.BeginTransactionAsync();

            try
            {
                tableName = tableName.Replace(" ", "");

                string extractedCode = tableName.Substring(0, Math.Min(5, tableName.Length)).ToUpper();


                string random = Random.Shared.Next(1000, 9999).ToString();
                string formCode = (extractedCode + random).ToUpper();


                var fields = System.Text.Json.JsonSerializer.Deserialize<List<Dictionary<string, object>>>(formControlsJson);

                /* ---------------- GET USER SCHEMA ---------------- */


                List<Dictionary<string, object>> userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", userEmail);

                string userSchema = userDetails[0]["UserSchemaName"].ToString();


                /* ---------------- CREATE TABLE ---------------- */
                string getAllJoinedTables = "";
                var columnDefs = new List<string>();
                int index = 1;

                foreach (var f in fields)
                {
                    string uniqueId = Guid.NewGuid().ToString().Replace("-", "");
                    string formFieldUniqueName = _pgSqlQueryExecutor.ToSnakeCase(formCode + "_" + f["fieldName"].ToString()) + "_" + uniqueId;
                    string dataType = MapPgType(f["dataType"].ToString());
                    columnDefs.Add($@"{formFieldUniqueName} {dataType}");
                    // Add  update values in dictionary
                    if(formFieldUniqueName.Length > 63)
                    {
                        formFieldUniqueName = formFieldUniqueName.Substring(0, 63);
                    }
                    f["formFieldUniqueName"] = formFieldUniqueName;
                    f["formFieldControlNo"] = index;
                    f["formFieldGuid"] = uniqueId;
                    f["positionInForm"] = index;

                    if (f["validationType"] != null && f["validationType"].ToString() != "")
                    {
                        List<Dictionary<string, object>> validationDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("ValidationPatterns", "patternType", f["validationType"].ToString());
                        f["errorMessage"] = validationDetails[0]["ErrorMessage"].ToString();
                        f["pattern"] = validationDetails[0]["Pattern"].ToString();
                    }
                    else
                    {
                        f["errorMessage"] = null;
                        f["pattern"] = null;
                    }

                    f["placeHolder"] = "Enter your " + f["fieldName"];

                    if (!string.IsNullOrWhiteSpace(f["jointTableName"]?.ToString()))
                    {
                        if (!string.IsNullOrEmpty(getAllJoinedTables))
                            getAllJoinedTables += ", ";

                        getAllJoinedTables += $"{f["jointTableName"].ToString()}";
                    }


                    index++;
                }

                string uniqueTableName = (extractedCode + "_" + random + "_" + tableName).ToLower();

                string createSql = $@"
                                      CREATE TABLE IF NOT EXISTS {userSchema + "." + uniqueTableName} (
                                          id BIGSERIAL PRIMARY KEY,
                                          record_id UUID DEFAULT gen_random_uuid(),
                                          client_code TEXT,
                                          form_code TEXT,
                                          is_active BOOLEAN DEFAULT TRUE,
                                          is_deleted BOOLEAN DEFAULT FALSE,
                                          created_by TEXT DEFAULT 'admin',
                                          created_at TIMESTAMPTZ DEFAULT (NOW() AT TIME ZONE 'UTC'),
                                          updated_by TEXT,
                                          updated_at TIMESTAMPTZ ,
                                          {string.Join(",\n", columnDefs)}
                                      );";

                int rowAffected = await _pgSqlQueryExecutor.ExecuteAsync(createSql);

                //await new NpgsqlCommand(createSql, conn, tx).ExecuteNonQueryAsync();

                /* ---------------- METADATA INSERTS For Form Fields Information ---------------- */

                int totalRowsAffected = 0;
                int counter = 1;
                int tableFieldLength = 0;

                try
                {
                    foreach (var f in fields)
                    {
                        string insertFieldInfo = @"
                            INSERT INTO livegen.form_fields_information
                            (
                                client_form_name, table_name, field_number,form_name,
                                field_name, field_data_type, label, place_holder, regx_pattern, error_message,
                                control_type, is_required, field_lock,
                                record_id, form_code,
                                joint_table_name, joint_column_name, load_data_in_dropdown,
                                form_field_unique_name, form_field_control_no, form_field_guid, position_in_form, control_css, created_by
                            )
                            VALUES
                            (
                                @formName, @tableName, @fieldNo,@formName,
                                @fieldName, @dataType, @label, @placeholder, @pattern, @errorMessage,
                                @controlType, @isRequired, @fieldLock,
                                gen_random_uuid(), @formCode,
                                @jointTableName, @jointColumnName, @loadDataInDropdown, 
                                @formFieldUniqueName,@formFieldControlNo,@formFieldGuid,@positionInForm,@controlCss,@createdBy
                            );";

                        await using var cmd = new NpgsqlCommand(insertFieldInfo, conn, tx);

                        cmd.Parameters.Add("@formCode", NpgsqlDbType.Text).Value = formCode;
                        cmd.Parameters.Add("@formName", NpgsqlDbType.Text).Value = uniqueTableName;
                        cmd.Parameters.Add("@tableName", NpgsqlDbType.Text).Value = uniqueTableName;
                        cmd.Parameters.Add("@fieldNo", NpgsqlDbType.Integer).Value = counter;

                        cmd.Parameters.Add("@fieldName", NpgsqlDbType.Text).Value = ToDbValue(f["fieldName"]);
                        cmd.Parameters.Add("@dataType", NpgsqlDbType.Text).Value = ToDbValue(f["dataType"]);
                        cmd.Parameters.Add("@label", NpgsqlDbType.Text).Value = ToDbValue(f["fieldName"]);
                        cmd.Parameters.Add("@controlType", NpgsqlDbType.Text).Value = ToDbValue(f["controlType"]);

                        if(f["required"].ToString() == "" || f["required"].ToString().ToLower() == "false")
                        {
                            cmd.Parameters.Add("@isRequired", NpgsqlDbType.Boolean).Value = false;
                        }
                        else
                        {
                            cmd.Parameters.Add("@isRequired", NpgsqlDbType.Boolean).Value = true;
                        }

                        if (f["lock"].ToString() == "" || f["lock"].ToString().ToLower() == "false")
                        {
                            cmd.Parameters.Add("@fieldLock", NpgsqlDbType.Boolean).Value = false;
                        }
                        else
                        {
                            cmd.Parameters.Add("@fieldLock", NpgsqlDbType.Boolean).Value = true;
                        }

                        cmd.Parameters.Add("@errorMessage", NpgsqlDbType.Text).Value = ToDbValue(f["errorMessage"]);
                        cmd.Parameters.Add("@placeholder", NpgsqlDbType.Text).Value = ToDbValue(f["placeHolder"]);
                        cmd.Parameters.Add("@pattern", NpgsqlDbType.Text).Value = ToDbValue(f["pattern"]);


                        cmd.Parameters.Add("@jointTableName", NpgsqlDbType.Text).Value = ToDbValue(f["jointTableName"]);
                        cmd.Parameters.Add("@jointColumnName", NpgsqlDbType.Text).Value = ToDbValue(f["jointColumnName"]);
                        cmd.Parameters.Add("@loadDataInDropdown", NpgsqlDbType.Text).Value = ToDbValue(f["dropdownColumn"]);

                        cmd.Parameters.Add("@formFieldUniqueName", NpgsqlDbType.Text).Value = ToDbValue(f["formFieldUniqueName"]);
                        cmd.Parameters.Add("@formFieldControlNo", NpgsqlDbType.Integer).Value = ToDbValue(f["formFieldControlNo"]);
                        cmd.Parameters.Add("@formFieldGuid", NpgsqlDbType.Uuid).Value = new Guid(f["formFieldGuid"].ToString());
                        cmd.Parameters.Add("@positionInForm", NpgsqlDbType.Integer).Value = counter;

                        cmd.Parameters.Add("@controlCss", NpgsqlDbType.Text).Value = "block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400 focus:border-indigo-400 focus:bg-indigo-100 hover:border-red-500 transition duration-200 hover:shadow-md hover:bg-red-100";

                        cmd.Parameters.AddWithValue("@createdBy", NpgsqlDbType.Text, userEmail);

                        int rows = await cmd.ExecuteNonQueryAsync();

                        totalRowsAffected += rows;

                        counter++;
                    }

                    // optional: commit here if this method controls the transaction
                     //await tx.CommitAsync();

                }
                catch (Exception ex)
                {
                    // optional: rollback
                    // await tx.RollbackAsync();

                    //return new
                    //{
                    //    Success = false,
                    //    Error = ex.Message,
                    //    InnerError = ex.InnerException?.Message
                    //};
                    Console.WriteLine("ERROR: " + ex.Message);
                }

                tableFieldLength = fields.Count;

                if (getAllJoinedTables != null)
                {
                    string joinedTables = "" + getAllJoinedTables + "";// "GENDE7808,PAYME2300,HOBBI4958";

                    await using var conn2 = new NpgsqlConnection(_connectionString);
                    await conn2.OpenAsync();

                    await using var tx2 = await conn2.BeginTransactionAsync();

                    var list = await GetJoinedTableColumnsAsync(joinedTables, conn2, tx2);

                    await tx2.CommitAsync();

                    for (int i = 0; i < list.Count; i++) {
                        var table = list[i];
                        var f = new Dictionary<string, object>();
                        f["fieldTableName"] = table["form_name"];
                        f["formFieldGuid"] = table["form_field_guid"];
                        f["formFieldUniqueName"] = table["form_field_unique_name"];
                        f["fieldName"] = table["field_name"];
                        f["dataType"] = table["field_data_type"];
                        f["control_type"] = table["control_type"];
                        f["jointTableName"] = table["form_name"];
                        f["jointColumnName"] = "";

                        //f["positionInForm"] = counter;                  

                        fields.Add(f);
                    }

                }

                /* ---------------- METADATA INSERTS For Form Grid Info---------------- */

                totalRowsAffected = 0;
                counter = 1;

                try
                {
                    foreach (var f in fields)
                    {
                        string sql = @"
                                        INSERT INTO livegen.form_grid_table_info
                                        (
                                            form_name,
                                            form_code,

                                            user_email,
                                            primary_table_name,
                                            primary_field_name,
                                            field_number,
                                            field_table_name,
                                            field_name,
                                            data_type,
                                            grid_label,
                                            in_grid_view,
                                            grid_position,
                                            joint_table_name,
                                            joint_column_name,
                                            form_field_unique_name,
                                            form_field_control_no,
                                            form_field_guid,
                                            created_by,
                                            user_form_name
                                        )
                                        VALUES
                                        (
                                            @formName,
                                            @formCode,

                                            @userEmail,
                                            @primaryTableName,
                                            @primaryFieldName,
                                            @fieldNumber,
                                            @fieldTableName,
                                            @fieldName,
                                            @dataType,
                                            @gridLabel,
                                            @inGridView,
                                            @gridPosition,
                                            @jointTableName,
                                            @jointColumnName,
                                            @formFieldUniqueName,
                                            @formFieldControlNo,
                                            @formFieldGuid,
                                            @createdBy,
                                            @formName
                                        );
                                      ";

                        await using var cmd = new NpgsqlCommand(sql, conn, tx);

                        cmd.Parameters.AddWithValue("@formName", NpgsqlDbType.Text, uniqueTableName);
                        cmd.Parameters.AddWithValue("@formCode", NpgsqlDbType.Text, formCode);

                        cmd.Parameters.AddWithValue("@user_form_name", NpgsqlDbType.Text, uniqueTableName);
                        cmd.Parameters.AddWithValue("@primaryTableName", NpgsqlDbType.Text, uniqueTableName);
                        cmd.Parameters.AddWithValue("@primaryFieldName", NpgsqlDbType.Text, ToDbValue(f["fieldName"]));
                        cmd.Parameters.AddWithValue("@jointTableName", NpgsqlDbType.Text, ToDbValue(f["jointTableName"]));
                        cmd.Parameters.AddWithValue("@jointColumnName", NpgsqlDbType.Text, ToDbValue(f["jointColumnName"]));

                        cmd.Parameters.AddWithValue("@fieldNumber", NpgsqlDbType.Integer, counter);

                        if (counter > tableFieldLength)
                        {
                            cmd.Parameters.AddWithValue("@fieldTableName", NpgsqlDbType.Text, ToDbValue(f["fieldTableName"]));
                        }
                        else
                        {
                            cmd.Parameters.AddWithValue("@fieldTableName", NpgsqlDbType.Text, uniqueTableName);
                        }

                        //cmd.Parameters.AddWithValue("@fieldTableName", NpgsqlDbType.Text, ToDbValue(f["jointTableName"]) != null && ToDbValue(f["jointTableName"]) != "" ? ToDbValue(f["jointTableName"]) : uniqueTableName);
                        cmd.Parameters.AddWithValue("@fieldName", NpgsqlDbType.Text, ToDbValue(f["fieldName"]));
                        cmd.Parameters.AddWithValue("@dataType", NpgsqlDbType.Text, ToDbValue(f["dataType"]));
                        cmd.Parameters.AddWithValue("@gridLabel", NpgsqlDbType.Text, ToDbValue(f["fieldName"]));
                        cmd.Parameters.AddWithValue("@inGridView", NpgsqlDbType.Boolean, true);
                        cmd.Parameters.AddWithValue("@gridPosition", NpgsqlDbType.Integer, counter);

                        cmd.Parameters.AddWithValue("@userEmail", NpgsqlDbType.Text, userEmail);

                        cmd.Parameters.AddWithValue("@formFieldUniqueName", NpgsqlDbType.Text, ToDbValue(f["formFieldUniqueName"]));
                        cmd.Parameters.AddWithValue("@formFieldControlNo", NpgsqlDbType.Integer, counter);
                        cmd.Parameters.AddWithValue("@formFieldGuid", NpgsqlDbType.Uuid, Guid.Parse(f["formFieldGuid"].ToString()));

                        cmd.Parameters.AddWithValue("@createdBy", NpgsqlDbType.Text, userEmail);

                        await cmd.ExecuteNonQueryAsync();
                        counter++;
                    }
                }
                catch (Exception ex)
                {
                    await tx.RollbackAsync();
                    throw;
                }


                ///* ---------------- FORM CSS ---------------- */

                string cssSql = @"
                               INSERT INTO livegen.form_css
                                (
                                    client_code,
                                    form_name,
                                    main_form,
                                    form_header_background,
                                    form_header,
                                    form_valid_button_active,
                                    form_invalid_button_active,
                                    background_panel,
                                    add_button_css,
                                    save_button_css,
                                    update_button_css,
                                    close_button_css,
                                    table_style,
                                    table_header,
                                    row_hover,
                                    table_data,
                                    edit_button_icon,
                                    share_button_icon,
                                    email_button_icon,
                                    copy_button_icon,
                                    delete_button_icon,
                                    send_to_mobile_button_icon,
                                    form_code,
                                    export_to_pdf_button_icon,
                                    export_to_excel_button_icon,
                                    export_to_word_button_icon,
                                    generate_qr_button_icon,
                                    add_button_caption,
                                    save_button_caption,
                                    update_button_caption,
                                    cancel_button_caption,
                                    edit_button_caption,
                                    share_button_caption,
                                    email_button_caption,
                                    copy_button_caption,
                                    delete_button_caption,
                                    pdf_button_caption,
                                    excel_button_caption,
                                    word_button_caption,
                                    qr_button_caption,
                                    send_to_mobile_button_caption,
                                    form_icon,
                                    client_form_name,
                                    form_active,
                                    role_name,
                                    form_active_for_mobile,
                                    data_list_column_for_mobile_on_edit,
                                    export_to_image_button_icon,
                                    export_to_rtf_button_icon,
                                    image_button_text_caption,
                                    rtf_button_text_caption,
                                    created_date,
                                    information,
                                    form_information,
                                    created_by
                                )
                                VALUES
                                (
                                    'SAND',
                                    @formName,
                                    'bg-white shadow-md rounded-lg overflow-hidden',
                                    'flex justify-between items-center p-2 border-b bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 rounded-t-2xl shadow',
                                    'text-lg font-semibold',
                                    'bg-green-500 hover:bg-blue-700',
                                    'py-2 px-4 bg-gray-500 cursor-not-allowed text-white rounded-lg',
                                    'flex justify-start space-x-4',
                                    'mb-1 mr-6 ml-8 w-10 h-10 fixed bottom-4 rounded-full right-4 flex justify-center items-center text-2xl py-2 px-4 bg-green-500 text-white rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring focus:ring-gray-300',
                                    'flex items-center space-x-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white px-4 py-2 rounded-lg shadow-md transform hover:scale-105 transition',
                                    'flex items-center space-x-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white px-4 py-2 rounded-lg shadow-md transform hover:scale-105 transition',
                                    'flex items-center space-x-2 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-4 py-2 rounded-lg shadow-md transform hover:scale-105 transition',
                                    'min-w-full bg-white border border-gray-300 text-start overflow-y-auto',
                                    'px-4 py-2 border border-gray-300 text-left whitespace-nowrap font-medium bg-gray-100',
                                    'hover:bg-gray-200 text-nowrap',
                                    'px-4 py-2 border-b border-gray-300 nowrap',
                                    'fa fa-edit text-orange-500 icon-size',
                                    'fa fa-share-alt text-green-500 icon-size',
                                    'fa fa-envelope text-blue-500 icon-size',
                                    'fa fa-copy text-yellow-500 icon-size',
                                    'fa fa-trash text-red-500 icon-size',
                                    'fa fa-mobile',
                                    @formCode,
                                    'fa fa-file-pdf text-indigo-500 icon-size',
                                    'fa fa-file-excel text-indigo-500 icon-size',
                                    'fa fa-file-word text-indigo-500 icon-size',
                                    'fa fa-qrcode text-black icon-size',
                                    '+',
                                    'Save',
                                    'Update',
                                    'Cancel',
                                    'Edit',
                                    'Share',
                                    'Email',
                                    'Copy',
                                    'Delete',
                                    'Generate PDF',
                                    'Export To Excel',
                                    'Export To Word',
                                    'Generate QR',
                                    'Create Mobile Job',
                                    'dashboard',
                                    @userFormName,
                                    true,
                                    'Admin',
                                    true,
                                    NULL,
                                    'fa fa-file-image text-yellow-500 icon-size',
                                    'fa fa-file-word text-indigo-500 icon-size',
                                    'Export To Image',
                                    'Export To RTF',
                                    CURRENT_TIMESTAMP AT TIME ZONE 'UTC',
                                    @userFormName,
                                    @userFormName,
                                    @userEmail
                                );";

                await using var cssCmd = new NpgsqlCommand(cssSql, conn, tx);
                cssCmd.Parameters.AddWithValue("@formName", uniqueTableName);
                cssCmd.Parameters.AddWithValue("@formCode", formCode);
                cssCmd.Parameters.AddWithValue("@userEmail", userEmail);
                cssCmd.Parameters.AddWithValue("@userFormName", tableName);


                int rowscss = await cssCmd.ExecuteNonQueryAsync();



                await tx.CommitAsync();

                return $"Success : Table {tableName} created successfully.";
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return "Error : " + ex.Message;
            }
        }        


        public async Task<string> AddColumnsAsync(CreateForm model)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            using var command = new NpgsqlCommand("SP_UpdateFormAndDataStoreTable", connection);
            command.CommandType = CommandType.StoredProcedure;

            command.Parameters.AddWithValue("@TableName", model.TableName);
            command.Parameters.AddWithValue("@FormCode", model.FormCode);
            command.Parameters.AddWithValue("@FormControlsJsonFormat", model.FormControls);

            command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Text, -1) { Direction = ParameterDirection.Output });

            await command.ExecuteNonQueryAsync();

            string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString() ?? string.Empty;

            await connection.CloseAsync();

            return jsonDataOutput;
        }

        public async Task<string> RemoveColumnsAsync(CreateForm model)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            using var command = new NpgsqlCommand("RemoveColumnFromTable", connection);
            command.CommandType = CommandType.StoredProcedure;

            command.Parameters.AddWithValue("@TableName", model.TableName);
            command.Parameters.AddWithValue("@AlterCommand", model.ColumnNames);

            command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Text, -1) { Direction = ParameterDirection.Output });

            await command.ExecuteNonQueryAsync();

            string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString() ?? string.Empty;

            await connection.CloseAsync();

            return jsonDataOutput;
        }

        public async Task<string> DeleteTableAsync(CreateForm model)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            using var command = new NpgsqlCommand("DropTableIfExists", connection);
            command.CommandType = CommandType.StoredProcedure;

            command.Parameters.AddWithValue("@TableName", model.TableName);

            command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Text, -1) { Direction = ParameterDirection.Output });

            await command.ExecuteNonQueryAsync();

            string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString() ?? string.Empty;

            await connection.CloseAsync();

            return jsonDataOutput;
        }

        public async Task<List<Dictionary<string, object>>> GetTableColumnsInfoAsync(string formCode)
        {

            try
            {
                string sql = @" SELECT ffi.*,vp.pattern_type FROM livegen.form_fields_information  ffi
                                LEFT JOIN livegen.validation_patterns vp ON vp.pattern = ffi.regx_pattern
                                WHERE ffi.form_code = @formCode AND ffi.is_delete = false order by ffi.id ; ";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode));

                return list;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

            //List<TableColumnInfo> list = new();

            //using var connection = new NpgsqlConnection(_connectionString);
            //await connection.OpenAsync();

            //using var command = new NpgsqlCommand("GetTableColumnsInfo", connection);
            //command.CommandType = CommandType.StoredProcedure;
            //command.Parameters.AddWithValue("@formCode", formCode);

            //using var reader = await command.ExecuteReaderAsync();
            //while (await reader.ReadAsync())
            //{
            //    list.Add(new TableColumnInfo
            //    {
            //        OrdinalPosition = reader.GetInt32(0),
            //        ColumnName = reader.GetString(1),
            //        DataType = reader.IsDBNull(2) ? null : reader.GetString(2) == "varchar" ? "VARCHAR(MAX)" : reader.GetString(2),
            //        IsEnabled = reader.GetBoolean(3),
            //        IsVisible = reader.IsDBNull(4) ? false : reader.GetBoolean(4),
            //        Label = reader.IsDBNull(5) ? null : reader.GetString(5),
            //        PlaceHolder = reader.IsDBNull(6) ? null : reader.GetString(6),
            //        ControlType = reader.IsDBNull(7) ? null : reader.GetString(7),
            //        RegxPattern = reader.IsDBNull(8) ? null : reader.GetString(8),
            //        ControlCSS = reader.IsDBNull(9) ? null : reader.GetString(9),
            //        AttachedTable = reader.IsDBNull(10) ? null : reader.GetString(10),
            //        AttachedColumn = reader.IsDBNull(11) ? null : reader.GetString(11),
            //        IsRequired = reader.IsDBNull(12) ? false : reader.GetBoolean(12),
            //        LoadDataInDropdown = reader.IsDBNull(13) ? null : reader.GetString(13),
            //        PositionInForm = reader.IsDBNull(14) ? 0 : reader.GetInt32(14),
            //        DataFormat = reader.IsDBNull(15) ? null : reader.GetString(15),
            //        FieldLock = reader.IsDBNull(16) ? null : reader.GetBoolean(16),
            //        Field9 = reader.IsDBNull(17) ? null : reader.GetString(17),
            //        Field10 = reader.IsDBNull(18) ? null : reader.GetString(18),
            //        ClientFormName = reader.IsDBNull(19) ? null : reader.GetString(19),
            //        //ClientCode = reader.IsDBNull(20) ? null : reader.GetString(20),
            //        ErrorMessage = reader.IsDBNull(20) ? null : reader.GetString(20),
            //        AttachedColumnNamesForValues = reader.IsDBNull(21) ? null : reader.GetString(21),
            //        PatternType = reader.IsDBNull(22) ? null : reader.GetString(22),
            //        RecordId = reader.IsDBNull(23) ? Guid.Empty : reader.GetGuid(23),
            //        //ClientFormName = reader.IsDBNull(24) ? null : reader.GetString(24),
            //        //... map your fields same way
            //    });
            //}

            //await connection.CloseAsync();

            //return list;
        }

        public async Task<List<Dictionary<string, object>>> GetAllDataTypesAsync()
        {
            try
            {
                string sql = @" SELECT data_type_name, sample_value FROM livegen.data_type  WHERE is_active =  true ORDER BY id ASC ";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql);
                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }

            //List<DataType> list = new();

            //using var connection = new NpgsqlConnection(_connectionString);
            //await connection.OpenAsync();

            //using var command = new NpgsqlCommand("GetAllDataTypes", connection);
            //using var reader = await command.ExecuteReaderAsync();

            //while (await reader.ReadAsync())
            //{
            //    list.Add(new DataType
            //    {
            //        DataTypeID = reader.GetInt32(0),
            //        DataTypeName = reader.GetString(1),
            //        Description = reader.GetString(2),
            //        SampleValues = reader.GetString(3)
            //    });
            //}

            //await connection.CloseAsync();

            //return list;
        }

        public async Task<List<Dictionary<string, object>>> GetAllFormControlsAsync()
        {
            try
            {
                string sql = @" SELECT control_type, control_value FROM livegen.form_controls WHERE web = true ORDER BY id ASC ";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql);
                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }

            //List<ControlType> list = new();

            //using var connection = new NpgsqlConnection(_connectionString);
            //await connection.OpenAsync();

            //using var command = new NpgsqlCommand("GetAllFormControls", connection);
            //using var reader = await command.ExecuteReaderAsync();

            //while (await reader.ReadAsync())
            //{
            //    list.Add(new ControlType
            //    {
            //        Id = reader.GetInt64(0),
            //        ControlName = reader.GetString(1),
            //        ControlValue = reader.GetString(2),
            //    });
            //}

            //await connection.CloseAsync();

            //return list;
        }

        public async Task<List<Dictionary<string, object>>> GetAllValidationPatternsAsync()
        {
            try
            {
                string sql = @" SELECT pattern_type, pattern FROM livegen.validation_patterns ORDER BY id ASC ";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql);
                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }

            //List<TableColumnInfo> list = new();

            //using var connection = new NpgsqlConnection(_connectionString);
            //await connection.OpenAsync();

            //using var command = new NpgsqlCommand("FormFieldValidationTypes", connection);
            //using var reader = await command.ExecuteReaderAsync();

            //while (await reader.ReadAsync())
            //{
            //    list.Add(new TableColumnInfo
            //    {
            //        RegxPattern = reader.GetString(0),
            //        DataText = reader.GetString(0),
            //        DataValue = reader.GetString(1)
            //    });
            //}

            //await connection.CloseAsync();

            //return list;
        }

        public async Task<List<Dictionary<string, object>>> LoadAllTableColumnListForDropDownAsync(string formCode)
        {

            try
            {
                string sql = @"
                                SELECT form_field_unique_name, form_name, field_name
                                FROM livegen.form_fields_information
                                WHERE form_code = @formCode;
                              ";

                var result = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode));

                var list = new List<Dictionary<string, object>>();

                foreach (var row in result)
                {
                    if (!row.ContainsKey("FormFieldUniqueName"))
                        continue;

                    var value = row["FormFieldUniqueName"]?.ToString();
                    var formName = row["FormName"]?.ToString();
                    var fieldName = row["FieldName"]?.ToString();

                    if (string.IsNullOrWhiteSpace(value))
                        continue;

                    list.Add(new Dictionary<string, object>
                    {
                        { "DataValue", formName + "." + value },
                        { "DataText", fieldName }
                    });
                }

                return list;
            }
            catch (Exception ex)
            {
                throw; // or log and rethrow
            }



            //using var connection = new NpgsqlConnection(_connectionString);
            //await connection.OpenAsync();

            //using var command = new NpgsqlCommand("LoadAllTableColumnListForDropDown", connection);
            //command.CommandType = CommandType.StoredProcedure;
            //command.Parameters.AddWithValue("@formCode", formCode);
            //using var reader = await command.ExecuteReaderAsync();

            //while (await reader.ReadAsync())
            //{
            //    list.Add(new LoadDropdown2
            //    {
            //        DataValue = reader.GetString(0),
            //        DataText = reader.GetString(1),
            //    });
            //}

            //await connection.CloseAsync();

            //return list;
        }
    }

}
