using System.Text.Json;
using LiveGenFormEngineServer.Models;

namespace LiveGenFormEngineServer.Services;

public interface IAIFormTrainerAutomationService
{
    AIFormTrainerAutomationStatusResponse GetStatus();
    bool StartBuildAll(string userSchemaName, string userEmail);
}

public sealed class AIFormTrainerAutomationService(
    IServiceScopeFactory scopeFactory,
    IWebHostEnvironment environment,
    ILogger<AIFormTrainerAutomationService> logger) : IAIFormTrainerAutomationService
{
    private const int PromptCount = 100;
    private readonly object _statusLock = new();
    private AIFormTrainerAutomationStatusResponse _status =
        new(false, false, 0, 0, 0, -1, null, null, [], null, null);
    private AIFormTrainerAutomationCaller? _caller;

    public AIFormTrainerAutomationStatusResponse GetStatus()
    {
        lock (_statusLock)
            return _status;
    }

    public bool StartBuildAll(string userSchemaName, string userEmail)
    {
        var schema = userSchemaName?.Trim();
        var email = userEmail?.Trim();
        if (string.IsNullOrWhiteSpace(schema) || string.IsNullOrWhiteSpace(email))
            throw new ArgumentException("Authenticated user identity is unavailable.");

        lock (_statusLock)
        {
            if (_status.IsRunning)
                return false;

            _status = new AIFormTrainerAutomationStatusResponse(
                true,
                false,
                0,
                0,
                0,
                -1,
                null,
                null,
                [],
                DateTimeOffset.UtcNow,
                null);
            _caller = new AIFormTrainerAutomationCaller(schema, email);
        }

        _ = Task.Run(RunBuildAllAsync);
        return true;
    }

    public static IReadOnlyList<AIFormTrainerAutomationPrompt> ParsePrompts(string content)
    {
        var prompts = content.Split(["\r\n", "\n"], StringSplitOptions.RemoveEmptyEntries)
            .Select((line, index) =>
            {
                try
                {
                    using var document = JsonDocument.Parse(line);
                    var root = document.RootElement;
                    if (!root.TryGetProperty("id", out var id) ||
                        !root.TryGetProperty("prompt", out var prompt) ||
                        id.ValueKind != JsonValueKind.String ||
                        prompt.ValueKind != JsonValueKind.String)
                    {
                        throw new InvalidOperationException(
                            $"Prompt line {index + 1} must contain string id and prompt properties.");
                    }

                    var idValue = id.GetString()?.Trim();
                    var promptValue = prompt.GetString()?.Trim();
                    if (string.IsNullOrWhiteSpace(idValue) ||
                        string.IsNullOrWhiteSpace(promptValue))
                    {
                        throw new InvalidOperationException(
                            $"Prompt line {index + 1} contains an empty id or prompt.");
                    }

                    return new AIFormTrainerAutomationPrompt(idValue, promptValue);
                }
                catch (JsonException exception)
                {
                    throw new InvalidOperationException(
                        $"Prompt line {index + 1} is not valid JSON.",
                        exception);
                }
            })
            .ToArray();

        if (prompts.Length != PromptCount)
            throw new InvalidOperationException(
                $"Expected exactly {PromptCount} prompts, found {prompts.Length}.");
        if (prompts.Select(prompt => prompt.Id).Distinct(StringComparer.Ordinal).Count() != PromptCount)
            throw new InvalidOperationException("Prompt IDs must be unique.");

        return prompts;
    }

    private async Task RunBuildAllAsync()
    {
        AIFormTrainerAutomationCaller caller;
        lock (_statusLock)
        {
            caller = _caller ??
                throw new InvalidOperationException("Automatic trainer caller context is unavailable.");
        }

        try
        {
            var prompts = LoadPrompts();
            UpdateStatus(status => status with
            {
                TotalPrompts = prompts.Count,
                CurrentPromptIndex = 0
            });

            for (var index = 0; index < prompts.Count; index++)
            {
                var prompt = prompts[index];
                UpdateStatus(status => status with
                {
                    CurrentPromptIndex = index,
                    CurrentPromptId = prompt.Id
                });

                try
                {
                    await GenerateAndSaveAsync(
                        prompt,
                        index,
                        caller,
                        CancellationToken.None);
                    UpdateStatus(status => status with
                    {
                        CompletedPrompts = status.CompletedPrompts + 1,
                        LastError = null
                    });
                }
                catch (Exception exception)
                {
                    logger.LogError(
                        exception,
                        "Automatic AI trainer failed prompt {PromptId} at index {PromptIndex}.",
                        prompt.Id,
                        index);
                    UpdateStatus(status => status with
                    {
                        FailedPrompts = status.FailedPrompts + 1,
                        LastError = exception.Message,
                        Errors = status.Errors.Append(
                            $"{prompt.Id}: {exception.Message}").ToArray()
                    });
                }
            }

            UpdateStatus(status => status with
            {
                IsRunning = false,
                IsCompleted = true,
                CurrentPromptIndex = prompts.Count - 1,
                CurrentPromptId = null,
                CompletedAt = DateTimeOffset.UtcNow
            });
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Automatic AI trainer build failed.");
            UpdateStatus(status => status with
            {
                IsRunning = false,
                IsCompleted = true,
                LastError = exception.Message,
                Errors = status.Errors.Append(exception.Message).ToArray(),
                CompletedAt = DateTimeOffset.UtcNow
            });
        }
    }

    private async Task GenerateAndSaveAsync(
        AIFormTrainerAutomationPrompt prompt,
        int promptIndex,
        AIFormTrainerAutomationCaller caller,
        CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var generationService =
            scope.ServiceProvider.GetRequiredService<IAIFormGenerationService>();
        var trainerService =
            scope.ServiceProvider.GetRequiredService<IAIFormTrainerService>();

        var schema = await generationService.GenerateFormAsync(
            prompt.Prompt,
            cancellationToken);
        await trainerService.SaveReviewedPairForCallerAsync(
            prompt.Id,
            new SaveAIFormTrainerReviewedPairRequest
            {
                Prompt = prompt.Prompt,
                Schema = schema,
                CurrentIndex = promptIndex
            },
            caller.Schema,
            caller.Email,
            cancellationToken);
    }

    private IReadOnlyList<AIFormTrainerAutomationPrompt> LoadPrompts()
    {
        var candidates = new[]
        {
            Path.Combine(
                environment.ContentRootPath,
                "ClientApplicationV3",
                "public",
                "livegen-form-prompts.jsonl"),
            Path.Combine(
                environment.ContentRootPath,
                "frontend",
                "current",
                "browser",
                "livegen-form-prompts.jsonl"),
            Path.Combine(
                environment.ContentRootPath,
                "livegen-form-prompts.jsonl")
        };
        var promptFile = candidates.FirstOrDefault(File.Exists);
        if (promptFile is null)
            throw new FileNotFoundException(
                "Could not find livegen-form-prompts.jsonl in the application or frontend paths.");

        return ParsePrompts(File.ReadAllText(promptFile));
    }

    private void UpdateStatus(
        Func<AIFormTrainerAutomationStatusResponse,
            AIFormTrainerAutomationStatusResponse> update)
    {
        lock (_statusLock)
            _status = update(_status);
    }
}
