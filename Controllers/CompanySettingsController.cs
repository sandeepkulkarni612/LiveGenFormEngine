using System.ComponentModel.DataAnnotations;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers;

[Authorize]
[ApiController]
[Route("api/company-settings")]
public sealed class CompanySettingsController(ICompanySettingsService service) : ControllerBase
{
    [HttpGet]
    [EndpointSummary("Get company settings for the owner")]
    public async Task<ActionResult<CompanySettingsResponse>> Get(CancellationToken cancellationToken)
    {
        try { return Ok(await service.GetAsync(cancellationToken)); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpGet("branding")]
    [EndpointSummary("Get branding for the authenticated user's company")]
    public async Task<ActionResult<CompanyBrandingResponse>> Branding(CancellationToken cancellationToken)
    {
        try { return Ok(await service.GetBrandingAsync(cancellationToken)); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [AllowAnonymous]
    [HttpGet("public-branding")]
    [EndpointSummary("Get public branding for the current tenant domain")]
    [ProducesResponseType<CompanyBrandingResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CompanyBrandingResponse>> PublicBranding(CancellationToken cancellationToken)
    {
        var branding = await service.GetPublicBrandingAsync(Request.Host.Host, cancellationToken);
        return branding is null ? NotFound() : Ok(branding);
    }

    [HttpPut]
    [RequestSizeLimit(6 * 1024 * 1024)]
    [EndpointSummary("Update company settings and logo")]
    public async Task<ActionResult<CompanySettingsResponse>> Update(
        [FromBody] UpdateCompanySettingsRequest request, CancellationToken cancellationToken)
    {
        try { return Ok(await service.UpdateAsync(request, cancellationToken)); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (ValidationException ex) { return BadRequest(new ProblemDetails { Title = "Invalid company settings", Detail = ex.Message }); }
    }
}
