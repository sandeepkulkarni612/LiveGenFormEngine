using System.Text.Json;
using LiveGenFormEngineServer.Services;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

[TestFixture]
public sealed class AIFormChangeVerifierTests
{
    [Test]
    public void ParsesSatisfiedChangeReport()
    {
        var result = AIFormChangeVerifier.Parse(
            """{"isSatisfied":true,"missingChanges":[]}""");

        Assert.That(result.IsSatisfied, Is.True);
        Assert.That(result.MissingChanges, Is.Empty);
    }

    [Test]
    public void ParsesMissingChangeReport()
    {
        var result = AIFormChangeVerifier.Parse(
            """{"isSatisfied":false,"missingChanges":["Add the requested gender dropdown."]}""");

        Assert.That(result.IsSatisfied, Is.False);
        Assert.That(result.MissingChanges, Is.EqualTo(new[] { "Add the requested gender dropdown." }));
    }

    [Test]
    public void AcceptsReasonAndAdditionalVerifierMetadata()
    {
        var result = AIFormChangeVerifier.Parse(
            """{"satisfied":false,"reason":"The requested field is absent.","confidence":0.8}""");

        Assert.That(result.IsSatisfied, Is.False);
        Assert.That(result.MissingChanges, Is.EqualTo(new[] { "The requested field is absent." }));
    }

    [Test]
    public void TreatsContradictorySatisfiedResultAsUnsatisfied()
    {
        var result = AIFormChangeVerifier.Parse(
            """{"isSatisfied":true,"missingChanges":["A change is missing"]}""");

        Assert.That(result.IsSatisfied, Is.False);
        Assert.That(result.MissingChanges, Is.EqualTo(new[] { "A change is missing" }));
    }

    [Test]
    public void ProvidesFallbackWhenVerifierOmitsMissingDetails()
    {
        var result = AIFormChangeVerifier.Parse(
            """{"isSatisfied":false,"missingChanges":[]}""");

        Assert.That(result.IsSatisfied, Is.False);
        Assert.That(result.MissingChanges, Is.Not.Empty);
    }

    [TestCase("""{"isSatisfied":"yes","missingChanges":[]}""")]
    [TestCase("""{"isSatisfied":true,"missingChanges":[null]}""")]
    public void RejectsInvalidChangeReports(string json)
    {
        Assert.Throws<JsonException>(() => AIFormChangeVerifier.Parse(json));
    }
}
