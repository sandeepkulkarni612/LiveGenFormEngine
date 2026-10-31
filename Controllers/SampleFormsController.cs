using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers;

/// <summary>Provides the reusable sample form catalog.</summary>
[Authorize]
[ApiController]
[Route("api/[controller]")]
public sealed class SampleFormsController(ISampleFormsService sampleFormsService) : ControllerBase
{
    /// <summary>Returns all active sample forms, including their JSON schemas.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<SampleFormResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<SampleFormResponse>>> GetAll(
        CancellationToken cancellationToken)
    {
        var forms = await sampleFormsService.GetAllAsync(cancellationToken);
        return Ok(forms);
    }

    /// <summary>Returns an active sample form by its catalog code.</summary>
    [HttpGet("{formCode}")]
    [ProducesResponseType(typeof(SampleFormResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SampleFormResponse>> GetByCode(
        string formCode,
        CancellationToken cancellationToken)
    {
        var form = await sampleFormsService.GetByCodeAsync(formCode, cancellationToken);
        return form is null ? NotFound() : Ok(form);
    }

    /// <summary>Adds a generated form to the active sample form catalog.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(SampleFormResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<SampleFormResponse>> Create(
        [FromBody] CreateSampleFormRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Schema.ValueKind != JsonValueKind.Object ||
            !request.Schema.TryGetProperty("fields", out var fields) ||
            fields.ValueKind != JsonValueKind.Array)
        {
            ModelState.AddModelError(nameof(request.Schema), "Schema must be an object containing a fields array.");
            return ValidationProblem(ModelState);
        }

        var form = await sampleFormsService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetByCode), new { formCode = form.FormCode }, form);
    }
}
