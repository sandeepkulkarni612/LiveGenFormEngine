using LiveGenFormEngineServer.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Services;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class CheckBoxListController : ControllerBase
    {
        private string _connectionString;
        private ICheckBoxListService _checkBoxListService;


        public CheckBoxListController(SqlConnectionService sqlConnectionService, ICheckBoxListService checkBoxListService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _checkBoxListService = checkBoxListService;
        }

        [Route("InsertCheckBoxList")]
        [HttpPost]
        public async Task<IActionResult> InsertCheckBoxList(CommonPayload commonPayload)
        {
            try
            {
                if (commonPayload == null)
                {
                    return BadRequest("No file uploaded.");
                }

                var result = await _checkBoxListService.InsertCheckBoxList(commonPayload);//.SaveFileAsync(file, "Single", 0, FormName, UserEmail, RecordId, FileUploadColumnName);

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

        [Route("GenerateUniqueGuid")]
        [HttpGet]
        public async Task<IActionResult> GenerateUniqueGuid()
        {
            try
            {
                var result = await _checkBoxListService.GenerateUniqueGuid();//.SaveFileAsync(file, "Single", 0, FormName, UserEmail, RecordId, FileUploadColumnName);

                var apiResult = result;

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

        [Route("GetSelectedCheckBoxList")]
        [HttpPost]
        public async Task<IActionResult> GetSelectedCheckBoxList(CommonPayload commonPayload)
        {
            try
            {
                var result = await _checkBoxListService.GetSelectedCheckBoxList(commonPayload);//.SaveFileAsync(file, "Single", 0, FormName, UserEmail, RecordId, FileUploadColumnName);

                var apiResult = result;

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

        [Route("GetAllCheckBoxList")]
        [HttpPost]
        public async Task<IActionResult> GetAllCheckBoxList(CommonPayload commonPayload)
        {
            try
            {
                var result = await _checkBoxListService.GetAllCheckBoxList(commonPayload);//.SaveFileAsync(file, "Single", 0, FormName, UserEmail, RecordId, FileUploadColumnName);

                var apiResult = result;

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
    }
}

