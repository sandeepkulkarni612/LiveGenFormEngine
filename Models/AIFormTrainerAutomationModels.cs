namespace LiveGenFormEngineServer.Models;

public sealed record AIFormTrainerAutomationStatusResponse(
    bool IsRunning,
    bool IsCompleted,
    int TotalPrompts,
    int CompletedPrompts,
    int FailedPrompts,
    int CurrentPromptIndex,
    string? CurrentPromptId,
    string? LastError,
    IReadOnlyList<string> Errors,
    DateTimeOffset? StartedAt,
    DateTimeOffset? CompletedAt);

public sealed record AIFormTrainerAutomationPrompt(
    string Id,
    string Prompt);

public sealed record AIFormTrainerAutomationCaller(
    string Schema,
    string Email);
