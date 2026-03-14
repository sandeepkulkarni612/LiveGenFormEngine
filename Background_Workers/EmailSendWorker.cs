using EmailBackgroundWorkerOnly.WebSockets;
using LiveGenFormEngineServer.Connections;
using Npgsql;
using System.Diagnostics;
using System.Diagnostics.Metrics;
using System.Net;
using System.Net.Mail;
using System.Security.Cryptography;

namespace EmailBackgroundWorkerOnly.Services;

public class EmailSendWorker : BackgroundService
{

    private readonly ILogger<EmailSendWorker> _logger;
    private readonly WebSocketConnectionManager _wsManager;
    private readonly string _connectionString;
    private readonly IConfiguration _configuration;
    private static readonly object _consoleLock = new();
    private static readonly Dictionary<string, (int Cycle, string Status)> _workerStates = new();

    public EmailSendWorker(SqlConnectionService configuration, ILogger<EmailSendWorker> logger, IConfiguration config, WebSocketConnectionManager wsManager)
    {
        _connectionString = configuration.GetConnectionString();
        _logger = logger;
        _configuration = config;
        _wsManager = wsManager;
    }

    public string GenerateSecureOtp()
    {
        byte[] randomNumber = new byte[10];
        using (var rng = RandomNumberGenerator.Create())
        {
            rng.GetBytes(randomNumber);
        }
        // Convert bytes to a 10-digit numeric string
        string otp = string.Concat(randomNumber.Select(b => (b % 10).ToString()));

        return otp;
    }

    public async Task<Dictionary<string, object>> getEmailDetails()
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
                            email_bcc
                        FROM livegen.email_jobs
                        WHERE email_to_status = 'New'
                          AND is_delete = false
                        LIMIT 1;";

            await using var conn = new Npgsql.NpgsqlConnection(_connectionString);
            await conn.OpenAsync();

            await using var cmd = new Npgsql.NpgsqlCommand(sql, conn);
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

            result["EmailToStatus"] = "Processing";

            if (result["RetryCount"].ToString() != "1")
            {
                result["RetryCount"] = Int32.Parse(result["RetryCount"].ToString()) + 1;
            }

            await UpdateProcessedEmailStatusAsync(result);//"Delivered";

            return result;
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error in getEmailDetails: {ex.Message}");
            throw;
        }
    }


    public async Task<string> UpdateProcessedEmailStatusAsync(Dictionary<string, object> emailDetails)
    {
        try
        {
            const string sql = @"
                                    UPDATE livegen.email_jobs
                                    SET
                                        sent_time = NOW() AT TIME ZONE 'UTC',
                                        retry_count = @retrycount,
                                        email_to_status = @status,
                                        email_cc_status = CASE
                                            WHEN email_cc IS NOT NULL THEN @status
                                            ELSE NULL
                                        END,
                                        email_bcc_status = CASE
                                            WHEN email_bcc IS NOT NULL THEN @status
                                            ELSE NULL
                                        END
                                    WHERE record_id =  @recordid;
                                ";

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


    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Email Background Worker is starting.");
        var tasks = new List<Task>();
        int counter = 0;

        while (!stoppingToken.IsCancellationRequested)
        {
            await SendEmailAsync(counter);
            await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
        }

    }

    public async Task<string> SendEmailAsync(int counter)
    {
        Dictionary<string, object> emailDetails = await getEmailDetails();
        //SendEmail emailDetails = 

        if (emailDetails.Count > 0 && emailDetails["ToEmail"] != null)
        {
            string deliveryStatus = "New"; // Default status
            bool isEmailSent = false;
            try
            {
                _logger.LogInformation("Preparing The Mail");

                var emailConfig = _configuration.GetSection("EmailSettings");

                // Retrieve the individual settings from the section

                var emailHost = emailConfig.GetValue<string>("SmtpServer");
                var port = emailConfig.GetValue<string>("Port");
                var senderEmail = emailConfig.GetValue<string>("UserName");
                var emailPassword = emailConfig.GetValue<string>("Password");

                //string? attachmentFilePath = "F:\\Sample_Project_Server\\Grid Customize formats.xlsx";

                string? toMail = emailDetails["ToEmail"].ToString();

                // Validate the email address before sending
                if (toMail == null || !IsValidEmail(toMail))
                {
                    throw new FormatException($"Invalid email address: {toMail}");
                }

                string? subject = emailDetails["EmailSubject"].ToString();// "Login OTP";

                string? bodyText = emailDetails["EmailBody"].ToString();
                // Generate the email body
                //string bodyText = $@"Hi <a href='#'>{toMail}</a>,<br><br>
                //                We received your sign-in request for our account.<br><br>
                //                Your sign-in code is: {GenerateSecureOtp()}<br><br>
                //                If you didn't request this code, you can safely ignore this email. Someone else might have typed your email address by mistake.<br><br>
                //                {emailDetails.RecordId}";

                string footerHtml = @"<br><br>Best regards,<br><b>Your Company Name</b><br>
                             <i>123 Main Street, City, Country</i><br>
                             <a href='https://yourcompanywebsite.com'>yourcompanywebsite.com</a><br>
                               ";

                string fullBody = bodyText ;

                // Configure the SMTP client
                using (SmtpClient smtpClient = new SmtpClient(emailHost, int.Parse(port.ToString())))
                {
                    smtpClient.Credentials = new NetworkCredential(senderEmail.ToString(), emailPassword);
                    smtpClient.EnableSsl = true;

                    _logger.LogInformation("Connected to the mail server");

                    // Create the email message
                    MailMessage mailMessage = new MailMessage
                    {
                        From = new MailAddress(senderEmail.ToString()),
                        Subject = subject,
                        Body = fullBody,
                        IsBodyHtml = true,
                        DeliveryNotificationOptions = DeliveryNotificationOptions.OnFailure,
                    };

                    //Add file attachment
                    if (emailDetails["FileAttachmentLink"] != null)
                    {
                        _logger.LogInformation("Adding attachment to the email");
                        Attachment attachment = new Attachment(emailDetails["FileAttachmentLink"].ToString());
                        mailMessage.Attachments.Add(attachment);
                    }

                    // Add BCC recipients if any
                    if (emailDetails["EmailBcc"] != null)
                    {
                        mailMessage.Bcc.Add(emailDetails["EmailBcc"].ToString());
                    }

                    // Add CC recipients if any
                    if (emailDetails["EmailCc"] != null)
                    {
                        mailMessage.CC.Add(emailDetails["EmailCc"].ToString());
                    }

                    // Add recipient
                    mailMessage.To.Add(toMail);


                    _logger.LogInformation("Mail is ready for sending to: {ToMail}", toMail);

                    // Request delivery failure notifications
                    mailMessage.DeliveryNotificationOptions = DeliveryNotificationOptions.OnFailure;

                    // Send the email asynchronously
                    await smtpClient.SendMailAsync(mailMessage);

                    isEmailSent = true;

                    //Console.WriteLine($"Email successfully sent to {toMail}  {mailMessage}");

                }

            }
            catch (SmtpFailedRecipientException ex)
            {
                _logger.LogError("Recipient error: {Message}", ex.Message);
                if (ex.InnerException != null)
                {
                    _logger.LogError("Inner exception: {Message}", ex.InnerException.Message);
                }
                deliveryStatus = $"Failed - Recipient error: {ex.Message}";
                isEmailSent = false;
            }
            catch (SmtpException smtpEx)
            {
                _logger.LogError("SMTP Error: {Message}", smtpEx.Message);
                deliveryStatus = $"Failed - SMTP error: {smtpEx.Message}";
                isEmailSent = false;
            }
            catch (FormatException ex)
            {
                _logger.LogError("Email format error: {Message}", ex.Message);
                deliveryStatus = $"Failed - Invalid email format: {ex.Message}";
                isEmailSent = false;
            }
            catch (Exception ex)
            {
                _logger.LogError("Error sending email: {Message}", ex.Message);
                deliveryStatus = $"Failed - Error: {ex.Message}";
                isEmailSent = false;
            }

            // Log or return the final delivery status
            _logger.LogInformation("Final Delivery Status: {DeliveryStatus}", deliveryStatus);

            if (isEmailSent)
            {
                emailDetails["EmailToStatus"] = "Delivered";

                deliveryStatus = await UpdateProcessedEmailStatusAsync(emailDetails);

                var message = $"Email sent successfully at {DateTime.Now}";
                _logger.LogInformation(message);

                await _wsManager.BroadcastAsync(message);
            }
            else
            {
                emailDetails["EmailToStatus"] = "Failed";

                deliveryStatus = await UpdateProcessedEmailStatusAsync(emailDetails);

                var message = $"Email sending failed at {DateTime.Now}";
                _logger.LogInformation(message);

                await _wsManager.BroadcastAsync(message);
            }

            return deliveryStatus;
        }
        else
        {
            _logger.LogInformation("No email found for sending");
            return "No email found for sending";
        }
    }

    // Helper method to validate an email address
    private bool IsValidEmail(string email)
    {
        try
        {
            var mailAddress = new MailAddress(email);
            return true;
        }
        catch
        {
            return false;
        }
    }
}