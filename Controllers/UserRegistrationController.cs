using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    //  [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class UserRegistrationController : ControllerBase
    {
        private readonly UserRegistrationService _userRegistrationService;

        public UserRegistrationController(UserRegistrationService userRegistrationService, PasswordHashService passwordHashService)
        {
            this._userRegistrationService = userRegistrationService;
        }

        //[Route("ProfileUpdate")]
        //[HttpPost]
        //public async Task<ActionResult> ProfileUpdate(UserRegistration userRegistration)
        //{
        //    try
        //    {
        //        var result = await _userRegistrationService.ProfileUpdateService(userRegistration);

        //        return Ok(result);

        //    }
        //    catch (ArgumentException ex)
        //    {
        //        return BadRequest(ex.Message);
        //    }
        //    catch (Exception ex)
        //    {
        //        return StatusCode(500, $"Internal server error: {ex.Message}");
        //    }
        //}

        //[Route("GetUserDetailsById/{userEmail}")]
        //[HttpGet]
        //public async Task<IActionResult> GetUserDetailsById(string userEmail)
        //{
        //    try
        //    {

        //        var result = new
        //        {
        //            apiData = await _userRegistrationService.GetUserDetailsByIdService("1")
        //        };
        //        return Ok(result);

        //    }
        //    catch (ArgumentException ex)
        //    {
        //        return BadRequest(ex.Message);
        //    }
        //    catch (Exception ex)
        //    {
        //        return StatusCode(500, $"Internal server error: {ex.Message}");
        //    }

        //}

        // GET
        [Route("GetAllUsers")]
        [HttpGet]
        public async Task<IActionResult> GetUsers()
        {
            try
            {
                var rows = await _userRegistrationService.GetUsersAsync();
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch(Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // GET: api/user-registration/{id}
        [Route("GetUserById/{recordId}")]
        [HttpGet]
        public async Task<IActionResult> GetUserById(string recordId)
        {

            try
            {
                var rows = await _userRegistrationService.GetUserByIdAsync(recordId);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // POST
        [Route("CreateUser")]
        [HttpPost]
        public async Task<IActionResult> CreateUser([FromBody] Dictionary<string, object> data)
        {
            if (data == null || data.Count == 0)
                return BadRequest("Invalid payload");

            try
            {
                var rows = await _userRegistrationService.CreateUserAsync(data);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        // PUT
        [Route("UpdateUser")]
        [HttpPut]
        public async Task<IActionResult> UpdateUser([FromBody] Dictionary<string, object> data)
        {
            if (!data.ContainsKey("RecordId"))
                return BadRequest("User id is required");

            try
            {
                var rows = await _userRegistrationService.UpdateUserAsync(data);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }

        }

        // DELETE
        [Route("DeleteUser/{recordId}")]
        [HttpDelete]
        public async Task<IActionResult> DeleteUser(string recordId)
        {
            try
            {
                var rows = await _userRegistrationService.DeleteUserAsync(recordId);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

    }

}
