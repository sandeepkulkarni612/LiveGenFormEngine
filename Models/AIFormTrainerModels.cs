using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace LiveGenFormEngineServer.Models;

/// <summary>Saved AI trainer progress and examples for the authenticated user.</summary>
public sealed record AIFormTrainerStateResponse(
    int CurrentIndex,
    IReadOnlyList<AIFormTrainerReviewedPairResponse> ReviewedPairs);

/// <summary>A reviewed prompt and its approved LiveGen form schema.</summary>
public sealed record AIFormTrainerReviewedPairResponse(
    string Id,
    string Prompt,
    JsonElement Schema);

/// <summary>Request to persist the current prompt position.</summary>
public sealed record UpdateAIFormTrainerProgressRequest
{
    [Range(0, 99)]
    public required int CurrentIndex { get; init; }
}

/// <summary>Request to save an approved AI-generated form schema.</summary>
public sealed record SaveAIFormTrainerReviewedPairRequest
{
    [Required, MaxLength(20000)]
    public required string Prompt { get; init; }

    [Required]
    public required JsonElement Schema { get; init; }

    [Range(0, 99)]
    public required int CurrentIndex { get; init; }
}
