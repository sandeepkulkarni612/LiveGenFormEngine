using System.Text.Json;
using LiveGenFormEngineServer.Controllers;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

[TestFixture]
public sealed class AIControllerResponseTests
{
    [Test]
    public void PrefersChatCompletionMessageContent()
    {
        using var document = JsonDocument.Parse("""
            {
              "choices": [{
                "message": {
                  "content": "{\"title\":\"Final schema\"}",
                  "reasoning_content": "{\"title\":\"Reasoning schema\"}"
                }
              }]
            }
            """);

        var content = AIController.ExtractChatCompletionContent(document.RootElement);

        Assert.That(content, Is.EqualTo("{\"title\":\"Final schema\"}"));
    }

    [TestCase("reasoning_content")]
    [TestCase("reasoning")]
    public void FallsBackToOllamaReasoningWhenMessageContentIsEmpty(string propertyName)
    {
        using var document = JsonDocument.Parse(
            $$"""
            {
              "choices": [{
                "message": {
                  "content": "",
                  "{{propertyName}}": "{\"title\":\"Patient Intake\"}"
                }
              }]
            }
            """);

        var content = AIController.ExtractChatCompletionContent(document.RootElement);

        Assert.That(content, Is.EqualTo("{\"title\":\"Patient Intake\"}"));
    }

    [Test]
    public void FallsBackToCompletionText()
    {
        using var document = JsonDocument.Parse("""
            {
              "choices": [{
                "text": "{\"title\":\"Legacy schema\"}"
              }]
            }
            """);

        var content = AIController.ExtractChatCompletionContent(document.RootElement);

        Assert.That(content, Is.EqualTo("{\"title\":\"Legacy schema\"}"));
    }

    [Test]
    public void JsonRequestSkipsProseContentAndUsesReasoningJson()
    {
        using var document = JsonDocument.Parse("""
            {
              "choices": [{
                "message": {
                  "content": "Okay, I will generate the form.",
                  "reasoning_content": "{\"title\":\"Patient Intake\"}"
                }
              }]
            }
            """);

        var content = AIController.ExtractChatCompletionContent(
            document.RootElement,
            requireJsonResponse: true);

        Assert.That(content, Is.EqualTo("{\"title\":\"Patient Intake\"}"));
    }

    [Test]
    public void ReturnsNullWhenResponseHasNoUsableContent()
    {
        using var document = JsonDocument.Parse("""
            {
              "choices": [{
                "message": {
                  "content": " ",
                  "reasoning_content": null
                }
              }]
            }
            """);

        var content = AIController.ExtractChatCompletionContent(document.RootElement);

        Assert.That(content, Is.Null);
    }

    [Test]
    public void JsonRequestDoesNotReturnUnparseableRawContent()
    {
        using var document = JsonDocument.Parse("""
            {
              "choices": [{
                "message": {
                  "content": "O",
                  "reasoning_content": " "
                }
              }]
            }
            """);

        var content = AIController.ExtractChatCompletionContent(
            document.RootElement,
            requireJsonResponse: true);

        Assert.That(content, Is.Null);
    }
}
