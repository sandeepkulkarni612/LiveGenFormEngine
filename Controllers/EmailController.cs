using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class EmailController : ControllerBase
    {
        private readonly EmailService _emailService;

        public EmailController(EmailService emailService)
        {
            _emailService = emailService;
        }

        [Route("GetAllEmails")]
        [HttpGet]
        public async Task<IActionResult> GetEmails()
        {
            try
            {
                var rows = await _emailService.GetEmailsAsync();
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [Route("GetEmailById/{recordId}")]
        [HttpGet]
        public async Task<IActionResult> GetEmailById(string recordId)
        {
            try
            {
                var row = await _emailService.GetEmailByIdAsync(recordId);
                var result = new
                {
                    apiData = row
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [Route("CreateEmail")]
        [HttpPost]
        public async Task<IActionResult> CreateEmail([FromBody] Dictionary<string, object> data)
        {
            if (data == null || data.Count == 0)
                return BadRequest("Invalid payload");

            try
            {
                var resultData = await _emailService.CreateEmailAsync(data);
                var result = new
                {
                    apiData = resultData
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [Route("UpdateEmail")]
        [HttpPut]
        public async Task<IActionResult> UpdateEmail([FromBody] Dictionary<string, object> data)
        {
            if (!data.ContainsKey("RecordId"))
                return BadRequest("Email id is required");

            try
            {
                var rows = await _emailService.UpdateEmailAsync(data);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [Route("DeleteEmail/{recordId}")]
        [HttpDelete]
        public async Task<IActionResult> DeleteEmail(string recordId)
        {
            try
            {
                var rows = await _emailService.DeleteEmailAsync(recordId);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }
    }
}



//{
//    "ItemLevel": "FORM",
//  "ParentLevel": "MODULE",
//  "TaskLevel": "EMAIL",
//  "ClientId": 101,
//  "ClientCode": "CLT001",
//  "FormName": "User Registration",
//  "FormCode": "USR_REG",
//  "FormVersion": "v1.0",
//  "UserEmail": "user@example.com",
//  "UserFirstName": "John",
//  "UserLastName": "Doe",
//  "Latitude": 12.971599,
//  "Longitude": 77.594566,
//  "RequestStartTime": "2025-01-10 10:30:00",
//  "ProcessTime": 250,
//  "RequestCompleteTime": "2025-01-10 10:30:02",
//  "CreatedBy": "SYSTEM",
//  "FromEmail": "noreply@livegen.com",
//  "RecipientEmail": "user@example.com",
//  "Subject": "Welcome to LiveGen",
//  "EmailContent": "<p>Welcome to LiveGen!</p>",
//  "Status": "PENDING",
//  "ScheduledTime": "2025-01-10 10:35:00",
//  "RetryCount": 0,
//  "EmailCc": "admin@livegen.com",
//  "EmailBcc": "audit@livegen.com",
//  "EmailType": "REGISTRATION"
//}

