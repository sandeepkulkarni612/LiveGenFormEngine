using System.ComponentModel.DataAnnotations;

namespace LiveGenFormEngineServer.Models;

/// <summary>Step displayed in the form-specific Application Help guide.</summary>
public sealed record FormHelpStepResponse(
    Guid RecordId,
    string FormCode,
    int StepOrder,
    string Title,
    string ContentHtml,
    string Tips,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

/// <summary>Request to create a form-specific help step.</summary>
public sealed record CreateFormHelpStepRequest
{
    [Required, MaxLength(200)]
    public required string FormCode { get; init; }

    [Range(1, int.MaxValue)]
    public required int StepOrder { get; init; }

    [Required, MaxLength(200)]
    public required string Title { get; init; }

    [MaxLength(200000)]
    public string? ContentHtml { get; init; }

    [MaxLength(20000)]
    public string? Tips { get; init; }
}

/// <summary>Request to update a form-specific help step.</summary>
public sealed record UpdateFormHelpStepRequest
{
    [Range(1, int.MaxValue)]
    public required int StepOrder { get; init; }

    [Required, MaxLength(200)]
    public required string Title { get; init; }

    [MaxLength(200000)]
    public string? ContentHtml { get; init; }

    [MaxLength(20000)]
    public string? Tips { get; init; }
}
