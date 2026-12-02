using DocumentFormat.OpenXml.Drawing;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Management.Automation;

namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class MobileUsersController : ControllerBase
    {
        private readonly IMobileUsersService _mobileUsersOperationService;
        private readonly JwtTokenGenerationService _jwtTokenGenerationService;

        public MobileUsersController(IMobileUsersService mobileUsersOperationService, JwtTokenGenerationService jwtTokenGenerationService)
        {
            _mobileUsersOperationService = mobileUsersOperationService;
            _jwtTokenGenerationService = jwtTokenGenerationService;
        }

        [Authorize]
        [Route("GetListOfAllMobileUsers")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetListOfAllMobileUsers()
        {
            try
            {
                var result = await _mobileUsersOperationService.GetAllMobileUsersService();

                if (result == null || result.Count == 0)
                {
                    return Ok(new { apiData = new List<Dictionary<string, object>>() });
                }

                string[] selectedKeys = { "RecordId", "FirstName", "LastName", "Email", "MobileNumber", "LicenseCode", "QrSecrateKey", "LicenseRegisterDate", "LicenseExpiryDate", "UserActive", "CreatedDate", "CreatedBy"};

                var updatedList = StringUtilityService.FilterJsonFields(result, selectedKeys);

                var apiResult = new { apiData = updatedList };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("GetByRecordId/{RecordId}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetByRecordId(string RecordId)
        {
            try
            {
                var result = await _mobileUsersOperationService.GetByRecordIdService(RecordId);

                string[] selectedKeys = { "RecordId", "FirstName", "LastName", "Email", "MobileNumber", "LicenseCode", "QrSecrateKey", "LicenseRegisterDate", "LicenseExpiryDate", "UserActive" };

                var updatedList = StringUtilityService.FilterJsonFields(result, selectedKeys);

                var apiResult = new { apiData = updatedList };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("InsertNewMobileUser")]
        [HttpPost]
        public async Task<ActionResult<List<Dictionary<string, object>>>> InsertNewMobileUser(UserRegistration userRegistration)
        {
            try
            {
                var result = await _mobileUsersOperationService.InsertNewMobileUserService(userRegistration);

                var apiResult = new { apiData = result };
                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("UpdateMobileUserByRecordId")]
        [HttpPut]
        public async Task<ActionResult<List<Dictionary<string, object>>>> UpdateMobileUserByRecordId(UserRegistration userRegistration)
        {
            try
            {
                var result = await _mobileUsersOperationService.UpdateMobileUserByRecordIdService(userRegistration);

                var apiResult = new { apiData = result };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("DeleteMobileUserByRecordId/{RecordId}/{DeletingUser}")]
        [HttpDelete]
        public async Task<ActionResult<List<Dictionary<string, object>>>> DeleteMobileUserByRecordId(string RecordId, string DeletingUser)
        {
            try
            {
                var result = await _mobileUsersOperationService.DeleteMobileUserByRecordIdService(RecordId, DeletingUser);

                var apiResult = new { apiData = result };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("GetListOfAllMobileJobs")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetListOfAllMobileJobs()
        {
            try
            {
                var result = await _mobileUsersOperationService.GetAllMobileJobService();

                string[] selectedKeys = { "RecordId", "FormName", "FormCode", "RecordIdForTableJoin", "ProjectName", "JobAssignedUser", "JobInformation", "JobSubmissionStartDate", "JobSubmissionEndDate", "JobStatus", "JobSubmittedDate", "JobNote", "JobLink" };

                var updatedList = StringUtilityService.FilterJsonFields(result, selectedKeys);

                var apiResult = new { apiData = updatedList };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("GetMyAssignedMobileJobs")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetMyAssignedMobileJobs()
        {
            var userEmail = User.FindFirst("UserEmail")?.Value;
            if (string.IsNullOrWhiteSpace(userEmail))
            {
                return Unauthorized();
            }

            try
            {
                var result = await _mobileUsersOperationService.GetMyAssignedMobileJobsService(userEmail);
                string[] selectedKeys =
                {
                    "RecordId", "FormName", "FormCode", "RecordIdForTableJoin",
                    "ProjectName", "JobAssignedUser", "JobInformation",
                    "JobSubmissionStartDate", "JobSubmissionEndDate", "JobStatus",
                    "JobSubmittedDate", "JobNote", "JobLink"
                };
                var updatedList = StringUtilityService.FilterJsonFields(result, selectedKeys);
                return Ok(new { apiData = updatedList });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        /// <summary>
        /// Marks an active job assigned to the authenticated mobile user as completed.
        /// </summary>
        [Authorize]
        [HttpPost("CompleteMyAssignedMobileJob/{recordId:guid}")]
        public async Task<IActionResult> CompleteMyAssignedMobileJob(
            Guid recordId,
            CancellationToken cancellationToken)
        {
            var userEmail = User.FindFirst("UserEmail")?.Value;
            if (string.IsNullOrWhiteSpace(userEmail))
            {
                return Unauthorized();
            }

            var completed = await _mobileUsersOperationService.CompleteMyAssignedMobileJobService(
                recordId,
                userEmail,
                cancellationToken);

            return completed ? NoContent() : NotFound();
        }

        //[Authorize]
        [Route("GetListOfAllMobileJobsAssignedByUser/{User}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetListOfAllMobileJobsAssignedByUser(string User)
        {
            try
            {
                var result = await _mobileUsersOperationService.GetListOfAllMobileJobsAssignedByUserService(User);

                string[] selectedKeys = { "RecordId", "FormName", "FormCode", "RecordIdForTableJoin", "ProjectName", "JobAssignedUser", "JobInformation", "JobSubmissionStartDate", "JobSubmissionEndDate", "JobStatus", "JobSubmittedDate", "JobNote", "JobLink", "FirstName", "LastName" };

                var updatedList = StringUtilityService.FilterJsonFields(result, selectedKeys);

                var apiResult = new { apiData = updatedList };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        //[Authorize]
        [Route("GetMobileJobByRecordId/{RecordId}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetMobileJobByRecordId(string RecordId)
        {
            try
            {
                var result = await _mobileUsersOperationService.GetMobileJobByRecordIdService(RecordId);
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("InsertNewMobileJob")]
        [HttpPost]
        public async Task<ActionResult<List<Dictionary<string, object>>>> InsertNewMobileJob(CommonPayload commonPayload)
        {
            try
            {
                var result = await _mobileUsersOperationService.InsertNewMobileJobService(commonPayload);
                var apiResult = new { apiData = result };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("UpdateMobileJobByRecordId")]
        [HttpPut]
        public async Task<ActionResult<List<Dictionary<string, object>>>> UpdateMobileJobByRecordId(CommonPayload commonPayload)
        {
            try
            {
                var result = await _mobileUsersOperationService.UpdateMobileJobByRecordIdService(commonPayload);

                var apiResult = new { apiData = result };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Authorize]
        [Route("UpdateMobileJobUserOnlyByRecordId")]
        [HttpPut]
        public async Task<ActionResult<List<Dictionary<string, object>>>> UpdateMobileJobUserOnlyByRecordId(CommonPayload commonPayload)
        {
            try
            {
                var result = await _mobileUsersOperationService.UpdateMobileJobUserOnlyByRecordIdService(commonPayload);

                var apiResult = new { apiData = result };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }


        [Authorize]
        [Route("DeleteMobileJobByRecordId/{RecordId}")]
        [HttpDelete]
        public async Task<ActionResult<List<Dictionary<string, object>>>> DeleteMobileJobByRecordId(string RecordId)
        {
            try
            {
                var result = await _mobileUsersOperationService.DeleteMobileJobByRecordIdService(RecordId);

                var apiResult = new { apiData = result };

                return Ok(apiResult);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        [Route("RegisterLicensesCode/{RegisterCode}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> RegisterLicensesCode(string RegisterCode)
        {
            try
            {
                var result = await _mobileUsersOperationService.RegisterLicensesCodeService(RegisterCode);
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        /// <summary>
        /// Public endpoint to retrieve user information by license code
        /// Used by mobile forms to populate user email from QR code
        /// No authentication required
        /// </summary>
        [AllowAnonymous]
        [Route("ValidateLicenseCode/{licenseCode}")]
        [HttpGet]
        public async Task<ActionResult<Dictionary<string, object>>> ValidateLicenseCode(string licenseCode)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(licenseCode))
                {
                    return BadRequest(new { IsValid = false, Message = "License code is required" });
                }

                var result = await _mobileUsersOperationService.GetUserByLicenseCodeService(licenseCode);

                if (result == null || result.Count == 0)
                {
                    return Ok(new { IsValid = false, Message = "License code not found or inactive" });
                }

                // Return only essential information for the form
                var response = new Dictionary<string, object>
                {
                    { "IsValid", result.ContainsKey("IsValid") && (bool)result["IsValid"] },
                    { "Email", result.ContainsKey("Email") ? result["Email"] : "" },
                    { "FirstName", result.ContainsKey("FirstName") ? result["FirstName"] : "" },
                    { "LastName", result.ContainsKey("LastName") ? result["LastName"] : "" },
                    { "MobileNumber", result.ContainsKey("MobileNumber") ? result["MobileNumber"] : "" }
                };

                if (result.ContainsKey("Message"))
                {
                    response["Message"] = result["Message"];
                }

                return Ok(response);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { IsValid = false, Message = $"Error: {ex.Message}" });
            }
        }

        [AllowAnonymous]
        [Route("ValidateQrSecrateKey/{qrSecrateKey}")]
        [HttpGet]
        public async Task<ActionResult<Dictionary<string, object>>> ValidateQrSecrateKey(string qrSecrateKey)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(qrSecrateKey))
                {
                    return BadRequest(new { IsValid = false, Message = "QR secrate key is required" });
                }

                var result = await _mobileUsersOperationService.GetUserByQrSecrateKeyService(qrSecrateKey);

                if (result == null || result.Count == 0)
                {
                    return Ok(new { IsValid = false, Message = "QR secrate key not found or inactive" });
                }

                var response = new Dictionary<string, object>
                {
                    { "IsValid", result.ContainsKey("IsValid") && (bool)result["IsValid"] },
                    { "Email", result.ContainsKey("Email") ? result["Email"] : "" },
                    { "FirstName", result.ContainsKey("FirstName") ? result["FirstName"] : "" },
                    { "LastName", result.ContainsKey("LastName") ? result["LastName"] : "" },
                    { "QrSecrateKey", result.ContainsKey("QrSecrateKey") ? result["QrSecrateKey"] : "" }
                };

                if (result.ContainsKey("Message"))
                {
                    response["Message"] = result["Message"];
                }

                return Ok(response);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { IsValid = false, Message = $"Error: {ex.Message}" });
            }
        }

        [AllowAnonymous]
        [Route("GenerateSecrateKeyToken/{qrSecrateKey}")]
        [HttpGet]
        public async Task<ActionResult<Dictionary<string, object>>> GenerateSecrateKeyToken(string qrSecrateKey)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(qrSecrateKey))
                {
                    return BadRequest(new Dictionary<string, object>
                    {
                        { "IsValid", false },
                        { "Message", "QR secrate key is required" }
                    });
                }

                var result = await _mobileUsersOperationService.GetUserByQrSecrateKeyService(qrSecrateKey);

                if (result == null || result.Count == 0 || !(result.ContainsKey("IsValid") && (bool)result["IsValid"]))
                {
                    return Ok(new Dictionary<string, object>
                    {
                        { "IsValid", false },
                        { "Message", "QR secrate key not found or inactive" }
                    });
                }

                string userEmail = result.ContainsKey("Email")
                    ? result["Email"]?.ToString() ?? string.Empty
                    : result.ContainsKey("email") ? result["email"]?.ToString() ?? string.Empty : string.Empty;

                string createdBy = result.ContainsKey("CreatedBy")
                    ? result["CreatedBy"]?.ToString() ?? string.Empty
                    : result.ContainsKey("created_by") ? result["created_by"]?.ToString() ?? string.Empty : string.Empty;

                string canonicalQrSecrateKey = result.ContainsKey("QrSecrateKey")
                    ? result["QrSecrateKey"]?.ToString() ?? qrSecrateKey.Trim()
                    : qrSecrateKey.Trim();
                string token = _jwtTokenGenerationService.GenerateTokenForMobileQrSecrateKey(canonicalQrSecrateKey, userEmail, createdBy);

                return Ok(new Dictionary<string, object>
                {
                    { "IsValid", true },
                    { "Email", userEmail },
                    { "QrSecrateKey", canonicalQrSecrateKey },
                    { "SecretToken", token }
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new Dictionary<string, object>
                {
                    { "IsValid", false },
                    { "Message", $"Error: {ex.Message}" }
                });
            }
        }


    }
}

