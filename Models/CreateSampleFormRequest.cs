using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace LiveGenFormEngineServer.Models;

/// <summary>Payload for adding a generated form to the sample form catalog.</summary>
public sealed record CreateSampleFormRequest
{
    /// <summary>Display name for the sample form.</summary>
    [Required, StringLength(200, MinimumLength = 1)]
    public required string Name { get; init; }

    /// <summary>Description shown alongside the sample form.</summary>
    [Required]
    public required string Description { get; init; }

    /// <summary>Material icon name displayed for the sample form.</summary>
    [Required, StringLength(80, MinimumLength = 1)]
    public required string Icon { get; init; }

    /// <summary>Form schema containing a fields array.</summary>
    [Required]
    public required JsonElement Schema { get; init; }
}
