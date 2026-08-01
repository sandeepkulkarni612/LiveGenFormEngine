using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class SecurityController : ControllerBase
    {
        private readonly IEncryptionService _encryptionService;

        public SecurityController(IEncryptionService encryptionService)
        {
            _encryptionService = encryptionService;
        }

        [HttpGet("encrypt")]
        public IActionResult Encrypt(string text)
        {
            var result = _encryptionService.Encrypt(text);

            return Ok(result);
        }

        [HttpGet("decrypt")]
        public IActionResult Decrypt(string text)
        {
            var result = _encryptionService.Decrypt(text);

            return Ok(result);
        }
    }
}
