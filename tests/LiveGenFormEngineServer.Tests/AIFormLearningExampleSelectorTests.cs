using LiveGenFormEngineServer.Repositories;
using LiveGenFormEngineServer.Services;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

[TestFixture]
public sealed class AIFormLearningExampleSelectorTests
{
    [Test]
    public void SelectsApprovedSamplesMatchingPromptAndSchemaFields()
    {
        var samples = new[]
        {
            CreateSample(
                "patient-intake",
                "Patient Intake",
                "Personal details and medical history",
                """{"fields":[{"type":"text","name":"medicationName","label":"Current Medications"}]}""",
                2),
            CreateSample(
                "hvac-service",
                "HVAC Service",
                "Equipment inspection and temperature readings",
                """{"fields":[{"type":"number","name":"temperature","label":"Temperature"}]}""",
                1)
        };

        var selected = AIFormLearningExampleSelector.SelectRelevantExamples(
            "Create a patient form for current medications and medical history.",
            samples);

        Assert.That(selected.Select(sample => sample.FormCode), Is.EqualTo(new[] { "patient-intake" }));
    }

    [Test]
    public void SelectsNoExamplesWhenPromptHasNoRelevantTerms()
    {
        var samples = new[]
        {
            CreateSample(
                "patient-intake",
                "Patient Intake",
                "Personal details and medical history",
                """{"fields":[{"type":"text","name":"patientName","label":"Patient Name"}]}""",
                1)
        };

        var selected = AIFormLearningExampleSelector.SelectRelevantExamples(
            "Create a form",
            samples);

        Assert.That(selected, Is.Empty);
    }

    [Test]
    public void UsesCamelCaseSchemaFieldNamesWhenMatchingExamples()
    {
        var samples = new[]
        {
            CreateSample(
                "operations-form",
                "Operations Form",
                "Internal workflow",
                """{"fields":[{"type":"text","name":"emergencyContact","label":"Contact Person"}]}""",
                1)
        };

        var selected = AIFormLearningExampleSelector.SelectRelevantExamples(
            "Capture emergency contact details.",
            samples);

        Assert.That(selected.Select(sample => sample.FormCode), Is.EqualTo(new[] { "operations-form" }));
    }

    [Test]
    public void RetrievedPromptContextIncludesOnlyRelevantApprovedSchemas()
    {
        var samples = new[]
        {
            CreateSample(
                "patient-intake",
                "Patient Intake",
                "Personal details and medical history",
                """{"fields":[{"type":"text","name":"patientName","label":"Patient Name"}]}""",
                1),
            CreateSample(
                "hvac-service",
                "HVAC Service",
                "Equipment inspection and temperature readings",
                """{"fields":[{"type":"number","name":"temperature","label":"Temperature"}]}""",
                2)
        };

        var context = AIFormLearningExampleSelector.DescribeRelevantExamples(
            "Create a patient intake form.",
            samples);

        Assert.That(context, Does.Contain("user-approved examples"));
        Assert.That(context, Does.Contain("Patient Intake"));
        Assert.That(context, Does.Not.Contain("HVAC Service"));
        Assert.That(context, Does.Contain("patientName"));
    }

    private static SampleFormRecord CreateSample(
        string formCode,
        string name,
        string description,
        string schema,
        int sortOrder) =>
        new(formCode, name, description, "description", schema, sortOrder);
}
