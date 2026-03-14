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

        public MobileUsersController(IMobileUsersService mobileUsersOperationService)
        {
            _mobileUsersOperationService = mobileUsersOperationService;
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

                    return Ok(new { apidata = 0 });
                }

                string[] selectedKeys = { "RecordId", "FirstName", "LastName", "Email", "MobileNumber", "LicenseCode", "LicenseRegisterDate", "LicenseExpiryDate", "UserActive" };

                var updatedList = StringUtilityService.FilterJsonFields(result, selectedKeys);

                var apiResult = new { apidata = updatedList };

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

                string[] selectedKeys = { "RecordId", "FirstName", "LastName", "Email", "MobileNumber", "LicenseCode", "LicenseRegisterDate", "LicenseExpiryDate", "UserActive" };

                var updatedList = StringUtilityService.FilterJsonFields(result, selectedKeys);

                var apiResult = new { apidata = updatedList };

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

                var apiResult = new { apidata = result };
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

                var apiResult = new { apidata = result };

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

                var apiResult = new { apidata = result };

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

                string[] selectedKeys = { "RecordId", "FormName", "RecordIdForTableJoin", "JobAssignedUser", "JobInformation", "JobSubmitionStartDate", "JobSubmitionEndDate", "JobStatus", "JobSubmittedDate", "JobNote", "JobLink" };

                var updatedList = StringUtilityService.FilterJsonFields(result, selectedKeys);

                var apiResult = new { apidata = updatedList };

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
        [Route("GetListOfAllMobileJobsAssignedByUser/{User}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetListOfAllMobileJobsAssignedByUser(string User)
        {
            try
            {
                var result = await _mobileUsersOperationService.GetListOfAllMobileJobsAssignedByUserService(User);

                string[] selectedKeys = { "RecordId", "FormName", "RecordIdForTableJoin", "JobAssignedUser", "JobInformation", "JobSubmitionStartDate", "JobSubmitionEndDate", "JobStatus", "JobSubmittedDate", "JobNote", "JobLink" };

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

                var apiResult = new { apidata = result };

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


    }
}
