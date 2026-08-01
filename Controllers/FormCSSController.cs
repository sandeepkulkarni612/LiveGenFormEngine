using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;


namespace LiveGenFormEngineServer.Controllers
{
   // [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class FormCSSController : ControllerBase
    {
        private readonly IFormCSSService _formCSSService;


        public FormCSSController(IFormCSSService formCSSService)
        {
            _formCSSService = formCSSService;

        }

        [Route("ListOfAllFormNames")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetListOfAllFormNames()
            {
            try
            {
                //// Check token expiry
                //if (_headerTokenValidationService.IsTokenExpired(HttpContext))
                //    return Unauthorized("Token is expired");

                //// Extract user email
                //var userEmail = _headerTokenValidationService.GetUserEmail(HttpContext);

                //if (string.IsNullOrEmpty(userEmail))
                //    return Unauthorized("User email not found in token");

                //// Get all claims (if needed)
                ////var allClaims = _headerTokenValidationService.GetAllClaims(HttpContext);


                var result = await _formCSSService.GetListOfAllFormNamesService();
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

        //[Route("FormDesignCSSAndControlLabels/{formCode}")]
        [Route("GetFormDesignCssService/{formCode}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormDesignCssService(string formCode)
        {
            try
            {
                var result = await _formCSSService.GetFormDesignCssService(formCode);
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

        [Route("GetFormCssGridSettingViewService/{formCode}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormCssGridSettingViewService(string formCode)
        {
            try
            {
                var result = await _formCSSService.GetFormCssGridSettingViewService(formCode);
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

        [Route("GetFormCssByRecordIdService/{recordId}")]
        [HttpGet]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetFormCssByRecordIdService(string recordId)
        {
            try
            {
                var result = await _formCSSService.GetFormCssByRecordIdService(recordId);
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
