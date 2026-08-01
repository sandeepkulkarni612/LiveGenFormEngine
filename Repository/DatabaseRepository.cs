
using DocumentFormat.OpenXml.Drawing.Charts;
using DocumentFormat.OpenXml.Office.Word;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using NpgsqlTypes;

using System.Data;
using System.Diagnostics;

using System.Text.Json;
using System.Xml;

namespace LiveGenFormEngineServer.Repository
{
    public interface IDatabaseRepository
    {
        Task<string> CreateFormAsync(CreateForm model);
        Task<string> UpdateFormAsync(UpdateForm model);
        Task<string> AddColumnsAsync(CreateForm model);
        Task<string> RemoveColumnsAsync(CreateForm model);
        Task<string> DeleteFormAsync(CreateForm model);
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
        private IHeaderTokenValidationService _headerTokenValidationService;

        public DatabaseRepository(SqlConnectionService connectionService, PgSqlQueryExecutor pgSqlQueryExecutor, IHeaderTokenValidationService headerTokenValidationService)
        {
            _connectionString = connectionService.GetConnectionString();
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;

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
//            model.FormControlsJson = @"{
//  ""fields"": [
//    { ""type"": ""hidden"", ""name"": ""jobId"", ""value"": """", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//    { ""type"": ""date"", ""label"": ""Service Date"", ""name"": ""serviceDate"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//    { ""type"": ""time"", ""label"": ""Service Start Time"", ""name"": ""startTime"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//    { ""type"": ""time"", ""label"": ""Service End Time"", ""name"": ""endTime"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//    { ""type"": ""select"", ""label"": ""Priority"", ""name"": ""priority"", ""options"": [""Low"", ""Medium"", ""High"", ""Critical""], ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//    { ""type"": ""toggle"", ""label"": ""Emergency Service"", ""name"": ""isEmergency"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" }
//  ],
//  ""children"": [
//    {
//      ""id"": ""customerSection"",
//      ""formCode"": ""FIELD-CUST-001"",
//      ""title"": ""Customer Details"",
//      ""type"": ""section"",
//      ""fields"": [
//        { ""type"": ""text"", ""label"": ""Customer Name"", ""name"": ""customerName"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""email"", ""label"": ""Email"", ""name"": ""customerEmail"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""tel"", ""label"": ""Contact Number"", ""name"": ""contactNumber"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""textarea"", ""label"": ""Address"", ""name"": ""address"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""password"", ""label"": ""Customer Portal Password"", ""name"": ""portalPassword"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""radio"", ""label"": ""Customer Type"", ""name"": ""customerType"", ""options"": [""Residential"", ""Commercial""], ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""multiselect"", ""label"": ""Preferred Contact Mode"", ""name"": ""contactMode"", ""options"": [""Email"", ""Phone"", ""SMS""], ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" }
//      ],
//      ""children"": []
//    },
//    {
//      ""id"": ""inspectionSection"",
//      ""formCode"": ""FIELD-INSP-001"",
//      ""title"": ""Site Inspection"",
//      ""type"": ""section"",
//      ""fields"": [
//        { ""type"": ""gps"", ""label"": ""Capture Location"", ""name"": ""gpsLocation"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""file"", ""label"": ""Upload Site Photos"", ""name"": ""sitePhotos"", ""multiple"": true, ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""range"", ""label"": ""Site Safety Rating"", ""name"": ""safetyRating"", ""min"": 1, ""max"": 10, ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" }
//      ],
//      ""children"": []
//    },
//    {
//      ""id"": ""workPerformedSection"",
//      ""formCode"": ""FIELD-WORK-001"",
//      ""title"": ""Work Performed"",
//      ""type"": ""section"",
//      ""fields"": [
//        { ""type"": ""textarea"", ""label"": ""Work Description"", ""name"": ""workDescription"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" }
//      ],
//      ""children"": []
//    },
//    {
//      ""id"": ""approvalSection"",
//      ""formCode"": ""FIELD-APPR-001"",
//      ""title"": ""Customer Approval"",
//      ""type"": ""section"",
//      ""fields"": [
//        { ""type"": ""signature"", ""label"": ""Customer Signature"", ""name"": ""customerSignature"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" },
//        { ""type"": ""checkbox"", ""label"": ""I confirm work is completed"", ""name"": ""isConfirmed"", ""isRequired"": true, ""isEnable"": true, ""isVisible"": true, ""readonly"": false, ""regexPattern"": """", ""controlCss"": ""form-control"" }
//      ],
//      ""children"": []
//    }
//  ]
//}";
            //            model.FormControlsJson = @"{
            //  ""fields"": [
            //    {
            //      ""type"": ""text"",
            //      ""label"": ""First Name"",
            //      ""name"": ""first_name_1773504194320"",
            //      ""isRequired"": true,
            //      ""isEnable"": true,
            //      ""isVisible"": true,
            //      ""readonly"": false,
            //      ""regexPattern"": """",
            //      ""controlCss"": ""form-control""
            //    },
            //    {
            //      ""type"": ""text"",
            //      ""label"": ""Middle Name"",
            //      ""name"": ""middle_name_1773504195431"",
            //      ""isRequired"": true,
            //      ""isEnable"": true,
            //      ""isVisible"": true,
            //      ""readonly"": false,
            //      ""regexPattern"": """",
            //      ""controlCss"": ""form-control""
            //    },
            //    {
            //      ""type"": ""text"",
            //      ""label"": ""Last Name"",
            //      ""name"": ""last_name_1773504196599"",
            //      ""isRequired"": true,
            //      ""isEnable"": true,
            //      ""isVisible"": true,
            //      ""readonly"": false,
            //      ""regexPattern"": """",
            //      ""controlCss"": ""form-control""
            //    },
            //    {
            //      ""type"": ""email"",
            //      ""label"": ""Email"",
            //      ""name"": ""email_1773504198943"",
            //      ""isRequired"": true,
            //      ""isEnable"": true,
            //      ""isVisible"": true,
            //      ""readonly"": false,
            //      ""regexPattern"": """",
            //      ""controlCss"": ""form-control""
            //    },
            //    {
            //      ""type"": ""number"",
            //      ""label"": ""Mobile Number"",
            //      ""name"": ""mobile_number_1773504201520"",
            //      ""isRequired"": true,
            //      ""isEnable"": true,
            //      ""isVisible"": true,
            //      ""readonly"": false,
            //      ""regexPattern"": """",
            //      ""controlCss"": ""form-control""
            //    }
            //  ]
            //}";
            //string userEmail = model.UserEmail;

            ////string tableName = "NewFormTest";
            ////string formControlsJson = "";
            ////string userEmail = "sandeep.kulkarni612@gmail.com";

            ////formControlsJson = @"[
            ////                         {""fieldName"":""FirstName"",""dataType"":""TEXT"",""controlType"":""mat-input"",""validationType"":""Text"",""required"":true,""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""LastName"",""dataType"":""TEXT"",""controlType"":""mat-input"",""validationType"":""Text"",""required"":true,""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""Email"",""dataType"":""TEXT"",""controlType"":""mat-input"",""validationType"":""Email"",""required"":true,""lock"":true,""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""MobileNumber"",""dataType"":""TEXT"",""controlType"":""mat-input"",""validationType"":""Mobile"",""required"":true,""lock"":true,""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""Address"",""dataType"":""TEXT"",""controlType"":""textarea"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""Gender"",""dataType"":""BIGINT"",""controlType"":""mat-select"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":""GENDE7808"",""jointColumnName"":""ID"",""dropdownColumn"":""gende_7808_gendertable.gende_7808_gender_type_ca3c155bfefd43a79ca84d5125a907ee""},
            ////                         {""fieldName"":""WebLogin"",""dataType"":""BOOLEAN"",""controlType"":""mat-checkbox"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""MobileLogin"",""dataType"":""BOOLEAN"",""controlType"":""mat-checkbox"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""BillPayment"",""dataType"":""BIGINT"",""controlType"":""mat - radio - button"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":""PAYME2300"",""jointColumnName"":""ID"",""dropdownColumn"":""payme_2300_paymenttable.payme_2300_payment_type_57de3ed3fe844f28a1e67d426582d408""},
            ////                         {""fieldName"":""DateOfBirth"",""dataType"":""DATE"",""controlType"":""date-picker"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""BirthTime"",""dataType"":""TIME"",""controlType"":""time-picker"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""MeetingDateAndTime"",""dataType"":""TIMESTAMP"",""controlType"":""mat-date-picker"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""SecrateFile"",""dataType"":""TEXT"",""controlType"":""file"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""Hobbies"",""dataType"":""TEXT"",""controlType"":""mat - checkbox - list"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":""HOBBI4958"",""jointColumnName"":""ID"",""dropdownColumn"":""hobbi_4958_hobbiestable.hobbi_4958_hobby_type_7498d11cd5a343529e5d5c7373eba6b5""},
            ////                         {""fieldName"":""PhotoIdentityWithNumber"",""dataType"":""TEXT"",""controlType"":""photoWithComment"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""DocumentWithJobPeriod"",""dataType"":""TEXT"",""controlType"":""documentWithExpiration"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""},
            ////                         {""fieldName"":""DocumentWithJobPeriodAndNote"",""dataType"":""TEXT"",""controlType"":""documentWithExpirationAndRemarkNote"",""validationType"":"""",""required"":"""",""lock"":"""",""jointTableName"":null,""jointColumnName"":null,""dropdownColumn"":""""}
            ////]";




            //try
            //{


            //    var fields = System.Text.Json.JsonSerializer.Deserialize<List<Dictionary<string, object>>>(formControlsJson);

            //    /* ---------------- GET USER SCHEMA ---------------- */


            //    List<Dictionary<string, object>> userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", userEmail);

            //    string userSchema = userDetails[0]["UserSchemaName"].ToString();


            //    /* ---------------- CREATE TABLE ---------------- */
            //    string getAllJoinedTables = "";
            //    var columnDefs = new List<string>();
            //    int index = 1;

            //    foreach (var f in fields)
            //    {
            //        string uniqueId = Guid.NewGuid().ToString().Replace("-", "");
            //        string formFieldUniqueName = _pgSqlQueryExecutor.ToSnakeCase(formCode + "_" + f["fieldName"].ToString()) + "_" + uniqueId;
            //        string dataType = MapPgType(f["dataType"].ToString());
            //        columnDefs.Add($@"{formFieldUniqueName} {dataType}");
            //        // Add  update values in dictionary
            //        if(formFieldUniqueName.Length > 63)
            //        {
            //            formFieldUniqueName = formFieldUniqueName.Substring(0, 63);
            //        }
            //        f["formFieldUniqueName"] = formFieldUniqueName;
            //        f["formFieldControlNo"] = index;
            //        f["formFieldGuid"] = uniqueId;
            //        f["positionInForm"] = index;

            //        if (f["validationType"] != null && f["validationType"].ToString() != "")
            //        {
            //            List<Dictionary<string, object>> validationDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("ValidationPatterns", "patternType", f["validationType"].ToString());
            //            f["errorMessage"] = validationDetails[0]["ErrorMessage"].ToString();
            //            f["pattern"] = validationDetails[0]["Pattern"].ToString();
            //        }
            //        else
            //        {
            //            f["errorMessage"] = null;
            //            f["pattern"] = null;
            //        }

            //        f["placeHolder"] = "Enter your " + f["fieldName"];

            //        if (!string.IsNullOrWhiteSpace(f["jointTableName"]?.ToString()))
            //        {
            //            if (!string.IsNullOrEmpty(getAllJoinedTables))
            //                getAllJoinedTables += ", ";

            //            getAllJoinedTables += $"{f["jointTableName"].ToString()}";
            //        }


            //        index++;
            //    }

            //    string uniqueTableName = (extractedCode + "_" + random + "_" + tableName).ToLower();

            //    string createSql = $@"
            //                          CREATE TABLE IF NOT EXISTS {userSchema + "." + uniqueTableName} (
            //                              id BIGSERIAL PRIMARY KEY,
            //                              record_id UUID DEFAULT gen_random_uuid(),
            //                              client_code TEXT,
            //                              form_code TEXT,
            //                              is_active BOOLEAN DEFAULT TRUE,
            //                              is_deleted BOOLEAN DEFAULT FALSE,
            //                              created_by TEXT DEFAULT 'admin',
            //                              created_at TIMESTAMPTZ DEFAULT (NOW() AT TIME ZONE 'UTC'),
            //                              updated_by TEXT,
            //                              updated_at TIMESTAMPTZ ,
            //                              {string.Join(",\n", columnDefs)}
            //                          );";

            //    int rowAffected = await _pgSqlQueryExecutor.ExecuteAsync(createSql);

            //    //await new NpgsqlCommand(createSql, conn, tx).ExecuteNonQueryAsync();

            //    /* ---------------- METADATA INSERTS For Form Fields Information ---------------- */

            //    int totalRowsAffected = 0;
            //    int counter = 1;
            //    int tableFieldLength = 0;

            //    try
            //    {
            //        foreach (var f in fields)
            //        {
            //            string insertFieldInfo = @"
            //                INSERT INTO livegen.form_fields_information
            //                (
            //                    client_form_name, table_name, field_number,form_name,
            //                    field_name, field_data_type, label, place_holder, regx_pattern, error_message,
            //                    control_type, is_required, field_lock,
            //                    record_id, form_code,
            //                    joint_table_name, joint_column_name, load_data_in_dropdown,
            //                    form_field_unique_name, form_field_control_no, form_field_guid, position_in_form, control_css, created_by
            //                )
            //                VALUES
            //                (
            //                    @formName, @tableName, @fieldNo,@formName,
            //                    @fieldName, @dataType, @label, @placeholder, @pattern, @errorMessage,
            //                    @controlType, @isRequired, @fieldLock,
            //                    gen_random_uuid(), @formCode,
            //                    @jointTableName, @jointColumnName, @loadDataInDropdown, 
            //                    @formFieldUniqueName,@formFieldControlNo,@formFieldGuid,@positionInForm,@controlCss,@createdBy
            //                );";

            //            await using var cmd = new NpgsqlCommand(insertFieldInfo, conn, tx);

            //            cmd.Parameters.Add("@formCode", NpgsqlDbType.Text).Value = formCode;
            //            cmd.Parameters.Add("@formName", NpgsqlDbType.Text).Value = uniqueTableName;
            //            cmd.Parameters.Add("@tableName", NpgsqlDbType.Text).Value = uniqueTableName;
            //            cmd.Parameters.Add("@fieldNo", NpgsqlDbType.Integer).Value = counter;

            //            cmd.Parameters.Add("@fieldName", NpgsqlDbType.Text).Value = ToDbValue(f["fieldName"]);
            //            cmd.Parameters.Add("@dataType", NpgsqlDbType.Text).Value = ToDbValue(f["dataType"]);
            //            cmd.Parameters.Add("@label", NpgsqlDbType.Text).Value = ToDbValue(f["fieldName"]);
            //            cmd.Parameters.Add("@controlType", NpgsqlDbType.Text).Value = ToDbValue(f["controlType"]);

            //            if(f["required"].ToString() == "" || f["required"].ToString().ToLower() == "false")
            //            {
            //                cmd.Parameters.Add("@isRequired", NpgsqlDbType.Boolean).Value = false;
            //            }
            //            else
            //            {
            //                cmd.Parameters.Add("@isRequired", NpgsqlDbType.Boolean).Value = true;
            //            }

            //            if (f["lock"].ToString() == "" || f["lock"].ToString().ToLower() == "false")
            //            {
            //                cmd.Parameters.Add("@fieldLock", NpgsqlDbType.Boolean).Value = false;
            //            }
            //            else
            //            {
            //                cmd.Parameters.Add("@fieldLock", NpgsqlDbType.Boolean).Value = true;
            //            }

            //            cmd.Parameters.Add("@errorMessage", NpgsqlDbType.Text).Value = ToDbValue(f["errorMessage"]);
            //            cmd.Parameters.Add("@placeholder", NpgsqlDbType.Text).Value = ToDbValue(f["placeHolder"]);
            //            cmd.Parameters.Add("@pattern", NpgsqlDbType.Text).Value = ToDbValue(f["pattern"]);


            //            cmd.Parameters.Add("@jointTableName", NpgsqlDbType.Text).Value = ToDbValue(f["jointTableName"]);
            //            cmd.Parameters.Add("@jointColumnName", NpgsqlDbType.Text).Value = ToDbValue(f["jointColumnName"]);
            //            cmd.Parameters.Add("@loadDataInDropdown", NpgsqlDbType.Text).Value = ToDbValue(f["dropdownColumn"]);

            //            cmd.Parameters.Add("@formFieldUniqueName", NpgsqlDbType.Text).Value = ToDbValue(f["formFieldUniqueName"]);
            //            cmd.Parameters.Add("@formFieldControlNo", NpgsqlDbType.Integer).Value = ToDbValue(f["formFieldControlNo"]);
            //            cmd.Parameters.Add("@formFieldGuid", NpgsqlDbType.Uuid).Value = new Guid(f["formFieldGuid"].ToString());
            //            cmd.Parameters.Add("@positionInForm", NpgsqlDbType.Integer).Value = counter;

            //            cmd.Parameters.Add("@controlCss", NpgsqlDbType.Text).Value = "block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400 focus:border-indigo-400 focus:bg-indigo-100 hover:border-red-500 transition duration-200 hover:shadow-md hover:bg-red-100";

            //            cmd.Parameters.AddWithValue("@createdBy", NpgsqlDbType.Text, userEmail);

            //            int rows = await cmd.ExecuteNonQueryAsync();

            //            totalRowsAffected += rows;

            //            counter++;
            //        }

            //        // optional: commit here if this method controls the transaction
            //         //await tx.CommitAsync();

            //    }
            //    catch (Exception ex)
            //    {
            //        // optional: rollback
            //        // await tx.RollbackAsync();

            //        //return new
            //        //{
            //        //    Success = false,
            //        //    Error = ex.Message,
            //        //    InnerError = ex.InnerException?.Message
            //        //};
            //        Console.WriteLine("ERROR: " + ex.Message);
            //    }

            //    tableFieldLength = fields.Count;

            //    if (getAllJoinedTables != null)
            //    {
            //        string joinedTables = "" + getAllJoinedTables + "";// "GENDE7808,PAYME2300,HOBBI4958";

            //        await using var conn2 = new NpgsqlConnection(_connectionString);
            //        await conn2.OpenAsync();

            //        await using var tx2 = await conn2.BeginTransactionAsync();

            //        var list = await GetJoinedTableColumnsAsync(joinedTables, conn2, tx2);

            //        await tx2.CommitAsync();

            //        for (int i = 0; i < list.Count; i++) {
            //            var table = list[i];
            //            var f = new Dictionary<string, object>();
            //            f["fieldTableName"] = table["form_name"];
            //            f["formFieldGuid"] = table["form_field_guid"];
            //            f["formFieldUniqueName"] = table["form_field_unique_name"];
            //            f["fieldName"] = table["field_name"];
            //            f["dataType"] = table["field_data_type"];
            //            f["control_type"] = table["control_type"];
            //            f["jointTableName"] = table["form_name"];
            //            f["jointColumnName"] = "";

            //            //f["positionInForm"] = counter;                  

            //            fields.Add(f);
            //        }

            //    }



            try
            {

                string tableName = model.FormName.ToString();               

                //int lastNumber = 1; // from DB
                //int nextNumber = lastNumber + 1;

                string formCode = FormCodeGenerator.GenerateCode(tableName);

                Console.WriteLine(formCode);

                tableName = tableName.Replace(" ", "");

                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();
                await using var tx = await conn.BeginTransactionAsync();

                /* ---------------- GET USER SCHEMA ---------------- */

                List<Dictionary<string, object>> userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", model.UserEmail);

                string userSchema = userDetails[0]["UserSchemaName"].ToString();

                string result = await CreateFormTable(userSchema, formCode, tableName, model.FormControlsJson, conn, tx);

                string originaltableName = result;

                int start = originaltableName.IndexOf('\'') + 1;
                int end = originaltableName.LastIndexOf('\'');

                originaltableName = originaltableName.Substring(start, end - start);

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
                                    form_information,
                                    created_by,
                                    form_json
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
                                    'w-9 h-9 pb-1 flex items-center justify-center bg-green-500 hover:bg-green-600 text-white rounded-full shadow-md text-3xl',
                                    'bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full',
                                    'bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full',
                                    'bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-full',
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
                                    @formName,
                                    @userEmail,
                                    @formJson
                                );";

                await using var cssCmd = new NpgsqlCommand(cssSql, conn, tx);

                cssCmd.Parameters.AddWithValue("@formName", originaltableName ?? "");
                cssCmd.Parameters.AddWithValue("@formCode", formCode);
                cssCmd.Parameters.AddWithValue("@userEmail", model.UserEmail ?? "");
                cssCmd.Parameters.AddWithValue("@userFormName", model.FormName ?? "");

                cssCmd.Parameters.Add("@formJson", NpgsqlTypes.NpgsqlDbType.Jsonb)
                                 .Value = model.FormControlsJson ?? "{}";

                int rowscss = await cssCmd.ExecuteNonQueryAsync();

                JsonDocument doc = JsonDocument.Parse(model.FormControlsJson);

                List<Dictionary<string, object>> fields = new();
                HashSet<string> uniqueColumns = new();

                ExtractFieldDetails(doc.RootElement, fields);

                /* ---------------- METADATA INSERTS For Form Grid Info---------------- */

                int counter = 1;
                //await conn.CloseAsync();

                //await using var conn2 = new NpgsqlConnection(_connectionString);
                //await conn2.OpenAsync();
                //await using var tx2 = await conn2.BeginTransactionAsync();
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
                                                user_form_name,
                                                regex_pattern,
                                                control_type,
                                                field_lock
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
                                                @formName,
                                                @regexpattern,
                                                @controlType,
                                                @fieldLock
                                            );
                                          ";

                        await using var cmd = new NpgsqlCommand(sql, conn, tx);

      

                        cmd.Parameters.AddWithValue("@formName", NpgsqlDbType.Text, originaltableName);
                        cmd.Parameters.AddWithValue("@formCode", NpgsqlDbType.Text, formCode);

                        cmd.Parameters.AddWithValue("@user_form_name", NpgsqlDbType.Text, tableName);
                        cmd.Parameters.AddWithValue("@primaryTableName", NpgsqlDbType.Text, originaltableName);
                        cmd.Parameters.AddWithValue("@primaryFieldName", NpgsqlDbType.Text, f["name"]);
                        cmd.Parameters.AddWithValue("@jointTableName", NpgsqlDbType.Text, f["name"]);
                        cmd.Parameters.AddWithValue("@jointColumnName", NpgsqlDbType.Text, f["name"]);

                        cmd.Parameters.AddWithValue("@fieldNumber", NpgsqlDbType.Integer, counter);

                        //if (counter > tableFieldLength)
                        //{
                        //    cmd.Parameters.AddWithValue("@fieldTableName", NpgsqlDbType.Text, ToDbValue(f["fieldTableName"]));
                        //}
                        //else
                        //{
                            cmd.Parameters.AddWithValue("@fieldTableName", NpgsqlDbType.Text, originaltableName);
                        //}

                        //cmd.Parameters.AddWithValue("@fieldTableName", NpgsqlDbType.Text, ToDbValue(f["jointTableName"]) != null && ToDbValue(f["jointTableName"]) != "" ? ToDbValue(f["jointTableName"]) : uniqueTableName);
                        cmd.Parameters.AddWithValue("@fieldName", NpgsqlDbType.Text, f["name"]);
                        cmd.Parameters.AddWithValue("@dataType", NpgsqlDbType.Text, DetectPostgresType(f));
                        cmd.Parameters.AddWithValue("@gridLabel", NpgsqlDbType.Text, f["label"]);
                        cmd.Parameters.AddWithValue("@regexpattern", NpgsqlDbType.Text, f["regexPattern"]);
                        cmd.Parameters.AddWithValue("@controlType", NpgsqlDbType.Text, f["type"]);
                        cmd.Parameters.AddWithValue("@fieldLock", NpgsqlDbType.Boolean, f["fieldLock"]);
                        cmd.Parameters.AddWithValue("@inGridView", NpgsqlDbType.Boolean, true);
                        cmd.Parameters.AddWithValue("@gridPosition", NpgsqlDbType.Integer, counter);

                        cmd.Parameters.AddWithValue("@userEmail", NpgsqlDbType.Text, model.UserEmail);

                        cmd.Parameters.AddWithValue("@formFieldUniqueName", NpgsqlDbType.Text, f["name"]);
                        cmd.Parameters.AddWithValue("@formFieldControlNo", NpgsqlDbType.Integer, counter);
                        cmd.Parameters.AddWithValue("@formFieldGuid", NpgsqlDbType.Uuid, Guid.NewGuid());

                        cmd.Parameters.AddWithValue("@createdBy", NpgsqlDbType.Text, model.UserEmail);

                       await cmd.ExecuteNonQueryAsync();
                        counter++;
                    }


                    if (result.StartsWith("Success"))
                        await tx.CommitAsync();
                    else
                        await tx.RollbackAsync();
                }
                catch (Exception ex)
                {
                    await tx.RollbackAsync();
                    throw;
                }            

                return $"Success : Table {tableName} created successfully.";

            }
            catch (Exception ex)
            {
                //await tx.RollbackAsync();
                return "Error : " + ex.Message;
            }
        }
        public static async Task<string> CreateFormTable(string userSchema,string formCode, string formName, string formControlsJson, NpgsqlConnection conn, NpgsqlTransaction tx)
        {
            try
            {
                JsonDocument doc = JsonDocument.Parse(formControlsJson);

                List<Dictionary<string, object>> fields = new();
                HashSet<string> uniqueColumns = new();

                ExtractFields(doc.RootElement, fields);

                string tableName = "form_data_" + formCode.ToLower().Replace("-", "_") + "_" + formName;

                string sql = @$"CREATE TABLE IF NOT EXISTS {userSchema}.{tableName} (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

                                item_level TEXT,
                                parent_level TEXT,
                                task_level TEXT,
                                
                                client_id INTEGER,
                                client_code TEXT,
                                
                                form_name TEXT,
                                form_code TEXT,
                                form_version TEXT,
                                
                                user_email TEXT,
                                user_first_name TEXT,
                                user_last_name TEXT,
                                
                                latitude NUMERIC(10, 6),
                                longitude NUMERIC(10,6),
                                
                                request_start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                                process_time BIGINT,
                                request_complete_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                                
                                record_id UUID DEFAULT gen_random_uuid() UNIQUE,

                                json_data JSONB,
                                
                                is_active BOOLEAN DEFAULT TRUE,
                                is_delete BOOLEAN DEFAULT FALSE,
                                
                                created_by TEXT,
                                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                                
                                updated_by TEXT,
                                updated_date TIMESTAMP
                                ";

                foreach (var field in fields)
                {
                    if (!field.ContainsKey("name"))
                        continue;

                    string columnName = field["name"]
                        .ToString()
                        .Replace(" ", "_")
                        .ToLower();

                    if (uniqueColumns.Contains(columnName))
                        continue;

                    uniqueColumns.Add(columnName);

                    string columnType = DetectPostgresType(field);

                    sql += $", {columnName} {columnType}";
                }

                // sql += ", created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP, created_by TEXT, updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_by TEXT";

                sql += ")";

                await using var cmd = new NpgsqlCommand(sql, conn, tx);
                await cmd.ExecuteNonQueryAsync();

                return $"Success: Table '{tableName}' created successfully.";
            }
            catch (Exception ex)
            {
                return $"Error: {ex.Message}";
            }
        }

        private static void ExtractFields(JsonElement element, List<Dictionary<string, object>> fields)
        {
            if (element.TryGetProperty("fields", out JsonElement fieldArray))
            {
                foreach (var field in fieldArray.EnumerateArray())
                {
                    string typeValue = field.TryGetProperty("type", out JsonElement typeEl)
                        ? typeEl.GetString() ?? ""
                        : "";

                    // Container fields (section / repeater) are not DB columns — recurse into them
                    if (string.Equals(typeValue, "section", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(typeValue, "repeater", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(typeValue, "container", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(typeValue, "repeatable-section", StringComparison.OrdinalIgnoreCase))
                    {
                        ExtractFields(field, fields);
                        continue;
                    }

                    Dictionary<string, object> dict = new();

                    if (field.TryGetProperty("name", out JsonElement name))
                        dict["name"] = name.GetString();

                    if (field.TryGetProperty("type", out JsonElement type))
                        dict["type"] = type.GetString();

                    fields.Add(dict);

                    if (string.Equals(typeValue, "currency", StringComparison.OrdinalIgnoreCase))
                    {
                        AddCurrencyPricingFields(fields, nameValue: dict.GetValueOrDefault("name")?.ToString() ?? string.Empty);
                    }
                }
            }

            if (element.TryGetProperty("children", out JsonElement children))
            {
                foreach (var child in children.EnumerateArray())
                {
                    ExtractFields(child, fields);
                }
            }
        }

        private static void ExtractFieldDetails(JsonElement element, List<Dictionary<string, object>> fields)
        {
            if (element.TryGetProperty("fields", out JsonElement fieldArray))
            {
                foreach (var field in fieldArray.EnumerateArray())
                {
                    Dictionary<string, object> dict = new();

                    // Name (required for pushing)
                    string nameValue = field.TryGetProperty("name", out JsonElement name)
                        ? name.GetString() ?? ""
                        : "";

                    // Optional fields with default values
                    string typeValue = field.TryGetProperty("type", out JsonElement type)
                        ? type.GetString() ?? ""
                        : "";

                    // Skip section/repeater/container fields — they are layout containers,
                    // not data columns, and must not appear in the grid.
                    // Recurse into them so their child leaf fields are captured.
                    if (string.Equals(typeValue, "section", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(typeValue, "repeater", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(typeValue, "container", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(typeValue, "repeatable-section", StringComparison.OrdinalIgnoreCase))
                    {
                        ExtractFieldDetails(field, fields);
                        continue;
                    }

                    if (string.Equals(typeValue, "currency", StringComparison.OrdinalIgnoreCase))
                    {
                        AddCurrencyPricingFields(fields, nameValue, dict);
                    }

                    dict["name"] = nameValue;
                    dict["type"] = typeValue;

                    dict["label"] = field.TryGetProperty("label", out JsonElement label)
                        ? label.GetString() ?? nameValue
                        : nameValue; // fallback to name

                    dict["regexPattern"] = field.TryGetProperty("regexPattern", out JsonElement regexPattern)
                        ? regexPattern.GetString() ?? ""
                        : "";

                    dict["fieldLock"] = field.TryGetProperty("fieldLock", out JsonElement fieldLock)
                       ? fieldLock.GetBoolean()
                       : false;

                    fields.Add(dict);
                }
            }

            if (element.TryGetProperty("children", out JsonElement children))
            {
                foreach (var child in children.EnumerateArray())
                {
                    ExtractFieldDetails(child, fields);
                }
            }
        }

        private static void AddCurrencyPricingFields(List<Dictionary<string, object>> fields, string nameValue, Dictionary<string, object>? sourceField = null)
        {
            if (string.IsNullOrWhiteSpace(nameValue))
                return;

            var pricingFields = new[]
            {
                (Suffix: "_initial_price", Label: "Initial Price"),
                (Suffix: "_profit_percent", Label: "Profit (%)"),
                (Suffix: "_selling_price", Label: "Selling Price"),
                (Suffix: "_gst_percent", Label: "GST (%)"),
                (Suffix: "_total", Label: "Total"),
                (Suffix: "_discount_percent", Label: "Discount (%)")
            };

            foreach (var pricingField in pricingFields)
            {
                fields.Add(new Dictionary<string, object>
                {
                    ["name"] = nameValue + pricingField.Suffix,
                    ["type"] = "currency",
                    ["label"] = pricingField.Label,
                    ["regexPattern"] = sourceField?.GetValueOrDefault("regexPattern") ?? string.Empty,
                    ["fieldLock"] = sourceField?.GetValueOrDefault("fieldLock") ?? false
                });
            }
        }

        private static string DetectPostgresType(Dictionary<string, object> field)
        {
            if (!field.ContainsKey("type"))
                return "TEXT";

            string type = field["type"].ToString().ToLower();

            return type switch
            {
                "number" => "NUMERIC",
                "date" => "DATE",
                "time" => "TIME",
                "datetime" => "TIMESTAMP",
                "checkbox" => "BOOLEAN",
                "toggle" => "BOOLEAN",
                "range" => "NUMERIC",
                "gps" => "TEXT",
                "file" => "TEXT",
                "email" => "TEXT",
                "tel" => "TEXT",
                "password" => "TEXT",
                "textarea" => "TEXT",
                "radio" => "TEXT",
                "multiselect" => "TEXT",
                "signature" => "TEXT",
                // ─── Input controls ────────────────────────────
                "colorpicker" => "TEXT",
                "currency" => "NUMERIC",
                "otp" => "TEXT",
                "duration" => "TEXT",
                "daterange" => "TEXT",
                "tags" => "TEXT",
                // ─── Selection controls ─────────────────────────
                "rating" => "INTEGER",
                "buttongroup" => "TEXT",
                "cardselect" => "TEXT",
                "autocomplete" => "TEXT",
                "cascadeselect" => "TEXT",
                // ─── Smart / computed controls ──────────────────
                "formula" => "TEXT",
                "counter" => "TEXT",
                "qrcodedisplay" => "TEXT",
                // ─── Layout / display controls ──────────────────
                "heading" => "TEXT",
                "statusbadge" => "TEXT",
                "matrix" => "TEXT",
                "progressbar" => "TEXT",
                // ─── Media controls ─────────────────────────────
                "voiceinput" => "TEXT",
                "barcodescanner" => "TEXT",
                "webcamphoto" => "TEXT",
                "imageannotation" => "TEXT",
                _ => "TEXT"
            };
        }

        private static string QuoteIdentifier(string identifier)
        {
            return "\'" + (identifier ?? string.Empty).Replace("\'", "\'\'") + "\'";
        }

        private static string NormalizeColumnName(string name)
        {
            return (name ?? string.Empty).Trim().Replace(" ", "_").ToLower();
        }

        public async Task<string> UpdateFormAsync(UpdateForm model)
        {
            model.UserEmail = _headerTokenValidationService.GetUserEmail();

            if (string.IsNullOrWhiteSpace(model.FormCode))
                return "Error : FormCode is required.";

            if (string.IsNullOrWhiteSpace(model.FormControlsJson))
                return "Error : FormControlsJson is required.";

            if (string.IsNullOrWhiteSpace(model.UserEmail))
                return "Error : UserEmail is required.";

            try
            {
                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();
                await using var tx = await conn.BeginTransactionAsync();

                try
                {
                    /* ---------- 1. Update form_css ---------- */
                    string updateCssSql = @"
                        UPDATE livegen.form_css
                        SET form_json        = @formJson,
                            client_form_name = @formName,
                            updated_date     = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
                        WHERE form_code = @formCode;";

                    await using var cssCmd = new NpgsqlCommand(updateCssSql, conn, tx);
                    cssCmd.Parameters.Add("@formJson", NpgsqlTypes.NpgsqlDbType.Jsonb).Value = model.FormControlsJson;
                    cssCmd.Parameters.AddWithValue("@formName", model.FormName ?? "");
                    cssCmd.Parameters.AddWithValue("@formCode", model.FormCode);
                    int cssRows = await cssCmd.ExecuteNonQueryAsync();

                    if (cssRows == 0)
                    {
                        await tx.RollbackAsync();
                        return $"Error : No form found with FormCode '{model.FormCode}'.";
                    }

                    /* ---------- 2. Get existing table name ---------- */
                    string getTableSql = @"SELECT form_name FROM livegen.form_css WHERE form_code = @formCode LIMIT 1;";
                    await using var tableCmd = new NpgsqlCommand(getTableSql, conn, tx);
                    tableCmd.Parameters.AddWithValue("@formCode", model.FormCode);
                    var tableNameObj = await tableCmd.ExecuteScalarAsync();
                    string tableName = tableNameObj?.ToString() ?? "";

                    if (string.IsNullOrWhiteSpace(tableName))
                    {
                        await tx.RollbackAsync();
                        return $"Error : No table mapping found for FormCode '{model.FormCode}'.";
                    }

                    /* ---------- 3. Resolve user schema ---------- */
                    List<Dictionary<string, object>> userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", model.UserEmail ?? "");

                    string userSchema = userDetails.Count > 0 && userDetails[0].ContainsKey("UserSchemaName")
                        ? userDetails[0]["UserSchemaName"]?.ToString() ?? ""
                        : "";

                    if (string.IsNullOrWhiteSpace(userSchema))
                    {
                        await tx.RollbackAsync();
                        return $"Error : User schema not found for '{model.UserEmail}'.";
                    }

                    string ensureJsonDataColumnSql = $@"
                        ALTER TABLE {userSchema}.{tableName}
                        ADD COLUMN IF NOT EXISTS json_data JSONB;";

                    await using (var ensureJsonDataColumnCmd = new NpgsqlCommand(ensureJsonDataColumnSql, conn, tx))
                    {
                        await ensureJsonDataColumnCmd.ExecuteNonQueryAsync();
                    }

                    JsonDocument doc = JsonDocument.Parse(model.FormControlsJson);
                    List<Dictionary<string, object>> fields = new();
                    ExtractFieldDetails(doc.RootElement, fields);

                    /* ---------- 4.1 Remove deleted controls from table + grid metadata ---------- */
                    HashSet<string> incomingFieldNames = new(StringComparer.OrdinalIgnoreCase);
                    foreach (var f in fields)
                    {
                        string rawName = f.ContainsKey("name") ? (f["name"]?.ToString() ?? string.Empty) : string.Empty;
                        if (!string.IsNullOrWhiteSpace(rawName))
                            incomingFieldNames.Add(rawName.Trim());
                    }

                    List<string> existingFieldNames = new();
                    string existingFieldSql = @"
                        SELECT form_field_unique_name
                        FROM livegen.form_grid_table_info
                        WHERE form_code = @formCode;";

                    await using (var existingFieldCmd = new NpgsqlCommand(existingFieldSql, conn, tx))
                    {
                        existingFieldCmd.Parameters.AddWithValue("@formCode", NpgsqlTypes.NpgsqlDbType.Text, model.FormCode);
                        await using var reader = await existingFieldCmd.ExecuteReaderAsync();

                        while (await reader.ReadAsync())
                        {
                            if (!reader.IsDBNull(0))
                            {
                                string existingField = reader.GetString(0);
                                if (!string.IsNullOrWhiteSpace(existingField))
                                    existingFieldNames.Add(existingField);
                            }
                        }
                    }

                    foreach (string existingField in existingFieldNames)
                    {
                        if (incomingFieldNames.Contains(existingField.Trim()))
                            continue;

                        string dropColumnSql = $@"
                            ALTER TABLE {userSchema}.{tableName}
                            DROP COLUMN IF EXISTS {NormalizeColumnName(existingField)};";

                        await using (var dropCmd = new NpgsqlCommand(dropColumnSql, conn, tx))
                        {
                            await dropCmd.ExecuteNonQueryAsync();
                        }

                        string deleteRemovedGridSql = @"
                            DELETE FROM livegen.form_grid_table_info
                            WHERE form_code = @formCode
                              AND form_field_unique_name = @fieldName;";

                        await using (var deleteGridCmd = new NpgsqlCommand(deleteRemovedGridSql, conn, tx))
                        {
                            deleteGridCmd.Parameters.AddWithValue("@formCode", NpgsqlTypes.NpgsqlDbType.Text, model.FormCode);
                            deleteGridCmd.Parameters.AddWithValue("@fieldName", NpgsqlTypes.NpgsqlDbType.Text, existingField);
                            await deleteGridCmd.ExecuteNonQueryAsync();
                        }

                        string deleteDocumentTableDataSql = @"
                            DELETE FROM livegen.form_document_details
                            WHERE form_code = @formCode
                              AND file_upload_column_name = @fieldName;";

                        await using (var deleteGridCmd = new NpgsqlCommand(deleteDocumentTableDataSql, conn, tx))
                        {
                            deleteGridCmd.Parameters.AddWithValue("@formCode", NpgsqlTypes.NpgsqlDbType.Text, model.FormCode);
                            deleteGridCmd.Parameters.AddWithValue("@fieldName", NpgsqlTypes.NpgsqlDbType.Text, existingField);
                            await deleteGridCmd.ExecuteNonQueryAsync();
                        }

                        string deleteCheckBoxTableDataSql = @"
                            DELETE FROM livegen.check_box_list_data
                            WHERE form_code = @formCode
                              AND checkbox_list_column_name = @fieldName;";

                        await using (var deleteGridCmd = new NpgsqlCommand(deleteCheckBoxTableDataSql, conn, tx))
                        {
                            deleteGridCmd.Parameters.AddWithValue("@formCode", NpgsqlTypes.NpgsqlDbType.Text, model.FormCode);
                            deleteGridCmd.Parameters.AddWithValue("@fieldName", NpgsqlTypes.NpgsqlDbType.Text, existingField);
                            await deleteGridCmd.ExecuteNonQueryAsync();
                        }
                    }

                    /* ---------- 4.2 ALTER TABLE (add only missing columns) ---------- */
                    HashSet<string> processedColumns = new();

                    foreach (var f in fields)
                    {
                        string rawName = f.ContainsKey("name") ? (f["name"]?.ToString() ?? string.Empty) : string.Empty;
                        if (string.IsNullOrWhiteSpace(rawName))
                            continue;

                        string columnName = NormalizeColumnName(rawName);

                        if (!processedColumns.Add(columnName))
                            continue;

                        string columnType = DetectPostgresType(f);

                        string alterSql = $@"
                            ALTER TABLE {userSchema}.{tableName}
                            ADD COLUMN IF NOT EXISTS {columnName} {columnType};";

                        await using var alterCmd = new NpgsqlCommand(alterSql, conn, tx);
                        await alterCmd.ExecuteNonQueryAsync();

                        // If the column already existed with a different numeric type (e.g. formula/counter/
                        // progressbar were previously NUMERIC/INTEGER), cast it to the correct TEXT type
                        // so that text expressions can be stored without a type mismatch error.
                        if (columnType == "TEXT")
                        {
                            string fixTypeSql = $@"
                                DO $$
                                BEGIN
                                    IF EXISTS (
                                        SELECT 1 FROM information_schema.columns
                                        WHERE table_schema = '{userSchema}'
                                          AND table_name   = '{tableName}'
                                          AND column_name  = '{columnName}'
                                          AND data_type   IN ('numeric', 'integer', 'bigint', 'real', 'double precision')
                                    ) THEN
                                        EXECUTE 'ALTER TABLE {userSchema}.{tableName} ALTER COLUMN {columnName} TYPE TEXT USING {columnName}::TEXT';
                                    END IF;
                                END;
                                $$;";

                            await using var fixTypeCmd = new NpgsqlCommand(fixTypeSql, conn, tx);
                            await fixTypeCmd.ExecuteNonQueryAsync();
                        }
                    }

                    /* ---------- 5. Upsert form_grid_table_info without deleting existing rows ---------- */
                    int counter = 1;
                    foreach (var f in fields)
                    {
                        string rawName = f.ContainsKey("name") ? (f["name"]?.ToString() ?? string.Empty) : string.Empty;
                        if (string.IsNullOrWhiteSpace(rawName))
                            continue;

                        string checkExistsSql = @"
                            SELECT 1
                            FROM livegen.form_grid_table_info
                            WHERE form_code = @formCode
                              AND form_field_unique_name = @fieldName
                            LIMIT 1;";

                        await using var checkCmd = new NpgsqlCommand(checkExistsSql, conn, tx);
                        checkCmd.Parameters.AddWithValue("@formCode", NpgsqlTypes.NpgsqlDbType.Text, model.FormCode);
                        checkCmd.Parameters.AddWithValue("@fieldName", NpgsqlTypes.NpgsqlDbType.Text, rawName);

                        var existsObj = await checkCmd.ExecuteScalarAsync();
                        bool exists = existsObj != null;

                        if (exists)
                        {
                            string updateGridSql = @"
                                UPDATE livegen.form_grid_table_info
                                SET data_type          = @dataType,
                                    regex_pattern      = @regexPattern,
                                    control_type       = @controlType,
                                    field_number       = @fieldNumber,
                                    grid_position      = @gridPosition,
                                    primary_table_name = @primaryTableName,
                                    field_table_name   = @fieldTableName,
                                    user_email         = @userEmail,
                                    created_by         = @createdBy,
                                    user_form_name     = @formName,
                                    field_lock         = @fieldLock
                                WHERE form_code = @formCode
                                  AND field_name = @fieldName;";

                            await using var updateGridCmd = new NpgsqlCommand(updateGridSql, conn, tx);
                            updateGridCmd.Parameters.AddWithValue("@formCode", NpgsqlTypes.NpgsqlDbType.Text, model.FormCode);
                            updateGridCmd.Parameters.AddWithValue("@fieldName", NpgsqlTypes.NpgsqlDbType.Text, rawName.ToString().ToLower());
                            updateGridCmd.Parameters.AddWithValue("@dataType", NpgsqlTypes.NpgsqlDbType.Text, DetectPostgresType(f));
                            updateGridCmd.Parameters.AddWithValue("@regexPattern", NpgsqlTypes.NpgsqlDbType.Text, f["regexPattern"]);
                            updateGridCmd.Parameters.AddWithValue("@controlType", NpgsqlTypes.NpgsqlDbType.Text, f["type"]);
                            updateGridCmd.Parameters.AddWithValue("@fieldNumber", NpgsqlTypes.NpgsqlDbType.Integer, counter);
                            updateGridCmd.Parameters.AddWithValue("@gridPosition", NpgsqlTypes.NpgsqlDbType.Integer, counter);
                            updateGridCmd.Parameters.AddWithValue("@primaryTableName", NpgsqlTypes.NpgsqlDbType.Text, tableName.ToString().ToLower());
                            updateGridCmd.Parameters.AddWithValue("@fieldTableName", NpgsqlTypes.NpgsqlDbType.Text, tableName.ToString().ToLower());
                            updateGridCmd.Parameters.AddWithValue("@userEmail", NpgsqlTypes.NpgsqlDbType.Text, model.UserEmail ?? "");
                            updateGridCmd.Parameters.AddWithValue("@createdBy", NpgsqlTypes.NpgsqlDbType.Text, model.UserEmail ?? "");
                            updateGridCmd.Parameters.AddWithValue("@formName", NpgsqlTypes.NpgsqlDbType.Text, model.FormName ?? "");
                            updateGridCmd.Parameters.AddWithValue("@fieldLock", NpgsqlTypes.NpgsqlDbType.Boolean, f["fieldLock"]);

                            await updateGridCmd.ExecuteNonQueryAsync();
                            counter++;
                            continue;
                        }

                        string insertGridSql = @"
                            INSERT INTO livegen.form_grid_table_info
                            (
                                form_name, form_code, user_email,
                                primary_table_name, primary_field_name,
                                field_number, field_table_name, field_name,
                                data_type, grid_label, in_grid_view, grid_position,
                                joint_table_name, joint_column_name,
                                form_field_unique_name, form_field_control_no, form_field_guid,
                                created_by, user_form_name, regex_pattern, control_type, field_lock
                            )
                            VALUES
                            (
                                @formName, @formCode, @userEmail,
                                @primaryTableName, @primaryFieldName,
                                @fieldNumber, @fieldTableName, @fieldName,
                                @dataType, @gridLabel, @inGridView, @gridPosition,
                                @jointTableName, @jointColumnName,
                                @formFieldUniqueName, @formFieldControlNo, @formFieldGuid,
                                @createdBy, @formName, @regexPattern, @controlType, @fieldLock
                            );";

                        await using var gridCmd = new NpgsqlCommand(insertGridSql, conn, tx);
                        gridCmd.Parameters.AddWithValue("@formName",            NpgsqlTypes.NpgsqlDbType.Text,    tableName.ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@formCode",            NpgsqlTypes.NpgsqlDbType.Text,    model.FormCode);
                        gridCmd.Parameters.AddWithValue("@userEmail",           NpgsqlTypes.NpgsqlDbType.Text,    model.UserEmail ?? "");
                        gridCmd.Parameters.AddWithValue("@primaryTableName",    NpgsqlTypes.NpgsqlDbType.Text,    tableName.ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@primaryFieldName",    NpgsqlTypes.NpgsqlDbType.Text,    rawName.ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@fieldNumber",         NpgsqlTypes.NpgsqlDbType.Integer, counter);
                        gridCmd.Parameters.AddWithValue("@fieldTableName",      NpgsqlTypes.NpgsqlDbType.Text,    tableName.ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@fieldName",           NpgsqlTypes.NpgsqlDbType.Text,    rawName.ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@dataType",            NpgsqlTypes.NpgsqlDbType.Text,    DetectPostgresType(f));
                        gridCmd.Parameters.AddWithValue("@gridLabel",           NpgsqlTypes.NpgsqlDbType.Text,    f["label"]);
                        gridCmd.Parameters.AddWithValue("@regexPattern",        NpgsqlTypes.NpgsqlDbType.Text,    f["regexPattern"]);
                        gridCmd.Parameters.AddWithValue("@controlType",         NpgsqlTypes.NpgsqlDbType.Text,    f["type"].ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@inGridView",          NpgsqlTypes.NpgsqlDbType.Boolean, true);
                        gridCmd.Parameters.AddWithValue("@gridPosition",        NpgsqlTypes.NpgsqlDbType.Integer, counter);
                        gridCmd.Parameters.AddWithValue("@jointTableName",      NpgsqlTypes.NpgsqlDbType.Text,    rawName.ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@jointColumnName",     NpgsqlTypes.NpgsqlDbType.Text,    rawName.ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@formFieldUniqueName", NpgsqlTypes.NpgsqlDbType.Text,    rawName.ToString().ToLower());
                        gridCmd.Parameters.AddWithValue("@formFieldControlNo",  NpgsqlTypes.NpgsqlDbType.Integer, counter);
                        gridCmd.Parameters.AddWithValue("@formFieldGuid",       NpgsqlTypes.NpgsqlDbType.Uuid,    Guid.NewGuid());
                        gridCmd.Parameters.AddWithValue("@createdBy",           NpgsqlTypes.NpgsqlDbType.Text,    model.UserEmail ?? "");
                        gridCmd.Parameters.AddWithValue("@fieldLock",           NpgsqlTypes.NpgsqlDbType.Boolean, f["fieldLock"]);

                        await gridCmd.ExecuteNonQueryAsync();
                        counter++;
                    }

                    await tx.CommitAsync();
                    return $"Success : Form '{model.FormCode}' updated successfully.";
                }
                catch (Exception ex)
                {
                    await tx.RollbackAsync();
                    return "Error : " + ex.Message;
                }
            }
            catch (Exception ex)
            {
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

        public async Task<string> DeleteFormAsync(CreateForm model)
        {
            try
            {
                string sql = @"
                                  UPDATE livegen.form_css 
                                  SET is_active = false, is_delete = true  
                                  WHERE form_code = @formCode;
                              
                                  UPDATE livegen.form_grid_table_info 
                                  SET is_active = false, is_delete = true  
                                  WHERE form_code = @formCode;
                              
                                  UPDATE livegen.form_document_details 
                                  SET is_active = false, is_delete = true  
                                  WHERE form_code = @formCode;
                              
                                  UPDATE livegen.check_box_list_data 
                                  SET is_active = false, is_delete = true  
                                  WHERE form_code = @formCode;
                              ";

                await _pgSqlQueryExecutor.QueryListAsync(sql,new NpgsqlParameter("@formCode", model.FormCode));

                return "Deleted Successfully";
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in DeleteTableAsync: {ex.Message}");
                throw;
            }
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
        }

        public async Task<List<Dictionary<string, object>>> GetAllFormControlsAsync()
        {
            try
            {
                string sql = @" SELECT control_type, control_value, icon, group_name FROM livegen.form_controls WHERE web = true ORDER BY id ASC ";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql);
                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }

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
        }
    }

}
