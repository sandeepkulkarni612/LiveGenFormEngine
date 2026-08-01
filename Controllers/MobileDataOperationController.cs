using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [AllowAnonymous]
    [Route("api/[controller]")]
    [ApiController]
    public class MobileDataOperationController : ControllerBase
    {
        private readonly IMobileDataOperationService _mobileDataOperationService;

        public MobileDataOperationController(IMobileDataOperationService mobileDataOperationService)
        {
            _mobileDataOperationService = mobileDataOperationService;
        }

        [HttpPost("GetByRecord")]
        public async Task<ActionResult> GetByRecord([FromBody] MobileGetByRecordRequest request)
        {
            try
            {
                var result = await _mobileDataOperationService.GetByRecordAsync(request);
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

        [HttpPost("GetByRecordForQr")]
        public async Task<ActionResult> GetByRecordForQr([FromBody] MobileGetByRecordRequest request)
        {
            try
            {
                var result = await _mobileDataOperationService.GetByRecordForQrAsync(request);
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

        [HttpGet("GetByRecordForQr")]
        public async Task<ActionResult> GetByRecordForQrGet(
            [FromQuery] string formCode,
            [FromQuery] string recordId,
            [FromQuery] string? tableName = null)
        {
            try
            {
                var request = new MobileGetByRecordRequest
                {
                    FormCode = formCode,
                    RecordId = recordId,
                    TableName = tableName
                };

                var result = await _mobileDataOperationService.GetByRecordForQrAsync(request);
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

        [HttpPost("Update")]
        public async Task<ActionResult> Update([FromBody] MobileUpdateRequest request)
        {
            try
            {
                var result = await _mobileDataOperationService.UpdateAsync(request);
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
