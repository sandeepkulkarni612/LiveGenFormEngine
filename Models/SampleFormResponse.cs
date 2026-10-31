using System.Text.Json;

namespace LiveGenFormEngineServer.Models;

/// <summary>A reusable sample form schema available to the form gallery.</summary>
public sealed record SampleFormResponse(
    string FormCode,
    string Name,
    string Description,
    string Icon,
    JsonElement Schema,
    int SortOrder);
