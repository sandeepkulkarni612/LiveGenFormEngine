using LiveGenFormEngineServer.Services;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

[TestFixture]
public sealed class AIFormTrainerAutomationServiceTests
{
    [Test]
    public void ParsesTheExactHundredPromptAsset()
    {
        var content = string.Join(
            "\n",
            Enumerable.Range(1, 100)
                .Select(index =>
                    $$"""{"id":"form-prompt-{{index}}","prompt":"Prompt {{index}}"}"""));

        var prompts = AIFormTrainerAutomationService.ParsePrompts(content);

        Assert.That(prompts, Has.Count.EqualTo(100));
        Assert.That(prompts[0].Id, Is.EqualTo("form-prompt-1"));
        Assert.That(prompts[99].Prompt, Is.EqualTo("Prompt 100"));
    }

    [Test]
    public void RejectsDuplicatePromptIds()
    {
        var content = string.Join(
            "\n",
            Enumerable.Range(1, 100)
                .Select(index =>
                    $$"""{"id":"duplicate","prompt":"Prompt {{index}}"}"""));

        var exception = Assert.Throws<InvalidOperationException>(
            () => AIFormTrainerAutomationService.ParsePrompts(content));

        Assert.That(exception!.Message, Does.Contain("Prompt IDs must be unique"));
    }

    [Test]
    public void RejectsUnexpectedPromptCount()
    {
        var content = """
            {"id":"form-prompt-001","prompt":"Prompt 1"}
            {"id":"form-prompt-002","prompt":"Prompt 2"}
            """;

        var exception = Assert.Throws<InvalidOperationException>(
            () => AIFormTrainerAutomationService.ParsePrompts(content));

        Assert.That(exception!.Message, Does.Contain("Expected exactly 100"));
    }
}
