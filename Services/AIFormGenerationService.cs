using System.Text.Json;
using LiveGenFormEngineServer.Controllers;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Services;

public interface IAIFormGenerationService
{
    Task<JsonElement> GenerateFormAsync(
        string description,
        CancellationToken cancellationToken);
}

public sealed class AIFormGenerationService(AIController controller) : IAIFormGenerationService
{
    public async Task<JsonElement> GenerateFormAsync(
        string description,
        CancellationToken cancellationToken)
    {
        var result = await controller.GenerateForm(
            new GenerateFormRequest { Description = description },
            cancellationToken);

        if (result is OkObjectResult ok &&
            ok.Value is not null)
        {
            return JsonSerializer.SerializeToElement(ok.Value);
        }

        var error = result switch
        {
            ObjectResult objectResult => objectResult.Value?.ToString(),
            _ => result.GetType().Name
        };
        throw new InvalidOperationException(
            string.IsNullOrWhiteSpace(error)
                ? "AI form generation failed."
                : $"AI form generation failed: {error}");
    }
}
