
using Microsoft.AspNetCore.Authorization;

using Microsoft.AspNetCore.Mvc;

using LiveGenFormEngineServer.Services;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class FormFieldSettingController : ControllerBase
    {
        private readonly IFormFieldSettingService _formFieldSettingService;
        string errorMessage = "";

        public FormFieldSettingController(IFormFieldSettingService formFieldSettingService)
        {
            _formFieldSettingService = formFieldSettingService;
        }

        [Route("GetFormFieldInformation/{formCode}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormFieldInformation(string formCode)
        {

            try
            {
                var result = await _formFieldSettingService.GetFormFieldInformationService(formCode);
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

        [Route("GetFormFieldInformationForGridSettingView/{formCode}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormFieldInformationForGridSettingView(string formCode)
        {

            try
            {
                var result = await _formFieldSettingService.GetFormFieldInformationForGridSettingViewService(formCode);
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

        [Route("GetFormFieldInformationByRecordId/{recordId}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormFieldInformationByRecordId(string recordId)
        {

            try
            {
                var result = await _formFieldSettingService.GetFormFieldInformationByRecordIdService(recordId);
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
