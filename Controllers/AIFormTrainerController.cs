using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public sealed class AIFormTrainerController(IAIFormTrainerService service) : ControllerBase
{
    [HttpGet("state")]
    [EndpointSummary("Get saved AI trainer state")]
    [EndpointDescription("Returns the authenticated user's current prompt and approved examples from their tenant.")]
    [ProducesResponseType(typeof(AIFormTrainerStateResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<AIFormTrainerStateResponse>> GetState(
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(await service.GetStateAsync(cancellationToken));
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
    }

    [HttpPut("progress")]
    [EndpointSummary("Save AI trainer progress")]
    [EndpointDescription("Persists the current zero-based prompt position for the authenticated user.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> SaveProgress(
        [FromBody] UpdateAIFormTrainerProgressRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            await service.SaveProgressAsync(request.CurrentIndex, cancellationToken);
            return NoContent();
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid trainer progress", Detail = exception.Message });
        }
    }

    [HttpPut("reviewed-pairs/{promptId}")]
    [EndpointSummary("Save an approved AI trainer example")]
    [EndpointDescription("Upserts a reviewed prompt and schema, and saves the user's current prompt position atomically.")]
    [ProducesResponseType(typeof(AIFormTrainerReviewedPairResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<AIFormTrainerReviewedPairResponse>> SaveReviewedPair(
        string promptId,
        [FromBody] SaveAIFormTrainerReviewedPairRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var pair = await service.SaveReviewedPairAsync(promptId, request, cancellationToken);
            return Ok(pair);
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid reviewed example", Detail = exception.Message });
        }
    }
}
