using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class StickyNotesController : ControllerBase
    {
        private readonly StickyNotesService _stickyNotesService;

        public StickyNotesController(StickyNotesService stickyNotesService)
        {
            _stickyNotesService = stickyNotesService;
        }

        [HttpPost("AddNote")]
        public async Task<IActionResult> AddNote([FromBody] StickyNoteUpsertModel note)
        {
            if (note == null)
                return BadRequest("Note payload is required.");

            Dictionary<string, object> result = await _stickyNotesService.AddNoteAsync(note);
            return Ok(new { apiData = result });
        }

        [HttpPut("UpdateNote/{recordId}")]
        public async Task<IActionResult> UpdateNote(string recordId, [FromBody] StickyNoteUpsertModel note)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            if (note == null)
                return BadRequest("Note payload is required.");

            Dictionary<string, object> result = await _stickyNotesService.UpdateNoteAsync(parsedRecordId, note);
            return Ok(new { apiData = result });
        }

        [HttpDelete("DeleteNote/{recordId}")]
        public async Task<IActionResult> DeleteNote(string recordId)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            Dictionary<string, object> result = await _stickyNotesService.DeleteNoteAsync(parsedRecordId);
            return Ok(new { apiData = result });
        }

        [HttpGet("ListNotes")]
        public async Task<IActionResult> ListNotes()
        {
            List<Dictionary<string, object>> result = await _stickyNotesService.ListNotesAsync();
            return Ok(new { apiData = result });
        }

        [HttpGet("ExportBackup")]
        public async Task<IActionResult> ExportBackup()
        {
            (byte[] content, string fileName) = await _stickyNotesService.ExportBackupAsync();
            return File(content, "application/octet-stream", fileName);
        }

        [HttpPost("ImportBackup")]
        public async Task<IActionResult> ImportBackup([FromForm] IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest("Backup file is required.");

            if (!file.FileName.EndsWith(".skf", StringComparison.OrdinalIgnoreCase))
                return BadRequest("Only .skf files are allowed.");

            await using Stream stream = file.OpenReadStream();
            Dictionary<string, object> result = await _stickyNotesService.ImportBackupAsync(stream);
            return Ok(new { apiData = result });
        }

        [HttpPost("SendBackupToMyEmail")]
        public async Task<IActionResult> SendBackupToMyEmail([FromBody] StickyNotesBackupEmailRequest request)
        {
            if (request == null || string.IsNullOrWhiteSpace(request.ToEmail))
                return BadRequest("ToEmail is required.");

            Dictionary<string, object> result = await _stickyNotesService.SendBackupToEmailAsync(request.ToEmail.Trim());
            return Ok(new { apiData = result });
        }
    }
}

