using EmailBackgroundWorkerOnly.WebSockets;
using LiveGenFormEngineServer.Connections;
using MailKit;
using MailKit.Net.Imap;
using MailKit.Search;
using MimeKit;
using Npgsql;
using System.Diagnostics;
using System.Linq;
using System.Text.RegularExpressions;

namespace EmailBackgroundWorkerOnly.Services
{
    public class EmailBounceWorker : BackgroundService
    {
        private readonly IConfiguration _config;
        private readonly string _connectionString;
        private readonly ILogger<EmailBounceWorker> _logger;
        private readonly WebSocketConnectionManager _wsManager;

        public EmailBounceWorker(IConfiguration config, SqlConnectionService db, ILogger<EmailBounceWorker> logger, WebSocketConnectionManager wsManager)
        {
            _config = config;
            _connectionString = db.GetConnectionString();
            _logger = logger;
            _wsManager = wsManager;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                await ProcessBounceNotifications();
                await Task.Delay(TimeSpan.FromMinutes(15), stoppingToken);
            }
        }


        public async Task<Dictionary<string, object>> getEmailDetails(string email)
        {
            try
            {
                string sql = @" 
                        SELECT
                            record_id,
                            to_email,
                            email_subject,
                            email_body,
                            retry_count,
                            email_to_status,
                            file_attachment_link,
                            email_cc,
                            email_cc_status,
                            email_bcc,
                            email_bcc_status
                        FROM livegen.email_jobs
                        WHERE (to_email = @EmailId OR email_cc = @EmailId OR  email_bcc = @EmailId) AND (email_to_status = 'Processing' OR email_cc  = 'Processing' OR  email_bcc  = 'Processing') ORDER BY  created_date,  sent_time desc";

                await using var conn = new Npgsql.NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new Npgsql.NpgsqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("@EmailId", email);
                await using var reader = await cmd.ExecuteReaderAsync();

                if (!await reader.ReadAsync())
                {
                    return new Dictionary<string, object>();
                }

                var result = new Dictionary<string, object>();

                for (int i = 0; i < reader.FieldCount; i++)
                {
                    string columnName = reader.GetName(i);

                    // convert snake_case to PascalCase
                    string pascalCaseKey = string.Concat(
                        columnName
                            .Split('_', StringSplitOptions.RemoveEmptyEntries)
                            .Select(word => char.ToUpper(word[0]) + word.Substring(1))
                    );

                    result[pascalCaseKey] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                }

                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in getEmailDetails: {ex.Message}");
                throw;
            }
        }


        public async Task<string> UpdateProcessedEmailStatusAsync(Dictionary<string, object> emailDetails, string emailType)
        {
            try
            {
                string sql = "";

                if (emailType == "EmailBcc")
                {
                    sql = @"
                               UPDATE livegen.email_jobs
                               SET
                                   sent_time = NOW() AT TIME ZONE 'UTC',
                                   email_bcc_status = @status
                               WHERE record_id =  @recordid;
                           ";
                }
                else if (emailType == "EmailCc")
                {
                    sql = @"
                               UPDATE livegen.email_jobs
                               SET
                                   sent_time = NOW() AT TIME ZONE 'UTC',
                                   email_cc_status =  @status
                               WHERE record_id =  @recordid;
                           ";
                }
                else if (emailType == "ToEmail")
                {
                    sql = @"
                                UPDATE livegen.email_jobs
                                SET
                                    sent_time = NOW() AT TIME ZONE 'UTC',                                   
                                    email_to_status = @status                                    
                                WHERE record_id =  @recordid;
                            ";
                }


                await using var conn = new Npgsql.NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new Npgsql.NpgsqlCommand(sql, conn);

                cmd.Parameters.AddWithValue("@recordid", emailDetails["RecordId"]);
                cmd.Parameters.AddWithValue("@status", emailDetails["EmailToStatus"]);
                cmd.Parameters.AddWithValue("@retrycount", emailDetails["RetryCount"]);

                int affectedRows = await cmd.ExecuteNonQueryAsync();

                return affectedRows > 0
                    ? "Email status updated successfully"
                    : "No record updated";
            }
            catch (ArgumentException ex)
            {
                return $"Invalid argument: {ex.Message}";
            }
            catch (Exception ex)
            {
                return $"Internal server error: {ex.Message}";
            }
        }

        public async Task<string> ProcessBounceNotifications()
        {
            _logger.LogInformation("Email Background Worker started");

            try
            {
                using (var client = new ImapClient())
                {

                    var emailConfig = _config.GetSection("EmailSettings");

                    //// Retrieve the individual settings from the section

                    var emailHost = emailConfig.GetValue<string>("Imap");
                    var port = emailConfig.GetValue<string>("BouncePort");
                    var senderEmail = emailConfig.GetValue<string>("UserName");
                    var emailPassword = emailConfig.GetValue<string>("Password");

                    //var emailHost = "imap.gmail.com";// emailConfig.GetValue<string>("Host");
                    //var port = "993";// emailConfig.GetValue<string>("Port");
                    //var senderEmail = "livegenformengine@gmail.com";//"sandeep.kulkarni612@gmail.com";// emailConfig.GetValue<string>("UserName");
                    //var emailPassword = "yqeo gazs bsuh jxuy"; //"walm wzbl zjoe ktic";// emailConfig.GetValue<string>("Password");

                    // Connect to the IMAP server
                    client.Connect(emailHost, int.Parse(port.ToString()), true);

                    // Authenticate with the email account
                    client.Authenticate(senderEmail.ToString(), emailPassword);

                    // Access the inbox
                    var inbox = client.Inbox;
                    inbox.Open(FolderAccess.ReadOnly);

                    Console.WriteLine($"Total Messages: {inbox.Count}");

                    // Fetch the last 25 messages
                    int messageCount = inbox.Count;
                    int fetchStartIndex = messageCount > 25 ? messageCount - 5 : 0;
                    var messages = inbox.Fetch(fetchStartIndex, messageCount - 1, MessageSummaryItems.Full | MessageSummaryItems.UniqueId);
                    var bouncedEmailExitingUniqueSet = new HashSet<string>();

                    foreach (var messageSummary in messages)
                    {
                        if (messageSummary != null)
                        {
                            var message = inbox.GetMessage(messageSummary.UniqueId); // Fetch full message details

                            // Check if the message is a bounce notification
                            if (message.Subject != null && message.Subject.Equals("Delivery Status Notification (Failure)", StringComparison.OrdinalIgnoreCase))
                            {
                                string body = message.HtmlBody ?? message.TextBody;

                                var failedEmails = new HashSet<string>(); // Use HashSet to ensure uniqueness
                                if (!string.IsNullOrEmpty(body))
                                {
                                    // Regex for email addresses
                                    var emailRegex = new Regex(@"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b");
                                    var matches = emailRegex.Matches(body);

                                    foreach (Match match in matches)
                                    {
                                        if (!bouncedEmailExitingUniqueSet.Contains(match.ToString()))
                                        {
                                            failedEmails.Add(match.Value); // Add email to HashSet, duplicates will be ignored
                                        }
                                    }
                                }

                                foreach (var email in failedEmails)
                                {
                                    _logger.LogWarning("Bounce notification found for Email: {Email}", email);


                                    Dictionary<string, object> emailDetails = await getEmailDetails(email);

                                    if (emailDetails.Count > 0)
                                    {

                                        string finalStatus = "";


                                        if (email == (string)emailDetails["ToEmail"])
                                        {
                                            emailDetails["EmailToStatus"] = "Invalid Email Address";
                                            await UpdateProcessedEmailStatusAsync(emailDetails, "ToEmail");
                                            finalStatus = "To Mail";
                                        }

                                        if (email == (string)emailDetails["EmailCc"])
                                        {
                                            emailDetails["EmailCc"] = "Invalid Email Address";
                                            await UpdateProcessedEmailStatusAsync(emailDetails, "EmailCC");
                                            finalStatus = "CC Mail";
                                        }

                                        if (email == (string)emailDetails["EmailBcc"])
                                        {
                                            emailDetails["EmailBcc"] = "Invalid Email Address";
                                            await UpdateProcessedEmailStatusAsync(emailDetails, "EmailBCC");
                                            finalStatus = "BCC Mail";
                                        }

                                        bouncedEmailExitingUniqueSet.Add(email); // Add email to HashSet, duplicates will be ignored
                                    }

                                    await _wsManager.BroadcastAsync($"Bounce detected for email: {email}");

                                }

                                Console.WriteLine(new string('-', 50)); // Separator for readability

                            }
                        }
                    }
                    // Disconnect from the server
                    client.Disconnect(true);
                }

                return "Success";
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error: {ex.Message}");
                return $"Error processing messages: {ex.Message}";
            }
        }
    }
}
