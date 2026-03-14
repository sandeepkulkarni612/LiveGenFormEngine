//using MailKit;
//using MailKit.Net.Imap;
//using MimeKit;
//using System.Text.RegularExpressions;
//using System.Data;
//using LiveGenFormEngineServer.Models;
//using Npgsql;

//namespace LiveGenFormEngineServer.Services
//{
//    public class MailDeliveryStatus
//    {
//        private readonly IConfiguration configuration;
//        public MailDeliveryStatus()
//        {
//            //ProcessBounceNotifications("sandeep.kulkarni123@qubesense.com");
//        }

//        public async Task<SendEmail> getEmailDetailsUsingToEmail(string _connectionString, string tranType, string toEmail)
//        {
//            string errorMessage = "";
//            SendEmail sendEmail = new SendEmail();
//            try
//            {
//                // List<SendEmail> emailList = new List<SendEmail>();

//                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();
//                    using (NpgsqlCommand command = new NpgsqlCommand("EmailJobStatusData", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;
//                        command.Parameters.Add(new NpgsqlParameter("@TransType", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = tranType });
//                        command.Parameters.Add(new NpgsqlParameter("@EmailId", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = toEmail });
//                        command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Direction = ParameterDirection.Output });

//                        using (NpgsqlDataReader reader = await command.ExecuteReaderAsync())
//                        {
//                            while (reader.Read())
//                            {
//                                sendEmail.ToEmail = reader.IsDBNull(0) ? null : reader.GetString(0);
//                                sendEmail.Subject = reader.IsDBNull(1) ? null : reader.GetString(1);
//                                sendEmail.Body = reader.IsDBNull(2) ? null : reader.GetString(2);
//                                sendEmail.RetryCount = reader.IsDBNull(3) ? null : reader.GetInt32(3);
//                                sendEmail.RecordId = reader.IsDBNull(4) ? null : reader.GetGuid(4);
//                                sendEmail.Status = reader.IsDBNull(5) ? null : reader.GetString(5);
//                                sendEmail.FileAttachmentLink = reader.IsDBNull(6) ? null : reader.GetString(6);
//                                sendEmail.EmailCC = reader.IsDBNull(7) ? null : reader.GetString(7);
//                                sendEmail.EmailBCC = reader.IsDBNull(8) ? null : reader.GetString(8);
//                            }
//                        }
//                    }
//                    await connection.CloseAsync();
//                }

//            }
//            catch (ArgumentException ex)
//            {
//                errorMessage = ex.Message;
//            }
//            catch (Exception ex)
//            {
//                errorMessage = $"Internal server error: {ex.Message}";
//            }

//            return sendEmail;
//        }

//        public async Task<object> ProcessBounceNotifications(string _connectionString)
//        {
//            try
//            {
//                using (var client = new ImapClient())
//                {

//                    //var emailConfig = configuration.GetSection("SmtpSettings");

//                    //// Retrieve the individual settings from the section

//                    //var emailHost = emailConfig.GetValue<string>("Imap");
//                    //var port = emailConfig.GetValue<string>("BouncePort") == null;
//                    //var senderEmail = emailConfig.GetValue<string>("UserName") == null;
//                    //var emailPassword = emailConfig.GetValue<string>("Password");

//                    var emailHost = "imap.gmail.com";// emailConfig.GetValue<string>("Host");
//                    var port = "993";// emailConfig.GetValue<string>("Port");
//                    var senderEmail = "livegenformengine@gmail.com";//"sandeep.kulkarni612@gmail.com";// emailConfig.GetValue<string>("UserName");
//                    var emailPassword = "yqeo gazs bsuh jxuy"; //"walm wzbl zjoe ktic";// emailConfig.GetValue<string>("Password");

//                    // Connect to the IMAP server
//                    client.Connect(emailHost, int.Parse(port.ToString()), true);

//                    // Authenticate with the email account
//                    client.Authenticate(senderEmail.ToString(), emailPassword);

//                    // Access the inbox
//                    var inbox = client.Inbox;
//                    inbox.Open(FolderAccess.ReadOnly);

//                    Console.WriteLine($"Total Messages: {inbox.Count}");

//                    // Fetch the last 25 messages
//                    int messageCount = inbox.Count;
//                    int fetchStartIndex = messageCount > 25 ? messageCount - 5 : 0;
//                    var messages = inbox.Fetch(fetchStartIndex, messageCount - 1, MessageSummaryItems.Full | MessageSummaryItems.UniqueId);
//                    var failedStatusUpdatedEmails = new HashSet<string>();

//                    foreach (var messageSummary in messages)
//                    {
//                        if (messageSummary != null)
//                        {
//                            var message = inbox.GetMessage(messageSummary.UniqueId); // Fetch full message details

//                            // Check if the message is a bounce notification
//                            if (message.Subject != null && message.Subject.Equals("Delivery Status Notification (Failure)", StringComparison.OrdinalIgnoreCase))
//                            {
//                                string body = message.HtmlBody ?? message.TextBody;

//                                var failedEmails = new HashSet<string>(); // Use HashSet to ensure uniqueness
//                                if (!string.IsNullOrEmpty(body))
//                                {
//                                    // Regex for email addresses
//                                    var emailRegex = new Regex(@"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b");
//                                    var matches = emailRegex.Matches(body);

//                                    foreach (Match match in matches)
//                                    {
//                                        failedEmails.Add(match.Value); // Add email to HashSet, duplicates will be ignored
//                                        Console.WriteLine("Bounce Notification Found:");
//                                        Console.WriteLine($"Subject: {match.Value}");
//                                    }
//                                }

//                                // Display the unique failed email addresses
//                                Console.WriteLine("Failed Email Addresses:");
//                                foreach (var email in failedEmails)
//                                {
//                                    Console.WriteLine(email);

//                                    //if (!failedStatusUpdatedEmails.Contains(email))
//                                    //{

//                                        SendEmail emailDetails = await getEmailDetailsUsingToEmail(_connectionString, "Get-Send-Email-Info-To-Status-Update-Failed", email);

//                                        // Create and initialize SendEmail object
//                                        SendEmail sendEmail = new SendEmail
//                                        {

//                                            ToEmail = emailDetails.ToEmail,
//                                            Status = "Invalid Email Address",
//                                            RecordId = emailDetails.RecordId,
//                                            RetryCount = emailDetails.RetryCount,
//                                            EmailCC = emailDetails.EmailCC,
//                                            EmailBCC = emailDetails.EmailBCC
//                                        };

//                                        // Instantiate SendEmailService
//                                        SendEmailService sendEmailService = new SendEmailService( );

//                                        string finalStatus = "";

//                                        if (email == emailDetails.ToEmail)
//                                        {
//                                            await sendEmailService.updateBouncedEmailStatus(sendEmail, _connectionString, "Update-Bounce-Email");
//                                            finalStatus = "To Mail";
//                                        }

//                                        if (email == emailDetails.EmailCC)
//                                        {
//                                            await sendEmailService.updateDeliveryEmailStatus(sendEmail, _connectionString, "Update-Bounce-Email-CC");
//                                            finalStatus = "CC Mail";
//                                        }

//                                        if (email == emailDetails.EmailBCC)
//                                        {

//                                            await sendEmailService.updateDeliveryEmailStatus(sendEmail, _connectionString, "Update-Bounce-Email-BCC");
//                                            finalStatus = "BCC Mail";
//                                        }

//                                        failedStatusUpdatedEmails.Add(email); // Add email to HashSet, duplicates will be ignored

//                                }

//                                Console.WriteLine(new string('-', 50)); // Separator for readability

//                            }
//                        }
//                    }
//                    // Disconnect from the server
//                    client.Disconnect(true);
//                }

//                return "Success";
//            }
//            catch (Exception ex)
//            {
//                Console.WriteLine($"Error: {ex.Message}");
//                return $"Error processing messages: {ex.Message}";
//            }
//        }
//    }
//}
