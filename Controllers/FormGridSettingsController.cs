using DocumentFormat.OpenXml.Spreadsheet;
using Microsoft.AspNetCore.Authorization;

using Microsoft.AspNetCore.Mvc;

using LiveGenFormEngineServer.Services;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class FormGridSettingsController : ControllerBase
    {
        private readonly IFormGridSettingsService _formGridSettingService;
        string errorMessage = "";

        public FormGridSettingsController(IFormGridSettingsService formGridSettingService)
        {
            _formGridSettingService = formGridSettingService;
        }

        [AllowAnonymous]
        [Route("GetFormGridColumnsList/{formCode}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormGridColumnsList(string formCode)
        {

            try
            {
                var result = await _formGridSettingService.GetFormGridInformationListService(formCode);
                return result;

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

        [Route("GetFormGridInformationForGridSettingView/{formCode}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormGridInformationForGridSettingView(string formCode)
        {

            try
            {
                var result = await _formGridSettingService.GetFormGridInformationForGridSettingViewService(formCode);
                return result;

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

        [Route("GetFormGridInformationByRecordId/{recordId}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormGridInformationByRecordId(string recordId)
        {

            try
            {
                var result = await _formGridSettingService.GetFormGridInformationByRecordIdService(recordId);
                return result;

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
