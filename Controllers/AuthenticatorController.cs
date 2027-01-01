using System.Security.Claims;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AuthenticatorController : ControllerBase
{
    private readonly IAuthenticatorService _authenticatorService;
    private readonly LoginService _loginService;
    private readonly ILogger<AuthenticatorController> _logger;

    public AuthenticatorController(
        IAuthenticatorService authenticatorService,
        LoginService loginService,
        ILogger<AuthenticatorController> logger)
    {
        _authenticatorService = authenticatorService;
        _loginService = loginService;
        _logger = logger;
    }

    /// <summary>Returns the public VAPID key used by this PWA to register for push.</summary>
    [Authorize]
    [HttpGet("vapid-public-key")]
    [ProducesResponseType(typeof(object), StatusCodes.Status200OK)]
    public async Task<ActionResult> GetVapidPublicKey(CancellationToken cancellationToken)
    {
        var clientId = GetCurrentUserClientId();
        if (clientId is null)
        {
            return Unauthorized();
        }

        return Ok(new { publicKey = await _authenticatorService.GetVapidPublicKeyAsync(clientId.Value, cancellationToken) });
    }

    /// <summary>Updates VAPID credentials for the current client. Admin role required.</summary>
    [Authorize]
    [HttpPut("settings")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> UpdateSettings(
        UpdateAuthenticatorSettingsRequest request,
        CancellationToken cancellationToken)
    {
        if (!string.Equals(User.FindFirst("RoleName")?.Value, "Admin", StringComparison.OrdinalIgnoreCase))
        {
            return Forbid();
        }

        var clientId = GetCurrentUserClientId();
        if (clientId is null)
        {
            return Unauthorized();
        }

        await _authenticatorService.SaveVapidSettingsAsync(clientId.Value, request, cancellationToken);
        return NoContent();
    }

    /// <summary>Registers or refreshes the current user's push-enabled authenticator device.</summary>
    [Authorize]
    [HttpPost("devices")]
    [ProducesResponseType(typeof(object), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult> RegisterDevice(
        RegisterAuthenticatorDeviceRequest request,
        CancellationToken cancellationToken)
    {
        var userEmail = GetCurrentUserEmail();
        var clientId = GetCurrentUserClientId();
        if (userEmail is null || clientId is null)
        {
            return Unauthorized();
        }

        var deviceId = await _authenticatorService.RegisterDeviceAsync(clientId.Value, userEmail, request, cancellationToken);
        return CreatedAtAction(nameof(GetDevices), new { }, new { deviceId });
    }

    /// <summary>Lists active authenticator devices belonging to the current user.</summary>
    [Authorize]
    [HttpGet("devices")]
    [ProducesResponseType(typeof(IReadOnlyList<AuthenticatorDeviceResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AuthenticatorDeviceResponse>>> GetDevices(
        CancellationToken cancellationToken)
    {
        var userEmail = GetCurrentUserEmail();
        var clientId = GetCurrentUserClientId();
        if (userEmail is null || clientId is null)
        {
            return Unauthorized();
        }

        return Ok(await _authenticatorService.GetDevicesAsync(clientId.Value, userEmail, cancellationToken));
    }

    /// <summary>Revokes one authenticator device belonging to the current user.</summary>
    [Authorize]
    [HttpDelete("devices/{deviceId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RevokeDevice(Guid deviceId, CancellationToken cancellationToken)
    {
        var userEmail = GetCurrentUserEmail();
        var clientId = GetCurrentUserClientId();
        if (userEmail is null || clientId is null)
        {
            return Unauthorized();
        }

        return await _authenticatorService.RevokeDeviceAsync(clientId.Value, userEmail, deviceId, cancellationToken)
            ? NoContent()
            : NotFound();
    }

    /// <summary>Returns limited details for a login request opened from a push notification.</summary>
    [AllowAnonymous]
    [HttpPost("login-requests/details")]
    [ProducesResponseType(typeof(AuthenticatorLoginDetailsResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AuthenticatorLoginDetailsResponse>> GetLoginRequestDetails(
        AuthenticatorLoginDetailsRequest request,
        CancellationToken cancellationToken)
    {
        var details = await _authenticatorService.GetLoginRequestDetailsAsync(
            request.ChallengeId, request.ApprovalToken, cancellationToken);
        return details is null ? NotFound() : Ok(details);
    }

    /// <summary>Approves or denies a login request from its enrolled push device.</summary>
    [AllowAnonymous]
    [HttpPost("login-requests/decision")]
    [ProducesResponseType(typeof(object), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> DecideLoginRequest(
        AuthenticatorLoginDecisionRequest request,
        CancellationToken cancellationToken)
    {
        var status = await _authenticatorService.DecideLoginRequestAsync(request, cancellationToken);
        return status switch
        {
            null => NotFound(),
            "invalid_code" => BadRequest(new { message = "The confirmation code is incorrect or the request has expired." }),
            _ => Ok(new { status })
        };
    }

    /// <summary>Returns the status of a short-lived portal login request.</summary>
    [AllowAnonymous]
    [HttpGet("login-requests/{challengeId}/status")]
    [ProducesResponseType(typeof(AuthenticatorLoginStatusResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AuthenticatorLoginStatusResponse>> GetLoginRequestStatus(
        string challengeId,
        CancellationToken cancellationToken)
    {
        var status = await _authenticatorService.GetLoginRequestStatusAsync(challengeId, cancellationToken);
        return status is null ? NotFound() : Ok(status);
    }

    /// <summary>Cancels a pending portal login request.</summary>
    [AllowAnonymous]
    [HttpPost("login-requests/cancel")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CancelLoginRequest(
        CompleteAuthenticatorLoginRequest request,
        CancellationToken cancellationToken)
    {
        return await _authenticatorService.CancelLoginRequestAsync(request.ChallengeId, cancellationToken)
            ? NoContent()
            : NotFound();
    }

    /// <summary>Completes the portal login after its authenticator request was approved.</summary>
    [AllowAnonymous]
    [HttpPost("login-requests/complete")]
    [ProducesResponseType(typeof(object), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult> CompleteLogin(
        CompleteAuthenticatorLoginRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _loginService.CompleteAuthenticatorLoginAsync(
                request.ChallengeId, cancellationToken);
            return result is null ? Unauthorized() : Ok(new { apiData = result });
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Authenticator-approved login could not be completed.");
            return StatusCode(StatusCodes.Status500InternalServerError,
                new { message = "The approved sign-in could not be completed." });
        }
    }

    private string? GetCurrentUserEmail() =>
        User.FindFirst("UserEmail")?.Value
        ?? User.FindFirst(ClaimTypes.Email)?.Value
        ?? User.FindFirst("email")?.Value
        ?? User.Identity?.Name;

    private int? GetCurrentUserClientId()
    {
        var clientId = User.FindFirst("ClientId")?.Value;
        return int.TryParse(clientId, out var value) && value > 0 ? value : null;
    }
}