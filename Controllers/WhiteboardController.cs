using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class WhiteboardController : ControllerBase
    {
        private readonly WhiteboardService _whiteboardService;

        public WhiteboardController(WhiteboardService whiteboardService)
        {
            _whiteboardService = whiteboardService;
        }

        [HttpPost("SaveBoard")]
        public async Task<IActionResult> SaveBoard([FromBody] WhiteboardUpsertModel board)
        {
            if (board == null)
                return BadRequest("Whiteboard payload is required.");

            Dictionary<string, object> result = await _whiteboardService.SaveBoardAsync(board);
            return Ok(new { apiData = result });
        }

        [HttpGet("ListBoards")]
        public async Task<IActionResult> ListBoards()
        {
            List<Dictionary<string, object>> result = await _whiteboardService.ListBoardsAsync();
            return Ok(new { apiData = result });
        }

        [HttpGet("GetBoard/{recordId}")]
        public async Task<IActionResult> GetBoard(string recordId)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            Dictionary<string, object>? result = await _whiteboardService.GetBoardByIdAsync(parsedRecordId);
            if (result == null)
                return NotFound(new { apiData = new { message = "Whiteboard not found" } });

            return Ok(new { apiData = result });
        }

        [HttpDelete("DeleteBoard/{recordId}")]
        public async Task<IActionResult> DeleteBoard(string recordId)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            Dictionary<string, object> result = await _whiteboardService.DeleteBoardAsync(parsedRecordId);
            return Ok(new { apiData = result });
        }

        [HttpPost("AddComment/{recordId}")]
        public async Task<IActionResult> AddComment(string recordId, [FromBody] WhiteboardCommentCreateModel comment)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            if (comment == null || string.IsNullOrWhiteSpace(comment.CommentText))
                return BadRequest("CommentText is required.");

            Dictionary<string, object> result = await _whiteboardService.AddCommentAsync(parsedRecordId, comment);
            return Ok(new { apiData = result });
        }

        [HttpGet("ListComments/{recordId}")]
        public async Task<IActionResult> ListComments(string recordId)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            List<Dictionary<string, object>> result = await _whiteboardService.ListCommentsAsync(parsedRecordId);
            return Ok(new { apiData = result });
        }
    }
}

