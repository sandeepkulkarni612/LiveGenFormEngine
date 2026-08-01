using EmailBackgroundWorkerOnly.WebSockets;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.UtilityHelper;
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
        private static readonly Regex EmailRegex = new(@"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", RegexOptions.Compiled);
        private static readonly Regex InvalidRecipientRegex = new(@"(550\s*-?\s*550\s*5\.1\.1|\b550\b.*\b5\.1\.1\b|5\.1\.1\s+Invalid\s+email\s+recipients?)", RegexOptions.IgnoreCase | RegexOptions.Compiled | RegexOptions.Singleline);

        private readonly AppSettingUtilityService _appSettingUtilityService;
        private readonly string _connectionString;
        private readonly ILogger<EmailBounceWorker> _logger;
        private readonly WebSocketConnectionManager _wsManager;

        public EmailBounceWorker(
            AppSettingUtilityService appSettingUtilityService,
            SqlConnectionService db,
            ILogger<EmailBounceWorker> logger,
            WebSocketConnectionManager wsManager)
        {
            _appSettingUtilityService = appSettingUtilityService;
            _connectionString = db.GetConnectionString();
            _logger = logger;
            _wsManager = wsManager;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                await ProcessBounceNotifications();
                await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken);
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
                                                WHERE (
                                                                lower(trim(coalesce(to_email, ''))) = lower(trim(@EmailId))
                                                                OR lower(coalesce(email_cc, '')) LIKE '%' || lower(trim(@EmailId)) || '%'
                                                                OR lower(coalesce(email_bcc, '')) LIKE '%' || lower(trim(@EmailId)) || '%'
                                                            )
                                                    AND (
                                                                coalesce(email_to_status, '') <> 'Invalid Email Address'
                                                                OR coalesce(email_cc_status, '') <> 'Invalid Email Address'
                                                                OR coalesce(email_bcc_status, '') <> 'Invalid Email Address'
                                                            )
                                                ORDER BY created_date DESC, sent_time DESC
                                                LIMIT 1";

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
                string statusValue = "Invalid Email Address";

                if (emailType == "EmailBcc")
                {
                    sql = @"
                               UPDATE livegen.email_jobs
                               SET
                                   sent_time = NOW() AT TIME ZONE 'UTC',
                                   email_bcc_status = @status
                               WHERE record_id =  @recordid;
                           ";

                    if (emailDetails.TryGetValue("EmailBccStatus", out var bccStatusObj) && bccStatusObj is string bccStatus && !string.IsNullOrWhiteSpace(bccStatus))
                    {
                        statusValue = bccStatus;
                    }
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

                    if (emailDetails.TryGetValue("EmailCcStatus", out var ccStatusObj) && ccStatusObj is string ccStatus && !string.IsNullOrWhiteSpace(ccStatus))
                    {
                        statusValue = ccStatus;
                    }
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

                    if (emailDetails.TryGetValue("EmailToStatus", out var toStatusObj) && toStatusObj is string toStatus && !string.IsNullOrWhiteSpace(toStatus))
                    {
                        statusValue = toStatus;
                    }
                }

                if (string.IsNullOrWhiteSpace(sql))
                {
                    return $"Unsupported email type: {emailType}";
                }


                await using var conn = new Npgsql.NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new Npgsql.NpgsqlCommand(sql, conn);

                cmd.Parameters.AddWithValue("@recordid", emailDetails["RecordId"]);
                cmd.Parameters.AddWithValue("@status", statusValue);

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
                    var emailHost = _appSettingUtilityService.GetImapHostForIncoming();
                    var port = _appSettingUtilityService.GetBouncePort();
                    var senderEmail = _appSettingUtilityService.GetUserName();
                    var emailPassword = _appSettingUtilityService.GetPassword();
                    var enableSsl = _appSettingUtilityService.GetEnableSsl();

                    if (string.IsNullOrWhiteSpace(emailHost) ||
                        string.IsNullOrWhiteSpace(port) ||
                        string.IsNullOrWhiteSpace(senderEmail) ||
                        string.IsNullOrWhiteSpace(emailPassword))
                    {
                        throw new InvalidOperationException("IMAP settings are missing in AppSettingUtilityService.");
                    }

                    if (!int.TryParse(port, out int imapPort))
                    {
                        throw new InvalidOperationException($"Invalid IMAP port configured: {port}");
                    }

                    bool useSsl = true;
                    if (!string.IsNullOrWhiteSpace(enableSsl) && bool.TryParse(enableSsl, out bool parsedSsl))
                    {
                        useSsl = parsedSsl;
                    }

                    //var emailHost = "imap.gmail.com";// emailConfig.GetValue<string>("Host");
                    //var port = "993";// emailConfig.GetValue<string>("Port");
                    //var senderEmail = "livegenformengine@gmail.com";//"sandeep.kulkarni612@gmail.com";// emailConfig.GetValue<string>("UserName");
                    //var emailPassword = "yqeo gazs bsuh jxuy"; //"walm wzbl zjoe ktic";// emailConfig.GetValue<string>("Password");

                    // Connect to the IMAP server
                    client.Connect(emailHost, imapPort, useSsl);

                    // Authenticate with the email account
                    client.Authenticate(senderEmail.ToString(), emailPassword);

                    // Access the inbox
                    var inbox = client.Inbox;
                    inbox.Open(FolderAccess.ReadOnly);

                    Console.WriteLine($"Total Messages: {inbox.Count}");

                    // Fetch the last 25 messages
                    int messageCount = inbox.Count;
                    int fetchStartIndex = messageCount > 25 ? messageCount - 25 : 0;
                    var messages = inbox.Fetch(fetchStartIndex, messageCount - 1, MessageSummaryItems.Full | MessageSummaryItems.UniqueId);
                    var bouncedEmailExitingUniqueSet = new HashSet<string>();

                    foreach (var messageSummary in messages)
                    {
                        if (messageSummary != null)
                        {
                            var message = inbox.GetMessage(messageSummary.UniqueId); // Fetch full message details

                            // Check if the message is a bounce notification
                            if (IsBounceSubject(message.Subject))
                            {
                                string body = message.HtmlBody ?? message.TextBody;
                                string combinedContent = $"{message.Subject}\n{body}";

                                var failedEmails = new HashSet<string>(); // Use HashSet to ensure uniqueness
                                if (!string.IsNullOrWhiteSpace(combinedContent) && IsInvalidRecipientBounce(combinedContent))
                                {
                                    var matches = EmailRegex.Matches(combinedContent);

                                    foreach (Match match in matches)
                                    {
                                        if (!bouncedEmailExitingUniqueSet.Contains(match.Value))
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
                                        if (emailDetails.TryGetValue("ToEmail", out var toEmailObj) && toEmailObj is string toEmail && string.Equals(email, toEmail, StringComparison.OrdinalIgnoreCase))
                                        {
                                            emailDetails["EmailToStatus"] = "Invalid Email Address";
                                            var statusUpdateResult = await UpdateProcessedEmailStatusAsync(emailDetails, "ToEmail");
                                            _logger.LogInformation("Bounce status update for ToEmail {Email}: {Result}", email, statusUpdateResult);
                                        }

                                        if (emailDetails.TryGetValue("EmailCc", out var ccEmailObj) && RecipientListContains(ccEmailObj, email))
                                        {
                                            emailDetails["EmailCcStatus"] = "Invalid Email Address";
                                            var statusUpdateResult = await UpdateProcessedEmailStatusAsync(emailDetails, "EmailCc");
                                            _logger.LogInformation("Bounce status update for EmailCc {Email}: {Result}", email, statusUpdateResult);
                                        }

                                        if (emailDetails.TryGetValue("EmailBcc", out var bccEmailObj) && RecipientListContains(bccEmailObj, email))
                                        {
                                            emailDetails["EmailBccStatus"] = "Invalid Email Address";
                                            var statusUpdateResult = await UpdateProcessedEmailStatusAsync(emailDetails, "EmailBcc");
                                            _logger.LogInformation("Bounce status update for EmailBcc {Email}: {Result}", email, statusUpdateResult);
                                        }

                                        bouncedEmailExitingUniqueSet.Add(email); // Add email to HashSet, duplicates will be ignored
                                    }
                                    else
                                    {
                                        _logger.LogWarning("Bounce email found but no matching email_jobs record to update for {Email}", email);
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

        private static bool IsBounceSubject(string? subject)
        {
            if (string.IsNullOrWhiteSpace(subject))
            {
                return false;
            }

            return subject.Contains("Delivery Status Notification", StringComparison.OrdinalIgnoreCase)
                || subject.Contains("Mail delivery failed", StringComparison.OrdinalIgnoreCase)
                || subject.Contains("Undelivered Mail", StringComparison.OrdinalIgnoreCase)
                || subject.Contains("failure", StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsInvalidRecipientBounce(string content)
        {
            return InvalidRecipientRegex.IsMatch(content);
        }

        private static bool RecipientListContains(object? recipientsObj, string targetEmail)
        {
            if (recipientsObj is not string recipients || string.IsNullOrWhiteSpace(recipients) || string.IsNullOrWhiteSpace(targetEmail))
            {
                return false;
            }

            return recipients
                .Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Any(r => string.Equals(r, targetEmail, StringComparison.OrdinalIgnoreCase));
        }
    }
}
