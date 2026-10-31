using LiveGenFormEngineServer.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using LiveGenFormEngineServer.Services;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class FormGenerationController : ControllerBase
    {

        private readonly IFormGenerationService _formGenerationService;
        string errorMessage = "";

        public FormGenerationController(IFormGenerationService formGenerationService)
        {
            _formGenerationService = formGenerationService;
        }

        //[Route("GetFormDesignCSSAndControlLabels/{formCode}")]
        //[HttpGet]
        //public async Task<List<Dictionary<string, object>>> GetFormDesignCSSAndControlLabels(string formCode)
        //{

        //    var formCSSData = await _formGenerationService.GetFormDesignCSSAndControlLabels(formCode);
        //    return formCSSData;
        //}


        //[Route("GetFormGridColumnsInformation/{formCode}")]
        //[HttpGet]
        //public async Task<List<Dictionary<string, object>>> GetFormGridColumnsInformation(string formCode)
        //{
        //    var formCSSData = await _formGenerationService.GetFormGridColumnsInformation(formCode);
        //    return formCSSData;
        //}


        //[Route("GetFormFieldInformation/{formCode}")]
        //[HttpGet]
        //public async Task<IActionResult> FormFieldInformation(string formCode)
        //{

        //    var dataList = await _formGenerationService.FormFieldInformation(formCode);

        //    var apiResult = new { apiData = dataList };

        //    return Ok(apiResult);

        //}


        [Route("LoadDropDownValues")]
        [HttpPost]
        public async Task<IActionResult> LoadDropDownValues(LoadDropdown loadDropdown)
        {
            var dataList = await _formGenerationService.LoadDropDownValues(loadDropdown);

            var apiResult = new { apiData = dataList };

            return Ok(apiResult);

        }

    }
}

