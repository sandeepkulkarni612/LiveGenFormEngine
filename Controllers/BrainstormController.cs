using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class BrainstormController : ControllerBase
    {
        private readonly BrainstormService _brainstormService;

        public BrainstormController(BrainstormService brainstormService)
        {
            _brainstormService = brainstormService;
        }

        [HttpPost("SaveIdea")]
        public async Task<IActionResult> SaveIdea([FromBody] BrainstormIdeaUpsertModel idea)
        {
            if (idea == null)
                return BadRequest("Idea payload is required.");

            Dictionary<string, object> result = await _brainstormService.SaveIdeaAsync(idea);
            return Ok(new { apiData = result });
        }

        [HttpPost("ListIdeas")]
        public async Task<IActionResult> ListIdeas([FromBody] BrainstormSearchModel? search)
        {
            List<Dictionary<string, object>> result = await _brainstormService.ListIdeasAsync(search);
            return Ok(new { apiData = result });
        }

        [HttpDelete("DeleteIdea/{ideaRecordId}")]
        public async Task<IActionResult> DeleteIdea(string ideaRecordId)
        {
            if (!Guid.TryParse(ideaRecordId, out Guid parsedIdeaRecordId))
                return BadRequest("Invalid ideaRecordId format.");

            Dictionary<string, object> result = await _brainstormService.DeleteIdeaAsync(parsedIdeaRecordId);
            return Ok(new { apiData = result });
        }

        [HttpPost("AddComment/{ideaRecordId}")]
        public async Task<IActionResult> AddComment(string ideaRecordId, [FromBody] BrainstormIdeaCommentCreateModel comment)
        {
            if (!Guid.TryParse(ideaRecordId, out Guid parsedIdeaRecordId))
                return BadRequest("Invalid ideaRecordId format.");

            if (comment == null || string.IsNullOrWhiteSpace(comment.CommentText))
                return BadRequest("CommentText is required.");

            Dictionary<string, object> result = await _brainstormService.AddCommentAsync(parsedIdeaRecordId, comment);
            return Ok(new { apiData = result });
        }

        [HttpGet("ListComments/{ideaRecordId}")]
        public async Task<IActionResult> ListComments(string ideaRecordId)
        {
            if (!Guid.TryParse(ideaRecordId, out Guid parsedIdeaRecordId))
                return BadRequest("Invalid ideaRecordId format.");

            List<Dictionary<string, object>> result = await _brainstormService.ListCommentsAsync(parsedIdeaRecordId);
            return Ok(new { apiData = result });
        }

        [HttpPost("Vote/{ideaRecordId}")]
        public async Task<IActionResult> Vote(string ideaRecordId, [FromBody] BrainstormVoteModel vote)
        {
            if (!Guid.TryParse(ideaRecordId, out Guid parsedIdeaRecordId))
                return BadRequest("Invalid ideaRecordId format.");

            Dictionary<string, object> result = await _brainstormService.CastVoteAsync(parsedIdeaRecordId, vote?.Upvote ?? true);
            return Ok(new { apiData = result });
        }

        [HttpPost("ConvertToTask/{ideaRecordId}")]
        public async Task<IActionResult> ConvertToTask(string ideaRecordId, [FromBody] BrainstormTaskConversionModel model)
        {
            if (!Guid.TryParse(ideaRecordId, out Guid parsedIdeaRecordId))
                return BadRequest("Invalid ideaRecordId format.");

            Dictionary<string, object> result = await _brainstormService.ConvertToTaskAsync(parsedIdeaRecordId, model?.KanbanStatus);
            return Ok(new { apiData = result });
        }

        [HttpGet("ListNotifications")]
        public async Task<IActionResult> ListNotifications()
        {
            List<Dictionary<string, object>> result = await _brainstormService.ListNotificationsAsync();
            return Ok(new { apiData = result });
        }

        [HttpPut("MarkNotificationAsRead/{notificationRecordId}")]
        public async Task<IActionResult> MarkNotificationAsRead(string notificationRecordId)
        {
            if (!Guid.TryParse(notificationRecordId, out Guid parsedNotificationRecordId))
                return BadRequest("Invalid notificationRecordId format.");

            Dictionary<string, object> result = await _brainstormService.MarkNotificationAsReadAsync(parsedNotificationRecordId);
            return Ok(new { apiData = result });
        }

        [HttpGet("IdeaHistory/{ideaRecordId}")]
        public async Task<IActionResult> IdeaHistory(string ideaRecordId)
        {
            if (!Guid.TryParse(ideaRecordId, out Guid parsedIdeaRecordId))
                return BadRequest("Invalid ideaRecordId format.");

            List<Dictionary<string, object>> result = await _brainstormService.GetIdeaHistoryAsync(parsedIdeaRecordId);
            return Ok(new { apiData = result });
        }

        [HttpGet("ExportBoard")]
        public async Task<IActionResult> ExportBoard([FromQuery] string? boardCode)
        {
            (byte[] content, string fileName) = await _brainstormService.ExportBoardAsync(boardCode);
            return File(content, "application/json", fileName);
        }
    }
}

