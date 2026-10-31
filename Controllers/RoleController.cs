using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class RoleController : ControllerBase
    {
        private readonly RoleService _roleService;

        public RoleController(RoleService roleService)
        {
            _roleService = roleService;
        }

        // GET api/Role/GetAllRoles
        [HttpGet("GetAllRoles")]
        public async Task<IActionResult> GetAllRoles()
        {
            try
            {
                var rows = await _roleService.GetAllRolesAsync();
                return Ok(new { apiData = rows });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // GET api/Role/GetRoleById/{recordId}
        [HttpGet("GetRoleById/{recordId}")]
        public async Task<IActionResult> GetRoleById(string recordId)
        {
            try
            {
                var row = await _roleService.GetRoleByIdAsync(recordId);
                if (row == null) return NotFound("Role not found");
                return Ok(new { apiData = row });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // POST api/Role/CreateRole
        [HttpPost("CreateRole")]
        public async Task<IActionResult> CreateRole([FromBody] Dictionary<string, object> data)
        {
            if (data == null || !data.ContainsKey("Name"))
                return BadRequest("Role name is required");

            try
            {
                var result = await _roleService.CreateRoleAsync(data);
                return Ok(new { apiData = result });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // PUT api/Role/UpdateRole
        [HttpPut("UpdateRole")]
        public async Task<IActionResult> UpdateRole([FromBody] Dictionary<string, object> data)
        {
            if (data == null || !data.ContainsKey("RecordId"))
                return BadRequest("RecordId is required");

            try
            {
                var result = await _roleService.UpdateRoleAsync(data);
                return Ok(new { apiData = result });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // DELETE api/Role/DeleteRole/{recordId}
        [HttpDelete("DeleteRole/{recordId}")]
        public async Task<IActionResult> DeleteRole(string recordId)
        {
            try
            {
                var result = await _roleService.DeleteRoleAsync(recordId);
                return Ok(new { apiData = result });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // GET api/Role/GetFormAccess/{roleId}
        [HttpGet("GetFormAccess/{roleId}")]
        public async Task<IActionResult> GetFormAccess(string roleId)
        {
            try
            {
                var rows = await _roleService.GetFormAccessByRoleAsync(roleId);
                return Ok(new { apiData = rows });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // GET api/Role/GetMyFormPermissions/{formCode}
        [HttpGet("GetMyFormPermissions/{formCode}")]
        public async Task<IActionResult> GetMyFormPermissions(string formCode)
        {
            try
            {
                var permissions = await _roleService.GetMyFormPermissionsAsync(formCode);
                return Ok(new { apiData = permissions });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // POST api/Role/SaveFormAccess
        // Body: { "RoleId": "...", "FormCodes": ["CODE1", "CODE2"], "AccessEntries": [{ "FormCode": "...", "CanInsert": true, "CanUpdate": true, "CanDelete": true }] }
        [HttpPost("SaveFormAccess")]
        public async Task<IActionResult> SaveFormAccess([FromBody] RoleFormAccessRequest request)
        {
            if (request == null || string.IsNullOrEmpty(request.RoleId))
                return BadRequest("RoleId is required");

            try
            {
                var result = await _roleService.SaveRoleFormAccessAsync(
                    request.RoleId,
                    request.FormCodes ?? new List<string>(),
                    request.AccessEntries ?? new List<RoleFormAccessEntryRequest>()
                );
                return Ok(new { apiData = result });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // GET api/Role/GetAllowedFormCodes/{roleId}
        [HttpGet("GetAllowedFormCodes/{roleId}")]
        public async Task<IActionResult> GetAllowedFormCodes(string roleId)
        {
            try
            {
                var codes = await _roleService.GetAllowedFormCodesAsync(roleId);
                return Ok(new { apiData = codes });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // GET api/Role/GetMyStaticFormCodes
        [HttpGet("GetMyStaticFormCodes")]
        public async Task<IActionResult> GetMyStaticFormCodes()
        {
            try
            {
                var codes = await _roleService.GetMyStaticFormCodesAsync();
                return Ok(new { apiData = codes });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // GET api/Role/GetAllUsersWithRoles
        [HttpGet("GetAllUsersWithRoles")]
        public async Task<IActionResult> GetAllUsersWithRoles()
        {
            try
            {
                var rows = await _roleService.GetAllUsersWithRolesAsync();
                return Ok(new { apiData = rows });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // POST api/Role/AssignRoleToUser
        // Body: { "UserRecordId": "...", "RoleId": "..." }  (RoleId may be empty to unassign)
        [HttpPost("AssignRoleToUser")]
        public async Task<IActionResult> AssignRoleToUser([FromBody] AssignRoleRequest request)
        {
            if (request == null || string.IsNullOrEmpty(request.UserRecordId))
                return BadRequest("UserRecordId is required");

            try
            {
                var result = await _roleService.AssignRoleToUserAsync(request.UserRecordId, request.RoleId);
                return Ok(new { apiData = result });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }
    }

    public class RoleFormAccessRequest
    {
        public string RoleId { get; set; } = string.Empty;
        public List<string>? FormCodes { get; set; }
        public List<RoleFormAccessEntryRequest>? AccessEntries { get; set; }
    }

    public class RoleFormAccessEntryRequest
    {
        public string FormCode { get; set; } = string.Empty;
        public bool CanInsert { get; set; } = true;
        public bool CanUpdate { get; set; } = true;
        public bool CanDelete { get; set; } = true;
        public bool CanShowActionMenu { get; set; } = true;
        public bool CanViewMenu { get; set; } = true;
        public bool CanEditMenu { get; set; } = true;
        public bool CanShareMenu { get; set; } = true;
        public bool CanGenerateQrMenu { get; set; } = true;
        public bool CanEmailMenu { get; set; } = true;
        public bool CanCopyMenu { get; set; } = true;
        public bool CanGeneratePdfMenu { get; set; } = true;
        public bool CanExportExcelMenu { get; set; } = true;
        public bool CanExportWordMenu { get; set; } = true;
        public bool CanExportImageMenu { get; set; } = true;
        public bool CanExportRtfMenu { get; set; } = true;
        public bool CanSendToMobileMenu { get; set; } = true;
    }

    public class AssignRoleRequest
    {
        public string UserRecordId { get; set; } = string.Empty;
        public string? RoleId { get; set; }   // empty/null = unassign
    }
}

