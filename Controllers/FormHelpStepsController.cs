using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public sealed class FormHelpStepsController(IFormHelpStepService service) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<FormHelpStepResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<FormHelpStepResponse>>> GetByForm(
        [FromQuery] string formCode,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(await service.GetByFormAsync(formCode, cancellationToken));
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid form code", Detail = exception.Message });
        }
    }

    [HttpGet("{recordId:guid}")]
    [ProducesResponseType(typeof(FormHelpStepResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<FormHelpStepResponse>> GetById(
        Guid recordId,
        CancellationToken cancellationToken)
    {
        try
        {
            var step = await service.GetByIdAsync(recordId, cancellationToken);
            return step is null ? NotFound() : Ok(step);
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
    }

    [HttpPost]
    [ProducesResponseType(typeof(FormHelpStepResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<FormHelpStepResponse>> Create(
        [FromBody] CreateFormHelpStepRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var step = await service.CreateAsync(request, cancellationToken);
            return CreatedAtAction(nameof(GetById), new { recordId = step.RecordId }, step);
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid help step", Detail = exception.Message });
        }
    }

    [HttpPut("{recordId:guid}")]
    [ProducesResponseType(typeof(FormHelpStepResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<FormHelpStepResponse>> Update(
        Guid recordId,
        [FromBody] UpdateFormHelpStepRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var step = await service.UpdateAsync(recordId, request, cancellationToken);
            return step is null ? NotFound() : Ok(step);
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid help step", Detail = exception.Message });
        }
    }

    [HttpDelete("{recordId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid recordId, CancellationToken cancellationToken)
    {
        try
        {
            return await service.DeleteAsync(recordId, cancellationToken) ? NoContent() : NotFound();
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
    }
}
