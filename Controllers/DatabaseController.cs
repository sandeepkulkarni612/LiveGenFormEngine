using LiveGenFormEngineServer.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using LiveGenFormEngineServer.Services;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class DatabaseController : ControllerBase
    {
        private readonly IDatabaseService _service;

        public DatabaseController(IDatabaseService service)
        {
            _service = service;
        }

        [HttpPost("CreateForm")]
        public async Task<IActionResult> CreateForm([FromBody] CreateForm form)
        {
            var result = new
            {
                apiData = await _service.CreateForm(form)
            };
            return Ok(result);
        }

        [HttpPost("UpdateForm")]
        public async Task<IActionResult> UpdateForm([FromBody] UpdateForm form)
        {
            var result = new
            {
                apiData = await _service.UpdateForm(form)
            };
            return Ok(result);
        }

        [HttpPost("SendFormUpdateOtp")]
        public async Task<IActionResult> SendFormUpdateOtp([FromBody] FormUpdateOtpRequest request)
        {
            var result = new
            {
                apiData = await _service.SendFormUpdateOtp(request.FormCode, request.Operation)
            };
            return Ok(result);
        }

        [HttpGet("GetFormUpdateHistory/{formCode}")]
        public async Task<IActionResult> GetFormUpdateHistory(string formCode)
        {
            var result = await _service.GetFormUpdateHistory(formCode);
            return Ok(new { apiData = result });
        }

        //[HttpPost("AddColumns")]
        //public async Task<IActionResult> AddColumns([FromBody] CreateForm form)
        //{
        //    var result = new
        //    {
        //        apiData = await _service.AddColumns(form)
        //    };
        //    return Ok(result);
        //}


        //[HttpPost("RemoveColumns")]
        //public async Task<IActionResult> RemoveColumns([FromBody] CreateForm form)
        //{
        //    var result = new
        //    {
        //        apiData = await _service.RemoveColumns(form)
        //    };
        //    return Ok(result);
        //}

        [HttpPost("DeleteForm")]
        public async Task<IActionResult> DeleteForm([FromBody] CreateForm form)
        {
            var result = new
            {
                apiData = await _service.DeleteForm(form)
            };
            return Ok(result);
        }

        [HttpGet("GetTableColumn/{formCode}")]
        public async Task<IActionResult> GetTableColumnsInfo(string formCode)
        {
            var result = await _service.GetTableColumnsInfo(formCode);
            return Ok(result);
        }

        [HttpGet("GetAllDataTypes")]
        public async Task<IActionResult> GetAllDataTypes()
        {
            var result = await _service.GetAllDataTypes();
            return Ok(result);
        }

        [HttpGet("GetAllFormControls")]
        public async Task<IActionResult> GetAllFormControls()
        {
            var result = await _service.GetAllFormControls();
            return Ok(result);
        }

        [HttpGet("GetAllValidationPatterns")]
        public async Task<IActionResult> GetAllValidationPatterns()
        {
            var result = await _service.GetAllValidationPatterns();
            return Ok(result);
        }

        [HttpGet("LoadAllTableColumnListForDropDown/{formCode}")]
        public async Task<IActionResult> LoadAllTableColumnListForDropDown(string formCode)
        {
            var result = await _service.LoadAllTableColumnListForDropDown(formCode);
            return Ok(result);
        }
    }
}




//for Create ,add  column , drop column
//[{\"columnName\":\"Field1\",\"dataType\":\"INT\"},{\"columnName\":\"Field2\",\"dataType\":\"VARCHAR(MAX)\"},{\"columnName\":\"Field3\",\"dataType\":\"BIT\"}]


//Sample Text

// { formName: "Users Form",  when find the space then replace the first character
//   columnNames: '[{"columnName":"RoleName","dataType":"VARCHAR(MAX)"},{"columnName":"RoleType","dataType":"VARCHAR(MAX)"},{"columnName":"Role Description","dataType":"VARCHAR(MAX)"}]',
//   formControls: '[
//                      {"columnName":"RoleName","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""},
//                      {"columnName":"RoleType","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""},
//                      {"columnName":"Role Description","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""}
//                  ]',
//   refrenceColumns: '[{"relationFromColumnName":"RoleId","relationTo":"ApplicationRoles","relationToColumnName":"ID"},{"relationFromColumnName":"MenuId","relationTo":"ApplicationMenu","relationToColumnName":"ID"}]',
//   refrenceValue: '[{"tableName" : "ApplicationRoles" ,"columnName" :"Role"},{"tableName" : "ApplicationRoles" ,"columnName" :"RoleType"},{"tableName" : "ApplicationMenu" ,"columnName" :"MenuName"},{"tableName" : "ApplicationMenu" ,"columnName" :"MenuInfo"}]'
// }


//formName
//columnNames
//formControls
//refrenceColumns
//refrenceValue
