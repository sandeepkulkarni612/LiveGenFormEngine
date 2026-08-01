using DocumentFormat.OpenXml.Drawing.Charts;
using DocumentFormat.OpenXml.Wordprocessing;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Services;
using Npgsql;
using NpgsqlTypes;
using System.Diagnostics;
using System.Globalization;

namespace LiveGenFormEngineServer.Repository
{
    public class EmailRepository
    {
        private readonly string _connectionString;
        private readonly PgSqlQueryExecutor _repo;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;

        public EmailRepository(SqlConnectionService sqlConnectionService, PgSqlQueryExecutor repo, IHeaderTokenValidationService headerTokenValidationService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _repo = repo;
            _headerTokenValidationService = headerTokenValidationService;
        }

        public async Task<List<Dictionary<string, object>>> GetEmailsAsync()
        {
            try
            {
                string userEmail = _headerTokenValidationService.GetUserEmail();
                string sql = @"SELECT * FROM livegen.email_jobs WHERE is_delete = false AND created_by = @userEmail ORDER BY id DESC;";
                return await _repo.QueryListAsync(sql, new NpgsqlParameter("@userEmail", userEmail));
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetEmailsAsync: {ex.Message}");
                throw;
            }
        }

        public async Task<Dictionary<string, object>?> GetEmailByIdAsync(string recordId)
        {
            try
            {
                string sql = @"SELECT * FROM livegen.email_jobs WHERE record_id = @recordId AND is_delete = false LIMIT 1;";
                var list = await _repo.QueryListAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));
                return list.FirstOrDefault();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetEmailByIdAsync: {ex.Message}");
                throw;
            }
        }

        public async Task<string> InsertEmailAsync(Dictionary<string, object> data)
        {
            try
            {
                //  request_start_time,            process_time,                    request_complete_time,    scheduled_time,  
                //@requestStartTime,                    @processTime,                    @requestCompleteTime, @scheduledTime,
                string insertEmailJob = @"
                INSERT INTO livegen.email_jobs
                (
                    client_id, client_code, form_name, form_code,         
                    is_active, is_delete, created_by, record_id_for_table_join,
                    from_email, to_email, email_subject, email_body, email_to_status,
                    retry_count, email_cc, email_bcc, email_type
                )
                VALUES
                (
                    @clientId, @clientCode, @formName, @formCode,
                    true, false, @createdBy, @recordIdForTableJoin,
                    @fromEmail, @toEmail, @emailSubject, @emailBody, 'New',
                    1, @emailCc, @emailBcc, @emailType
                ) RETURNING id;
            ";

                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(insertEmailJob, conn);

                cmd.Parameters.Add("@clientId", NpgsqlDbType.Integer).Value = 1001;
                cmd.Parameters.Add("@clientCode", NpgsqlDbType.Text).Value = "SAND";

                AddParameter(cmd, "@formName", NpgsqlDbType.Text, data, "FormName");
                AddParameter(cmd, "@formCode", NpgsqlDbType.Text, data, "FormCode");

                //cmd.Parameters.Add("@requestStartTime", NpgsqlDbType.Timestamp).Value = requestStartTime;
                //cmd.Parameters.Add("@processTime", NpgsqlDbType.Bigint).Value = processTime;
                //cmd.Parameters.Add("@requestCompleteTime", NpgsqlDbType.Timestamp).Value = requestCompleteTime;

                AddParameter(cmd, "@createdBy", NpgsqlDbType.Text, data, "UserEmail");
                AddParameter(cmd, "@fromEmail", NpgsqlDbType.Text, data, "UserEmail");
                AddParameter(cmd, "@toEmail", NpgsqlDbType.Text, data, "ToEmail");
                AddParameter(cmd, "@emailSubject", NpgsqlDbType.Text, data, "Subject");
                AddParameter(cmd, "@emailBody", NpgsqlDbType.Text, data, "Body");

                AddParameter(cmd, "@recordIdForTableJoin", NpgsqlDbType.Uuid, data, "RecordIdForTableJoin");
                AddParameter(cmd, "@emailCc", NpgsqlDbType.Text, data, "EmailCC");
                AddParameter(cmd, "@emailBcc", NpgsqlDbType.Text, data, "EmailBCC");

                AddParameter(cmd, "@emailType", NpgsqlDbType.Text, data, "EmailType");

                int rows = await cmd.ExecuteNonQueryAsync();

                return rows > 0 ? "Success: Email job inserted successfully" : "Error: Failed to insert email job";
                //return await _repo.DynamicInsertAsync("livegen", "email_jobs", data);
            }
            catch (Exception ex)
            {
                return ex.Message;
            }
        }

        public async Task<int> UpdateEmailAsync(Dictionary<string, object> data)
        {
            //_repo.ApplyCommonDefaults(data, false);
            return await _repo.DynamicUpdateAsync("livegen", "email_jobs", data);
        }

        public async Task<int> DeleteEmailAsync(string recordId)
        {
            try
            {
                string sql = @"UPDATE livegen.email_jobs SET is_delete = true, updated_date = CURRENT_TIMESTAMP, updated_by = 'system' WHERE record_id = @recordId;";
                return await _repo.ExecuteAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in DeleteEmailAsync: {ex.Message}");
                throw;
            }
        }

        private void AddParameter(NpgsqlCommand cmd,  string paramName,  NpgsqlDbType dbType,  Dictionary<string, object> data,  string key)
        {
            object value = DBNull.Value;

            if (data.ContainsKey(key) && data[key] != null)
            {
                string input = data[key].ToString();

                switch (dbType)
                {
                    // UUID
                    case NpgsqlDbType.Uuid:
                        if (Guid.TryParse(input, out Guid guidVal))
                            value = guidVal;
                        break;

                    // INTEGER TYPES
                    case NpgsqlDbType.Smallint:
                        if (short.TryParse(input, out short shortVal))
                            value = shortVal;
                        break;

                    case NpgsqlDbType.Integer:
                        if (int.TryParse(input, out int intVal))
                            value = intVal;
                        break;

                    case NpgsqlDbType.Bigint:
                        if (long.TryParse(input, out long longVal))
                            value = longVal;
                        break;

                    // DECIMAL / NUMERIC
                    case NpgsqlDbType.Numeric:
                    case NpgsqlDbType.Real:
                    case NpgsqlDbType.Double:
                        if (decimal.TryParse(input, out decimal decVal))
                            value = decVal;
                        break;

                    // BOOLEAN
                    case NpgsqlDbType.Boolean:
                        if (bool.TryParse(input, out bool boolVal))
                            value = boolVal;
                        break;

                    // DATE & TIME
                    case NpgsqlDbType.Date:
                        if (DateTime.TryParse(input, out DateTime dateVal))
                            value = dateVal.Date;
                        break;

                    case NpgsqlDbType.Timestamp:
                    case NpgsqlDbType.TimestampTz:
                        if (DateTime.TryParse(input, out DateTime dateTimeVal))
                            value = dateTimeVal;
                        break;

                    case NpgsqlDbType.Time:
                        if (TimeSpan.TryParse(input, out TimeSpan timeVal))
                            value = timeVal;
                        break;

                    case NpgsqlDbType.Interval:
                        if (TimeSpan.TryParse(input, out TimeSpan intervalVal))
                            value = intervalVal;
                        break;

                    // TEXT TYPES
                    case NpgsqlDbType.Text:
                    case NpgsqlDbType.Varchar:
                    case NpgsqlDbType.Char:
                    case NpgsqlDbType.Json:
                    case NpgsqlDbType.Jsonb:
                        value = input;
                        break;

                    // BYTEA
                    case NpgsqlDbType.Bytea:
                        if (data[key] is byte[] byteArray)
                            value = byteArray;
                        break;

                    // DEFAULT FALLBACK
                    default:
                        value = data[key];
                        break;
                }
            }

            cmd.Parameters.Add(paramName, dbType).Value = value;
        }
    }
}



//{

//    "FromEmail": "livegenformengine@gmail.com",
//      "ToEmail": "sandeep.kulkarni612@gmail.com",
//      "EmailSubject": "your Login Code", 
//      "EmailBody": "Email Body",
//      "EmailType": "OTP"

//    }