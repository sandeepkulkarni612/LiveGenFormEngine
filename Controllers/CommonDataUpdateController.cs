using DocumentFormat.OpenXml.Spreadsheet;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Data;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class CommonDataUpdateController : ControllerBase
    {
        private readonly CommonDataUpdateService _commonDataUpdateService;

        public CommonDataUpdateController(CommonDataUpdateService commonDataUpdateService)
        {
            _commonDataUpdateService = commonDataUpdateService;
        }

        [Route("UpdateApplicatinFormFieldData")]
        [HttpPost]
        public async Task<ActionResult> UpdateApplicatinFormFieldData(FormOperation formOperation)
        {
            try
            {
                var rows = await _commonDataUpdateService.UpdateApplicatinFormFieldDataService(formOperation);
                var result = new
                {
                    apiData = rows
                };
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

