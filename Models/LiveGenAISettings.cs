namespace LiveGenFormEngineServer.Models;

public sealed record LiveGenAISettings(
    string BaseUrl,
    string Model,
    string? ApiKey,
    double Temperature,
    int MaxTokens);
