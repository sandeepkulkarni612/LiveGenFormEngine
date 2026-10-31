using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class LiveMeetingController : ControllerBase
    {
        private readonly LiveMeetingService _liveMeetingService;

        public LiveMeetingController(LiveMeetingService liveMeetingService)
        {
            _liveMeetingService = liveMeetingService;
        }

        [HttpGet("GetSettings")]
        public async Task<IActionResult> GetSettings()
        {
            Dictionary<string, object> result = await _liveMeetingService.GetSettingsAsync();
            return Ok(new { apiData = result });
        }

        [HttpPost("SaveSettings")]
        public async Task<IActionResult> SaveSettings([FromBody] LiveMeetingSettingsUpsertModel model)
        {
            if (model == null)
                return BadRequest("Live meeting settings payload is required.");

            Dictionary<string, object> result = await _liveMeetingService.SaveSettingsAsync(model);
            return Ok(new { apiData = result });
        }
    }
}

