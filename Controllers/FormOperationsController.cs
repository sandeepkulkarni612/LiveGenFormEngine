using LiveGenFormEngineServer.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

using LiveGenFormEngineServer.Services;



namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class FormOperationsController : ControllerBase
    {
        private readonly FormOperationsService _formOperationsService;

        public FormOperationsController(FormOperationsService formOperationsService)
        {
            _formOperationsService = formOperationsService;
        }

        [Route("ExecuteOperation")]
        [HttpPost]
        public async Task<ActionResult> ExecuteOperation(FormOperation formOperation)
        
        {
            try
            {
                var result = await _formOperationsService.ExecuteOperation(formOperation);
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

        [Route("UpdateFieldData")]
        [HttpPost]
        public async Task<ActionResult> UpdateFieldData(FormOperation formOperation)
        {
            try
            {
                var result = await _formOperationsService.UpdateFieldData(formOperation);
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

        [Route("LoadDropDownValues")]
        [HttpPost]
        public async Task<IActionResult> LoadDropDownValues(LoadDropdown loadDropdown)
        {
            try
            {
                var result = await _formOperationsService.LoadDropDownValues(loadDropdown);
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



        [Route("LoadDropDownValuesForMobile")]
        [HttpPost]
        public async Task<IActionResult> LoadDropDownValuesForMobile(LoadDropdown loadDropdown)
        {
            try
            {
                var result = await _formOperationsService.LoadDropDownValuesForMobile(loadDropdown);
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

        [Route("GetTableColumnsNameForMobileOnEditList/{tableName}")]
        [HttpGet]
        public async Task<IActionResult> GetTableColumnsNameForMobileOnEditList(string tableName)
        {
            try
            {
                var result = await _formOperationsService.GetTableColumnsNameForMobileOnEditList(tableName);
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


        [Route("ListOFAllFormsForMobile")]
        [HttpGet]
        public async Task<ActionResult<List<FormNames>>> ListOFAllFormsForMobile()
        {
            try
            {
                var result = await _formOperationsService.ListOFAllFormsForMobile();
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


        [Route("GetReportData")]
        [HttpPost]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetReportData(FormOperation formOperation)
        {
            try
            {
                var result = await _formOperationsService.GetReportData(formOperation);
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


        [Route("ExecuteOperationByLink")]
        [HttpGet]
        public async Task<IActionResult> ExecuteOperationByLink([FromBody] FormOperation formOperation)
        {
            try
            {
                var result = await _formOperationsService.ExecuteOperationByLink(formOperation);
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

        [Route("DeleteMultipleRecords")]
        [HttpPost]
        public async Task<IActionResult> DeleteMultipleRecords([FromBody] FormOperation formOperation)
        {
            try
            {
                var result = await _formOperationsService.DeleteMultipleRecords(formOperation);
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

//  DataColumn demo
//{
//  "tableName": "Employees",
//  "action": "Update",
//  "recordId": "1002",
//  "formOperation": "Update",  // Added formOperation field
//  "jsonData": "{\"name\": \"Dnyanada\", \"age\": 5, \"department\": \"CEO\"}"  // jsonData as a string
//}


