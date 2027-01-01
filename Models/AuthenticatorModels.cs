using System.ComponentModel.DataAnnotations;

namespace LiveGenFormEngineServer.Models;

/// <summary>Registers a push-enabled LiveGen authenticator device.</summary>
public sealed record RegisterAuthenticatorDeviceRequest
{
    /// <summary>A user-chosen label for this device.</summary>
    [Required, StringLength(80, MinimumLength = 1)]
    public required string DeviceName { get; init; }

    /// <summary>The browser's Web Push subscription.</summary>
    [Required]
    public required WebPushSubscriptionRequest Subscription { get; init; }
}

/// <summary>Updates the current client's Web Push VAPID configuration.</summary>
public sealed record UpdateAuthenticatorSettingsRequest
{
    [Required, StringLength(512, MinimumLength = 1)]
    public required string VapidPublicKey { get; init; }

    [Required, StringLength(512, MinimumLength = 1)]
    public required string VapidPrivateKey { get; init; }

    [Required, StringLength(512, MinimumLength = 1)]
    public required string VapidSubject { get; init; }
}

/// <summary>Push endpoint and encryption keys returned by the browser.</summary>
public sealed record WebPushSubscriptionRequest
{
    /// <summary>The HTTPS push-service endpoint.</summary>
    [Required, StringLength(2048)]
    public required string Endpoint { get; init; }

    /// <summary>The client's P-256 public key.</summary>
    [Required, StringLength(256)]
    public required string P256dh { get; init; }

    /// <summary>The client's authentication secret.</summary>
    [Required, StringLength(256)]
    public required string Auth { get; init; }
}

/// <summary>A registered authenticator device.</summary>
public sealed record AuthenticatorDeviceResponse(
    Guid DeviceId,
    string DeviceName,
    DateTimeOffset CreatedAt,
    DateTimeOffset? LastUsedAt);

/// <summary>A pending login requiring approval from an enrolled device.</summary>
public sealed record AuthenticatorLoginChallenge(
    string ChallengeId,
    string ConfirmationCode,
    DateTimeOffset ExpiresAt);

/// <summary>Current state of a pending login request.</summary>
public sealed record AuthenticatorLoginStatusResponse(
    string Status,
    DateTimeOffset ExpiresAt);

/// <summary>Login context shown to the user on the authenticator device.</summary>
public sealed record AuthenticatorLoginDetailsResponse(
    string UserEmail,
    string DeviceName,
    string UserAgent,
    string IpAddress,
    DateTimeOffset RequestedAt,
    DateTimeOffset ExpiresAt);

/// <summary>Looks up a push-opened login request using its one-time device token.</summary>
public sealed record AuthenticatorLoginDetailsRequest
{
    /// <summary>The opaque ID returned to the browser at login.</summary>
    [Required, StringLength(64, MinimumLength = 40)]
    public required string ChallengeId { get; init; }

    /// <summary>A one-time token delivered only to the enrolled push device.</summary>
    [Required, StringLength(64, MinimumLength = 40)]
    public required string ApprovalToken { get; init; }
}

/// <summary>Approves or denies a pending login from an enrolled device.</summary>
public sealed record AuthenticatorLoginDecisionRequest
{
    /// <summary>The opaque ID returned to the browser at login.</summary>
    [Required, StringLength(64, MinimumLength = 40)]
    public required string ChallengeId { get; init; }

    /// <summary>A one-time token delivered only to the enrolled push device.</summary>
    [Required, StringLength(64, MinimumLength = 40)]
    public required string ApprovalToken { get; init; }

    /// <summary>Whether to approve the request.</summary>
    public required bool Approve { get; init; }

    /// <summary>The six-digit code shown by the portal; required for approval.</summary>
    [StringLength(6, MinimumLength = 6)]
    public string? ConfirmationCode { get; init; }
}

/// <summary>Completes a browser login after device approval.</summary>
public sealed record CompleteAuthenticatorLoginRequest
{
    /// <summary>The opaque ID returned to the browser at login.</summary>
    [Required, StringLength(64, MinimumLength = 40)]
    public required string ChallengeId { get; init; }
}