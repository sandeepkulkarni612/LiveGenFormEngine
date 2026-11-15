using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public sealed class FormAuditTrailController : ControllerBase
    {
        private readonly IFormAuditTrailService _service;

        public FormAuditTrailController(IFormAuditTrailService service)
        {
            _service = service;
        }

        [HttpGet]
        public async Task<ActionResult<FormAuditSearchResponse>> Search(
            [FromQuery] string? formCode,
            [FromQuery] Guid? formRecordId,
            [FromQuery] string? action,
            [FromQuery] string? actor,
            [FromQuery] DateTimeOffset? from,
            [FromQuery] DateTimeOffset? to,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var response = await _service.SearchAsync(
                    formCode, formRecordId, action, actor, from, to, page, pageSize, cancellationToken);
                return Ok(new { apiData = response });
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
    }
}
