using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class KnowledgeHubController : ControllerBase
    {
        private readonly KnowledgeHubService _knowledgeHubService;

        public KnowledgeHubController(KnowledgeHubService knowledgeHubService)
        {
            _knowledgeHubService = knowledgeHubService;
        }

        [HttpPost("AddArticle")]
        public async Task<IActionResult> AddArticle([FromBody] KnowledgeHubArticleUpsertModel article)
        {
            if (article == null)
                return BadRequest("Article payload is required.");

            Dictionary<string, object> result = await _knowledgeHubService.AddArticleAsync(article);
            return Ok(new { apiData = result });
        }

        [HttpPut("UpdateArticle/{recordId}")]
        public async Task<IActionResult> UpdateArticle(string recordId, [FromBody] KnowledgeHubArticleUpsertModel article)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            if (article == null)
                return BadRequest("Article payload is required.");

            Dictionary<string, object> result = await _knowledgeHubService.UpdateArticleAsync(parsedRecordId, article);
            return Ok(new { apiData = result });
        }

        [HttpDelete("DeleteArticle/{recordId}")]
        public async Task<IActionResult> DeleteArticle(string recordId)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            Dictionary<string, object> result = await _knowledgeHubService.DeleteArticleAsync(parsedRecordId);
            return Ok(new { apiData = result });
        }

        [HttpGet("ListArticles")]
        public async Task<IActionResult> ListArticles()
        {
            List<Dictionary<string, object>> result = await _knowledgeHubService.ListArticlesAsync();
            return Ok(new { apiData = result });
        }

        [AllowAnonymous]
        [HttpGet("PublicArticle/{recordId}")]
        public async Task<IActionResult> PublicArticle(string recordId)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            Dictionary<string, object>? result = await _knowledgeHubService.GetPublicArticleByIdAsync(parsedRecordId);
            if (result == null || result.Count == 0)
                return NotFound("Article not found.");

            return Ok(new { apiData = result });
        }
    }
}

