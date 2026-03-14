
//using LiveGenFormEngineServer.Connections;
//using LiveGenFormEngineServer.Models;
//using Npgsql;
//using System.Data;
//using System.Diagnostics;
//using System.Net;
//using System.Net.Mail;
//using System.Security.Cryptography;

//namespace LiveGenFormEngineServer.Services;

//public class SendEmailService
//{
//    private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
//    private readonly string _sqlConnectionService;
//    public SendEmailService()
//    {

//    }

//    public SendEmailService(PgSqlQueryExecutor pgSqlQueryExecutor)
//    {
//        _pgSqlQueryExecutor = pgSqlQueryExecutor;
//    }

//    public string GenerateSecureOtp()
//    {
//        byte[] randomNumber = new byte[10];
//        using (var rng = RandomNumberGenerator.Create())
//        {
//            rng.GetBytes(randomNumber);
//        }
//        // Convert bytes to a 10-digit numeric string
//        string otp = string.Concat(randomNumber.Select(b => (b % 10).ToString()));

//        return otp;
//    }

//    public async Task<Dictionary<string,object>> getEmailDetails(string _connectionString, string tranType)
//    {
//        try
//        {
//            string sql = @" 
//                                SELECT
//                                    record_id,
//                                    to_email,
//                                    email_subject,
//                                    email_body,
//                                    retry_count,
//                                    email_to_status,
//                                    file_attachment_link,
//                                    email_cc,
//                                    email_bcc
//                                    FROM livegen.email_jobs
//                                    WHERE email_to_status = 'New'
//                                      AND is_delete = false
//                                LIMIT 1;";

//            List<Dictionary<string, object>> emailDetails2 = await _pgSqlQueryExecutor.QuerySingleAsync(sql);

//            Dictionary<string, object> emailDetails = emailDetails2.FirstOrDefault();

//            if (emailDetails == null || emailDetails.Count == 0)
//            {
//                return new Dictionary<string, object>();
//            }
//            else
//            {
//               return null;
//            }

//        }
//        catch (Exception ex)
//        {
//            Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
//            throw;
//        }
//    }

//    public async Task<string> UpdateProcessedEmailStatusAsync(Dictionary<string, object> emailDetails, string connectionString, string transType)
//    {
//        try
//        {
//            const string sql = @"
//                                    UPDATE livegen.email_jobs
//                                    SET
//                                        sent_time = NOW() AT TIME ZONE 'UTC',
//                                        retry_count = @RetryCount,
//                                        email_to_status = @Status,
//                                        email_cc_status = CASE
//                                            WHEN email_cc IS NOT NULL THEN @Status
//                                            ELSE NULL
//                                        END,
//                                        email_bcc_status = CASE
//                                            WHEN email_bcc IS NOT NULL THEN @Status
//                                            ELSE NULL
//                                        END
//                                    WHERE record_id =  @recordid;
//                                ";

//            await using var conn = new Npgsql.NpgsqlConnection(connectionString);
//            await conn.OpenAsync();

//            await using var cmd = new Npgsql.NpgsqlCommand(sql, conn);

//            cmd.Parameters.AddWithValue("@recordid", emailDetails["RecordId"]);
//            cmd.Parameters.AddWithValue("@status", transType);

//            int affectedRows = await cmd.ExecuteNonQueryAsync();

//            return affectedRows > 0
//                ? "Email status updated successfully"
//                : "No record updated";
//        }
//        catch (ArgumentException ex)
//        {
//            return $"Invalid argument: {ex.Message}";
//        }
//        catch (Exception ex)
//        {
//            return $"Internal server error: {ex.Message}";
//        }
//    }

//    public async Task<string> SendEmailAsync(int counter, string _connectionString)
//    {
//        Dictionary<string, object> emailDetails = await getEmailDetails(_connectionString, "Get-Send-Email");
//        //SendEmail emailDetails = 

//        if (emailDetails["ToEmail"] != null)
//        {
//            string deliveryStatus = "Pending"; // Default status
//            try
//            {
//                Console.WriteLine("Preparing The Mail");

//                //var emailConfig = IConfiguration.GetSection("SmtpSettings");

//                // Retrieve the individual settings from the section

//                var emailHost = "smtp.gmail.com";// emailConfig.GetValue<string>("Host");
//                var port = "587";// emailConfig.GetValue<string>("Port");
//                var senderEmail = "livegenformengine@gmail.com";//"sandeep.kulkarni612@gmail.com";// emailConfig.GetValue<string>("UserName");
//                var emailPassword = "yqeo gazs bsuh jxuy";//"walm wzbl zjoe ktic";// emailConfig.GetValue<string>("Password");

//                //string? attachmentFilePath = "F:\\Sample_Project_Server\\Grid Customize formats.xlsx";

//                string? toMail = emailDetails["ToEmail"].ToString();// "sandeep.kulkarni123@qubesense.com";

//                // Validate the email address before sending
//                if (toMail == null || !IsValidEmail(toMail))
//                {
//                    throw new FormatException($"Invalid email address: {toMail}");
//                }

//                string? subject = emailDetails["EmailSubject"].ToString();// "Login OTP";

//                string? bodyText = emailDetails["EmailBody"].ToString();
//                // Generate the email body
//                //string bodyText = $@"Hi <a href='#'>{toMail}</a>,<br><br>
//                //                We received your sign-in request for our account.<br><br>
//                //                Your sign-in code is: {GenerateSecureOtp()}<br><br>
//                //                If you didn't request this code, you can safely ignore this email. Someone else might have typed your email address by mistake.<br><br>
//                //                {emailDetails.RecordId}";

//                string footerHtml = @"<br><br>Best regards,<br><b>Your Company Name</b><br>
//                             <i>123 Main Street, City, Country</i><br>
//                             <a href='https://yourcompanywebsite.com'>yourcompanywebsite.com</a><br>
//                               ";

//                string fullBody = bodyText + footerHtml;

//                // Configure the SMTP client
//                using (SmtpClient smtpClient = new SmtpClient(emailHost, int.Parse(port.ToString())))
//                {
//                    smtpClient.Credentials = new NetworkCredential(senderEmail.ToString(), emailPassword);
//                    smtpClient.EnableSsl = true;

//                    Console.WriteLine("Connected to the mail server");

//                    // Create the email message
//                    MailMessage mailMessage = new MailMessage
//                    {
//                        From = new MailAddress(senderEmail.ToString()),
//                        Subject = subject,
//                        Body = fullBody,
//                        IsBodyHtml = true,
//                        DeliveryNotificationOptions = DeliveryNotificationOptions.OnFailure,
//                    };

//                    //Add file attachment
//                    if (!string.IsNullOrEmpty(emailDetails["FileAttachmentLink"].ToString()) && File.Exists(emailDetails["FileAttachmentLink"].ToString()))
//                    {
//                        Attachment attachment = new Attachment(emailDetails["FileAttachmentLink"].ToString());
//                        mailMessage.Attachments.Add(attachment);
//                    }
//                    else
//                    {
//                        Console.WriteLine("Attachment file not found or path is invalid.");
//                    }

//                    // Add CC recipients if any
//                    if (!string.IsNullOrEmpty(emailDetails["EmailCC"].ToString()))
//                    {
//                        mailMessage.CC.Add(emailDetails["EmailCC"].ToString());
//                    }

//                    // Add recipient
//                    mailMessage.To.Add(toMail);

//                    if (!string.IsNullOrEmpty(emailDetails["EmailBCC"].ToString()))
//                    {
//                        mailMessage.Bcc.Add(emailDetails["EmailBCC"].ToString());
//                    }

//                    Console.WriteLine($"Mail is ready for sending to: {toMail}");

//                    // Request delivery failure notifications
//                    mailMessage.DeliveryNotificationOptions = DeliveryNotificationOptions.OnFailure;

//                    // Send the email asynchronously
//                    await smtpClient.SendMailAsync(mailMessage);

//                    emailDetails["EmailToStatus"] = "Processing";

//                    emailDetails["RetryCount"] = Int32.Parse(emailDetails["RetryCount"].ToString()) + 1;

//                    deliveryStatus = await UpdateProcessedEmailStatusAsync(emailDetails, _connectionString, "Send-Job-RecordId");//"Delivered";

//                    //Console.WriteLine($"Email successfully sent to {toMail}  {mailMessage}");

//                }

//            }
//            catch (SmtpFailedRecipientException ex)
//            {
//                Console.WriteLine($"Recipient error: {ex.Message}");
//                if (ex.InnerException != null)
//                {
//                    Console.WriteLine($"Inner exception: {ex.InnerException.Message}");
//                }
//                deliveryStatus = $"Failed - Recipient error: {ex.Message}";
//            }
//            catch (SmtpException smtpEx)
//            {
//                Console.WriteLine($"SMTP Error: {smtpEx.Message}");
//                deliveryStatus = $"Failed - SMTP error: {smtpEx.Message}";
//            }
//            catch (FormatException ex)
//            {
//                Console.WriteLine($"Email format error: {ex.Message}");
//                deliveryStatus = $"Failed - Invalid email format: {ex.Message}";
//            }
//            catch (Exception ex)
//            {
//                Console.WriteLine($"Error sending email: {ex.Message}");
//                deliveryStatus = $"Failed - Error: {ex.Message}";
//            }

//            // Log or return the final delivery status
//            Console.WriteLine($"Final Delivery Status: {deliveryStatus}");
//            return deliveryStatus;
//        }
//        else
//        {
//            Console.WriteLine("No email found for sending");
//            return "No email found for sending";
//        }
//    }



//    // Helper method to validate an email address
//    private bool IsValidEmail(string email)
//    {
//        try
//        {
//            var mailAddress = new MailAddress(email);
//            return true;
//        }
//        catch
//        {
//            return false;
//        }
//    }




//    public async Task<string> updateBouncedEmailStatus(SendEmail emailDetails, string _connectionString, string transType)
//    {
//        var apiResult = "";
//        try
//        {

//            using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//            {
//                await connection.OpenAsync();
//                using (NpgsqlCommand command = new NpgsqlCommand("EmailJobStatusData", connection))
//                {
//                    command.CommandType = CommandType.StoredProcedure;
//                    command.Parameters.Add(new NpgsqlParameter("@TransType", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = transType });
//                    command.Parameters.Add(new NpgsqlParameter("@EmailId", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = emailDetails.ToEmail });
//                    command.Parameters.Add(new NpgsqlParameter("@Status", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = emailDetails.Status });
//                    command.Parameters.Add(new NpgsqlParameter("@RecordId", NpgsqlTypes.NpgsqlDbType.Uuid) { Value = emailDetails.RecordId });
//                    command.Parameters.Add(new NpgsqlParameter("@RetryCount", NpgsqlTypes.NpgsqlDbType.Bigint) { Value = emailDetails.RetryCount });
//                    command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Text) { Direction = ParameterDirection.Output });


//                    await command.ExecuteNonQueryAsync();

//                    string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString();

//                    await connection.CloseAsync();

//                    apiResult = "Bounce";
//                }

//            }
//            return apiResult;

//        }
//        catch (ArgumentException ex)
//        {
//            return ex.Message;
//        }
//        catch (Exception ex)
//        {
//            return $"Internal server error: {ex.Message}";
//        }

//    }

//    public async Task<string> updateDeliveryEmailStatus(SendEmail emailDetails, string _connectionString, string transType)
//    {
//        var apiResult = "";
//        try
//        {

//            using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//            {
//                await connection.OpenAsync();
//                using (NpgsqlCommand command = new NpgsqlCommand("EmailJobStatusData", connection))
//                {
//                    command.CommandType = CommandType.StoredProcedure;
//                    command.Parameters.Add(new NpgsqlParameter("@TransType", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = transType });
//                    command.Parameters.Add(new NpgsqlParameter("@EmailId", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = emailDetails.ToEmail });
//                    command.Parameters.Add(new NpgsqlParameter("@Status", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = emailDetails.Status });
//                    command.Parameters.Add(new NpgsqlParameter("@RecordId", NpgsqlTypes.NpgsqlDbType.Uuid) { Value = emailDetails.RecordId });
//                    command.Parameters.Add(new NpgsqlParameter("@RetryCount", NpgsqlTypes.NpgsqlDbType.Bigint) { Value = emailDetails.RetryCount });
//                    command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Text) { Direction = ParameterDirection.Output });


//                    await command.ExecuteNonQueryAsync();

//                    string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString();

//                    await connection.CloseAsync();

//                    apiResult = "Delivered";
//                }

//            }
//            return apiResult;

//        }
//        catch (ArgumentException ex)
//        {
//            return ex.Message;
//        }
//        catch (Exception ex)
//        {
//            return $"Internal server error: {ex.Message}";
//        }

//    }



//    //public string SendEmail(int counter)
//    //{
//    //    try
//    //    {
//    //        Console.WriteLine("Background Process No.-:" + counter + " Process Time -:" + DateTime.Now.ToLongTimeString() + " Process Name -: Mail Sending");

//    //        // Sender's email credentials
//    //        string fromEmail = "sandeep.kulkarni612@gmail.com";
//    //        string fromPassword = "bmpjhffbybtdtjgs";

//    //        string attachmentFilePath = "F:\\Sample_Project_Server\\Grid Customize formats.xlsx";

//    //        string toMail = "sandeep.kulkarni@qubesense.com";

//    //        string subject = "Login OTP";


//    //        // Html Body Text
//    //        string bodyText = " Hi <a href='#'>" + toMail + "</a> <br><br>" +
//    //                            "We received your Sign in request for our account.<br><br>" +
//    //                            "Your sign code is: " + GenerateSecureOtp() + "<br><br>" +
//    //                            "If you didn't request this code, you can safely ignore this email. Someone else might have typed your email address by mistake. <br><br>";


//    //        // HTML footer content
//    //        string footerHtml = @" <br><br>Best regards,<br><b>
//    //                                  Your Company Name</b><br>
//    //                            <i>123 Main Street, City, Country</i><br>
//    //                      <a href='https://yourcompanywebsite.com'>yourcompanywebsite.com</a>";

//    //        // Append the footer to the email body
//    //        string fullBody = bodyText + footerHtml;


//    //        // SMTP server configuration
//    //        SmtpClient smtpClient = new SmtpClient("smtp.gmail.com", 587) // For Gmail
//    //        {
//    //            Credentials = new NetworkCredential(fromEmail, fromPassword),
//    //            EnableSsl = true // Enable SSL for security
//    //        };
//    //        Console.WriteLine("Connected To The Mail Server");
//    //        // Create the email message
//    //        MailMessage mailMessage = new MailMessage
//    //        {
//    //            From = new MailAddress(fromEmail),
//    //            Subject = subject,
//    //            Body = fullBody,
//    //            IsBodyHtml = true // Set to true if you're sending HTML content
//    //        };

//    //        // Add file attachment
//    //        //if (!string.IsNullOrEmpty(attachmentFilePath) && File.Exists(attachmentFilePath))
//    //        //{
//    //        //    Attachment attachment = new Attachment(attachmentFilePath);
//    //        //    mailMessage.Attachments.Add(attachment);
//    //        //}
//    //        //else
//    //        //{
//    //        //    Console.WriteLine("Attachment file not found or path is invalid.");
//    //        //}

//    //        Console.WriteLine("Mail is Ready For Sending");

//    //        mailMessage.To.Add(toMail);

//    //        Console.WriteLine("Mail Sending To -:" + toMail);


//    //        // Send the email
//    //        smtpClient.Send(mailMessage);
//    //        Console.WriteLine("Email successfully sent to " + toMail);
//    //        return "Email sent successfully.";
//    //    }
//    //    catch (SmtpException smtpEx)
//    //    {
//    //        // Catch specific SMTP errors
//    //        return "SMTP Error: " + smtpEx.Message;
//    //        //if (smtpEx.InnerException != null)
//    //        //{
//    //        //    return  "Inner Exception: " + smtpEx.InnerException.Message;
//    //        //}
//    //    }
//    //    catch (Exception ex)
//    //    {
//    //        // Catch any other generic errors
//    //        Console.WriteLine("Error sending email: " + ex.Message);
//    //        return "Error sending email: " + ex.Message;
//    //    }
//    //}

//}


