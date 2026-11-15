using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public sealed class FormWorkflowController : ControllerBase
    {
        private readonly IFormWorkflowService _service;

        public FormWorkflowController(IFormWorkflowService service)
        {
            _service = service;
        }

        [HttpGet("Configuration/{formCode}")]
        public async Task<IActionResult> GetConfiguration(string formCode)
        {
            try
            {
                return Ok(new { apiData = await _service.GetConfigurationAsync(formCode) });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized();
            }
        }

        [HttpPost("SaveConfiguration")]
        public async Task<IActionResult> SaveConfiguration([FromBody] FormWorkflowConfiguration configuration)
        {
            try
            {
                await _service.SaveConfigurationAsync(configuration);
                return Ok(new { message = "Workflow configuration saved." });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized();
            }
        }

        [HttpGet("MyApprovals")]
        public async Task<IActionResult> GetMyApprovals()
        {
            try
            {
                return Ok(new { apiData = await _service.GetMyApprovalsAsync() });
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized();
            }
        }

        [HttpPost("FormRecords/{formCode}/Statuses")]
        public async Task<IActionResult> GetFormRecordStatuses(
            string formCode, [FromBody] List<Guid> formRecordIds)
        {
            try
            {
                return Ok(new { apiData = await _service.GetFormRecordStatusesAsync(formCode, formRecordIds) });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized();
            }
        }

        [HttpGet("FormRecords/{formCode}/{formRecordId:guid}/History")]
        public async Task<IActionResult> GetFormRecordWorkflowHistory(string formCode, Guid formRecordId)
        {
            try
            {
                return Ok(new { apiData = await _service.GetFormRecordWorkflowHistoryAsync(formCode, formRecordId) });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized();
            }
        }

        [HttpGet("Record/{workflowRecordId:guid}")]
        public async Task<IActionResult> GetApprovalRecord(Guid workflowRecordId)
        {
            try
            {
                var record = await _service.GetApprovalRecordAsync(workflowRecordId);
                return record is null ? NotFound() : Ok(new { apiData = record });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized();
            }
        }

        [HttpPost("Decide")]
        public async Task<IActionResult> Decide([FromBody] FormWorkflowDecision decision)
        {
            try
            {
                await _service.DecideAsync(decision);
                return Ok(new { message = "Approval decision saved." });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message });
            }
        }
    }
}
