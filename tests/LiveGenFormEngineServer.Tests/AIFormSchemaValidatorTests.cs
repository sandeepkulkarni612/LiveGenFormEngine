using System.Text.Json;
using LiveGenFormEngineServer.Services;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

[TestFixture]
public sealed class AIFormSchemaValidatorTests
{
    private static readonly string[] ControlTypes =
    [
        "text", "email", "password", "url", "number", "tel", "date", "time", "textarea",
        "select", "radio", "checkbox", "toggle", "multiselect", "range", "datetime", "file",
        "photowithcomment", "documentwithexpiration", "documentwithexpirationandremarknote",
        "gps", "webcamphoto", "imageannotation", "hidden", "colorpicker", "currency", "otp",
        "duration", "daterange", "tags", "rating", "buttongroup", "cardselect", "autocomplete",
        "cascadeselect", "formula", "counter", "qrcodedisplay", "heading", "statusbadge", "matrix",
        "progressbar", "voiceinput", "barcodescanner", "signature", "section", "repeater",
        "repeatable-section"
    ];

    private static readonly (string Type, string Pattern)[] ValidationPatterns =
    [
        ("Email", "^[^@]+@[^@]+$"),
        ("Custom", "custom")
    ];

    private string[] _sampleSchemas = [];

    [SetUp]
    public void SetUp()
    {
        _sampleSchemas = Directory.GetFiles(
                Path.Combine(AppContext.BaseDirectory, "sampleforms"),
                "*.json")
            .Select(File.ReadAllText)
            .ToArray();
    }

    [Test]
    public void AcceptsEveryCheckedInSampleForm()
    {
        Assert.That(_sampleSchemas, Is.Not.Empty);
        foreach (var schemaJson in _sampleSchemas)
        {
            using var document = JsonDocument.Parse(schemaJson);
            var errors = Validate(document.RootElement);

            Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
        }
    }

    [Test]
    public void RejectsUnsupportedPropertiesAtNestedPaths()
    {
        using var document = Parse("""
            {
              "formTitle": "Example",
              "fields": [{
                "type": "section",
                "name": "details",
                "label": "Details",
                "fields": [{
                  "type": "text",
                  "name": "email",
                  "label": "Email",
                  "conditional": { "visibleWhen": "status" }
                }]
              }]
            }
            """);

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("$.fields[0].fields[0].conditional"));
    }

    [Test]
    public void RejectsUnknownRootProperties()
    {
        using var document = Parse("""
            {"formTitle":"Example","fields":[{"type":"text","name":"name","label":"Name"}],"customMetadata":{}}
            """);

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("$.customMetadata"));
    }

    [Test]
    public void RejectsControlTypesNotConfiguredInDatabase()
    {
        using var document = Parse("""
            {"formTitle":"Example","fields":[{"type":"text","name":"name","label":"Name"}]}
            """);

        var errors = Validate(document.RootElement, supportedControlTypes: ["email"]);

        Assert.That(errors, Has.Some.Contains("$.fields[0].type"));
    }

    [Test]
    public void RejectsDatabaseControlsNotSupportedByRenderer()
    {
        using var document = Parse("""
            {"formTitle":"Example","fields":[{"type":"fileupload","name":"upload","label":"Upload"}]}
            """);

        var errors = Validate(document.RootElement, supportedControlTypes: ["fileupload"]);

        Assert.That(errors, Has.Some.Contains("$.fields[0].type"));
    }

    [Test]
    public void RejectsCaseInsensitiveDuplicateNamesAcrossNestedContainers()
    {
        var samples = new[]
        {
            """
            {"fields":[{"type":"section","name":"section","label":"Section","fields":[{"type":"text","name":"other","label":"Other"}]}]}
            """
        };
        using var document = Parse("""
            {
              "formTitle": "Example",
              "fields": [
                {"type":"text","name":"email","label":"Email"},
                {"type":"section","name":"details","label":"Details","fields":[
                  {"type":"repeater","name":"contacts","label":"Contacts","fields":[
                    {"type":"text","name":"EMAIL","label":"Duplicate"}
                  ]}
                ]}
              ]
            }
            """);

        var errors = Validate(document.RootElement, samples: samples);

        Assert.That(errors, Has.Some.Contains("$.fields[1].fields[0].fields[0].name"));
    }

    [Test]
    public void AcceptsRequiredFlagAndRejectsMalformedRequiredValidation()
    {
        using var validDocument = Parse("""
            {"formTitle":"Example","fields":[{"type":"text","name":"email","label":"Email","isRequired":true}]}
            """);
        using var invalidDocument = Parse("""
            {"formTitle":"Example","fields":[{"type":"text","name":"email","label":"Email","isRequired":"yes"}]}
            """);

        Assert.That(Validate(validDocument.RootElement), Is.Empty);
        Assert.That(
            Validate(invalidDocument.RootElement),
            Has.Some.Contains("$.fields[0].isRequired"));
    }

    [Test]
    public void RequiresATitleWhenValidatingANewForm()
    {
        using var document = Parse("""
            {"fields":[{"type":"text","name":"name","label":"Name"}]}
            """);

        var errors = AIFormSchemaValidator.Validate(
            document.RootElement,
            ControlTypes,
            ValidationPatterns,
            _sampleSchemas,
            requireFormTitle: true);

        Assert.That(errors, Has.Some.Contains("$.formTitle or $.title"));
    }

    [Test]
    public void ControlSelectionGuideCoversEveryRendererControl()
    {
        var controls = ControlTypes
            .Select(type => (Label: type, Type: type))
            .ToArray();

        var guide = AIFormSchemaValidator.DescribeSupportedControlTypes(controls);

        foreach (var type in ControlTypes)
            Assert.That(guide, Does.Contain($"- {type} ({type}):"));
        Assert.That(guide, Does.Contain("gps (gps): browser geolocation"));
        Assert.That(guide, Does.Contain("signature (signature): a drawn mouse/touch signature"));
        Assert.That(guide, Does.Contain("tags (tags): a free-form list"));
    }

    [Test]
    public void DetectsExplicitlyRequestedSpecializedControlsWithoutMatchingTextFallbacks()
    {
        var controls = ControlTypes
            .Select(type => (Label: type, Type: type))
            .ToArray();

        var requested = AIFormSchemaValidator.FindExplicitlyRequestedControlTypes(
            "Add a GPS location control, a signature field, tags, and a date and time field.",
            controls);

        Assert.That(
            requested.Select(control => control.Type),
            Is.EquivalentTo(new[] { "gps", "signature", "tags", "datetime" }));
    }

    [Test]
    public void RepairsTextFallbackWhenExplicitlyRequestedSignatureIsIdentifiedByLabel()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            {
              "title": "Approval",
              "fields": [{
                "type": "section",
                "name": "approval",
                "label": "Approval",
                "fields": [{
                  "type": "text",
                  "name": "customerSignature",
                  "label": "Customer Signature"
                }]
              }]
            }
            """)!;

        var repairs = AIFormSchemaRepair.NormalizeExplicitSignatureFallbacks(
            schema,
            [("Signature", "signature")]);

        Assert.That(schema["fields"]![0]!["fields"]![0]!["type"]!.GetValue<string>(), Is.EqualTo("signature"));
        Assert.That(repairs, Has.Count.EqualTo(1));
    }

    [Test]
    public void RejectsExplicitlyRequestedSignatureWhenGeneratedSchemaContainsOnlyText()
    {
        using var document = Parse("""
            {
              "title": "Approval",
              "fields": [{"type":"text","name":"comments","label":"Comments"}]
            }
            """);

        var errors = AIFormSchemaValidator.ValidateRequestedControlTypes(
            document.RootElement,
            [("Signature", "signature")]);

        Assert.That(errors, Has.Some.Contains("explicitly requested 'signature'"));
    }

    [Test]
    public void DetectsSectionAndRepeaterIntentFromCommonStructurePhrases()
    {
        var controls = new[]
        {
            (Label: "Section (Container)", Type: "section"),
            (Label: "Repeater", Type: "repeater")
        };

        var requested = AIFormSchemaValidator.FindRequestedContainerTypes(
            "Group patient details into sections and capture medications as a repeating list.",
            controls,
            ["section", "repeater"]);

        Assert.That(requested, Is.EquivalentTo(new[] { "section", "repeater" }));
    }

    [Test]
    public void DoesNotRequireContainersThatAreNotRequestedOrSampleBacked()
    {
        var controls = new[]
        {
            (Label: "Section (Container)", Type: "section"),
            (Label: "Repeater", Type: "repeater")
        };

        var requested = AIFormSchemaValidator.FindRequestedContainerTypes(
            "Group patient details into a section and capture medications with a repeater.",
            controls,
            ["section"]);

        Assert.That(requested, Is.EquivalentTo(new[] { "section" }));
    }

    [Test]
    public void AcceptsRequestedSectionContainingNestedRepeaterWithFields()
    {
        using var document = Parse("""
            {
              "title": "Patient Intake",
              "fields": [{
                "type": "section",
                "name": "patientDetails",
                "label": "Patient Details",
                "fields": [
                  {"type":"text","name":"patientName","label":"Patient Name"},
                  {
                    "type":"repeater",
                    "name":"medications",
                    "label":"Current Medications",
                    "fields":[
                      {"type":"text","name":"medicationName","label":"Medication"}
                    ]
                  }
                ]
              }]
            }
            """);

        var errors = Validate(
            document.RootElement,
            requiredContainerTypes: ["section", "repeater"],
            requireFormTitle: true);

        Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
    }

    [Test]
    public void RejectsRequestedRepeaterWhenItsNestedStructureIsMissing()
    {
        using var document = Parse("""
            {
              "title": "Patient Intake",
              "fields": [{"type":"text","name":"medications","label":"Current Medications"}]
            }
            """);

        var errors = Validate(
            document.RootElement,
            requiredContainerTypes: ["repeater"],
            requireFormTitle: true);

        Assert.That(errors, Has.Some.Contains("requested 'repeater' container"));
    }

    [Test]
    public void RejectsRequestedSectionWhenItIsNotNestedInsideParentSection()
    {
        using var document = Parse("""
            {
              "title": "Patient Intake",
              "fields": [
                {
                  "type": "section",
                  "name": "personalDetails",
                  "label": "Personal Details",
                  "fields": [
                    {"type":"text","name":"fullName","label":"Full Name"}
                  ]
                },
                {
                  "type": "section",
                  "name": "emergencyContact",
                  "label": "Emergency Contact",
                  "fields": [
                    {"type":"text","name":"contactName","label":"Contact Name"}
                  ]
                }
              ]
            }
            """);

        var errors = AIFormSchemaValidator.ValidateRequestedContainerHierarchy(
            document.RootElement,
            "Nest the Emergency Contact section within the Personal Details section.");

        Assert.That(errors, Has.Some.Contains("Emergency Contact"));
        Assert.That(errors, Has.Some.Contains("Personal Details"));
    }

    [Test]
    public void AcceptsRequestedSectionNestedInsideParentSection()
    {
        using var document = Parse("""
            {
              "title": "Patient Intake",
              "fields": [{
                "type": "section",
                "name": "personalDetails",
                "label": "Personal Details",
                "fields": [
                  {"type":"text","name":"fullName","label":"Full Name"},
                  {
                    "type": "section",
                    "name": "emergencyContact",
                    "label": "Emergency Contact",
                    "fields": [
                      {"type":"text","name":"contactName","label":"Contact Name"}
                    ]
                  }
                ]
              }]
            }
            """);

        var errors = AIFormSchemaValidator.ValidateRequestedContainerHierarchy(
            document.RootElement,
            "Emergency Contact section is nested within Personal Details section.");

        Assert.That(errors, Is.Empty);
    }

    [Test]
    public void RejectsNestedEmergencyContactWhenItIsASiblingOfPersonalDetails()
    {
        using var document = Parse("""
            {
              "title": "Patient Intake",
              "fields": [
                {
                  "type": "section",
                  "name": "personalDetails",
                  "label": "Personal Details",
                  "fields": [
                    {"type":"text","name":"fullName","label":"Full Name"}
                  ]
                },
                {
                  "type": "section",
                  "name": "emergencyContact",
                  "label": "Emergency Contact",
                  "fields": [
                    {"type":"text","name":"contactName","label":"Contact Name"}
                  ]
                }
              ]
            }
            """);

        var errors = AIFormSchemaValidator.ValidateRequestedContainerHierarchy(
            document.RootElement,
            "Create a patient intake form with a Personal Details section for full name, date of birth, " +
            "gender dropdown with options Female, Male, and Prefer not to say, email, phone, and a nested " +
            "Emergency Contact section for contact name, relationship, and phone.");

        Assert.That(errors, Has.Some.Contains("Emergency Contact"));
        Assert.That(errors, Has.Some.Contains("Personal Details"));
    }

    [Test]
    public void RejectsMissingFieldsInsideRequestedContainerSections()
    {
        using var document = Parse("""
            {
              "title": "Patient Intake",
              "fields": [{
                "type": "section",
                "name": "personalDetails",
                "label": "Personal Details",
                "fields": [
                  {
                    "type":"section",
                    "name":"emergencyContact",
                    "label":"Emergency Contact",
                    "fields":[
                      {"type":"text","name":"contactName","label":"Contact Name"}
                    ]
                  }
                ]
              }]
            }
            """);

        var errors = AIFormSchemaValidator.ValidateRequestedContainerFields(
            document.RootElement,
            "Create a patient intake form with a Personal Details section for full name, date of birth, " +
            "gender dropdown with options Female, Male, and Prefer not to say, email, phone, and a nested " +
            "Emergency Contact section for contact name, relationship, and phone.");

        Assert.That(errors, Has.Some.Contains("Emergency Contact"));
        Assert.That(errors, Has.Some.Contains("full name"));
        Assert.That(errors, Has.Some.Contains("date of birth"));
        Assert.That(errors, Has.Some.Contains("gender"));
        Assert.That(errors, Has.Some.Contains("email"));
        Assert.That(errors, Has.Some.Contains("relationship"));
        Assert.That(errors, Has.Some.Contains("phone"));
    }

    [Test]
    public void AcceptsFieldsInsideRequestedContainerSections()
    {
        using var document = Parse("""
            {
              "title": "Patient Intake",
              "fields": [{
                "type": "section",
                "name": "personalDetails",
                "label": "Personal Details",
                "fields": [
                  {"type":"text","name":"fullName","label":"Full Name"},
                  {"type":"date","name":"dateOfBirth","label":"Date of Birth"},
                  {"type":"select","name":"gender","label":"Gender"},
                  {"type":"email","name":"email","label":"Email"},
                  {"type":"tel","name":"phone","label":"Phone"},
                  {
                    "type":"section",
                    "name":"emergencyContact",
                    "label":"Emergency Contact",
                    "fields":[
                      {"type":"text","name":"contactName","label":"Contact Name"},
                      {"type":"text","name":"relationship","label":"Relationship"},
                      {"type":"tel","name":"phone","label":"Phone"}
                    ]
                  }
                ]
              }]
            }
            """);

        var errors = AIFormSchemaValidator.ValidateRequestedContainerFields(
            document.RootElement,
            "Create a patient intake form with a Personal Details section for full name, date of birth, " +
            "gender dropdown with options Female, Male, and Prefer not to say, email, phone, and a nested " +
            "Emergency Contact section for contact name, relationship, and phone.");

        Assert.That(errors, Is.Empty);
    }

    [Test]
    public void PromptPlannerFitsFieldTypesOptionsAndValidationPatterns()
    {
        var instruction =
            "Create a patient intake form with a Personal Details section for full name, date of birth, " +
            "gender dropdown with options Female, Male, and Prefer not to say, email, phone, and a nested " +
            "Emergency Contact section for contact name, relationship, and phone.";
        var controls = new[]
        {
            ("Text Input", "text"),
            ("Email", "email"),
            ("Phone Number", "tel"),
            ("Date", "date"),
            ("Dropdown Select", "select")
        };
        var patterns = new[]
        {
            ("Email", "email-pattern"),
            ("Phone (intl)", "phone-pattern"),
            ("Date (YYYY-MM-DD)", "date-pattern")
        };

        var fields = AIFormPromptPlanner.PlanFields(instruction, controls, patterns);

        Assert.That(fields.Select(field => field.Type), Is.EqualTo(new[]
        {
            "text", "date", "select", "email", "tel", "text", "text", "tel"
        }));
        Assert.That(fields[2].Options, Is.EqualTo(new[]
        {
            "Female", "Male", "Prefer not to say"
        }));
        Assert.That(fields[3].RegexPattern, Is.EqualTo("email-pattern"));
        Assert.That(fields[4].RegexPattern, Is.EqualTo("phone-pattern"));
        Assert.That(fields[1].RegexPattern, Is.EqualTo("date-pattern"));
    }

    [Test]
    public void RepairsFieldServiceRequestedControlTypes()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            {
              "title": "Field Service Job Card",
              "fields": [
                {"type":"text","name":"serviceDate","label":"Service Date"},
                {"type":"text","name":"priority","label":"Priority"},
                {"type":"text","name":"jobClosure","label":"Job Closure"},
                {"type":"text","name":"location","label":"GPS Location"}
              ]
            }
            """)!;
        var instruction =
            "A field service job card with job ID (hidden), service date, start/end time, " +
            "priority dropdown, customer section (name, email, references repeater, asset section " +
            "with warranty details nested section), site inspection section (GPS location, site " +
            "condition notes, equipment list with maintenance schedule and usage statistics including " +
            "repair history), and customer approval section (signature, feedback comments, job closure " +
            "checkbox with invoice details)";

        AIFormSchemaRepair.RepairRequestedControlTypes(
            schema,
            instruction,
            ControlTypes.Select(type => (Label: type, Type: type)),
            ValidationPatterns);

        using var document = JsonDocument.Parse(schema.ToJsonString());
        var requestedTypes = AIFormSchemaValidator.FindExplicitlyRequestedControlTypes(
            instruction,
            ControlTypes.Select(type => (Label: type, Type: type)));
        var errors = AIFormSchemaValidator.ValidateRequestedControlTypes(
            document.RootElement,
            requestedTypes);

        Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
        Assert.That(schema["fields"]!.AsArray(), Has.Count.EqualTo(1));
        Assert.That(schema["fields"]![0]!["type"]!.GetValue<string>(), Is.EqualTo("section"));
    }

    [Test]
    public void RejectsPatternsNotFoundInDatabaseCatalog()
    {
        using var document = Parse("""
            {"formTitle":"Example","fields":[{"type":"text","name":"email","label":"Email","regexPattern":"^.*$"}]}
            """);

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("$.fields[0].regexPattern"));
    }

    [Test]
    public void RejectsUnsupportedOptionItemProperties()
    {
        using var document = Parse("""
            {
              "formTitle":"Example",
              "fields":[{"type":"select","name":"country","label":"Country","optionItems":[
                {"text":"Canada","value":"ca","description":"unsupported"}
              ]}]
            }
            """);

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("$.fields[0].optionItems[0].description"));
    }

    [Test]
    public void RejectsPropertiesThatDoNotBelongToTheControlType()
    {
        using var document = Parse(
            """{"formTitle":"Example","fields":[{"type":"text","name":"amount","label":"Amount","currencySymbol":"$"}]}""");

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("$.fields[0].currencySymbol"));
    }

    [Test]
    public void RequiresOptionsForChoiceControlsThatRenderOnlyOptionItems()
    {
        using var document = Parse(
            """{"formTitle":"Example","fields":[{"type":"select","name":"gender","label":"Gender","isRequired":true}]}""");

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("$.fields[0].optionItems"));
    }

    [Test]
    public void RejectsRequiredMultiselectBecauseRendererDoesNotValidateItsOptions()
    {
        using var document = Parse("""
            {
              "formTitle":"Example",
              "fields":[{"type":"multiselect","name":"contact","label":"Contact","isRequired":true,
                "optionItems":[{"text":"Email","value":"email"}]}]
            }
            """);

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("$.fields[0].isRequired"));
    }

    [Test]
    public void RejectsNamesThatCollideWithMultiselectRuntimeControls()
    {
        using var document = Parse("""
            {
              "formTitle":"Example",
              "fields":[
                {"type":"multiselect","name":"contact","label":"Contact","optionItems":[
                  {"text":"Email","value":"email"}
                ]},
                {"type":"text","name":"contact_email","label":"Contact email"}
              ]
            }
            """);

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("contact_email"));
    }

    [Test]
    public void RejectsMultiselectOptionsThatNormalizeToTheSameControlName()
    {
        using var document = Parse("""
            {
              "formTitle":"Example",
              "fields":[
                {"type":"multiselect","name":"contact","label":"Contact","optionItems":[
                  {"text":"First","value":"work email"},
                  {"text":"Second","value":"work_email"}
                ]}
              ]
            }
            """);

        var errors = Validate(document.RootElement);

        Assert.That(errors, Has.Some.Contains("duplicate renderer control name"));
    }

    [Test]
    public void RejectsDuplicateJsonPropertyNamesBeforeSchemaRepair()
    {
        var exception = Assert.Throws<JsonException>(() =>
            AIFormSchemaRepair.ParseObject(
                """{"formTitle":"Example","fields":[{"type":"text","name":"first","name":"second","label":"Name"}]}"""));

        Assert.That(exception!.Message, Does.Contain("$.fields[0].name"));
    }

    [Test]
    public void ParsesFormJsonWrappedInProse()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            Here is your generated form:
            {
              "title": "Example",
              "fields": [
                {"type":"text","name":"name","label":"Name"}
              ]
            }
            Please review.
            """)!;

        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Example"));
        Assert.That(schema["fields"], Is.Not.Null);
    }

    [Test]
    public void ParsesFormJsonInsideMarkdownCodeFenceWithLeadingText()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            Generated schema below:
            ```json
            {
              "title": "Example",
              "fields": [
                {"type":"text","name":"name","label":"Name"}
              ]
            }
            ```
            """)!;

        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Example"));
        Assert.That(schema["fields"], Is.Not.Null);
    }

    [Test]
    public void ParsesFormJsonWhenProseContainsEarlierNonJsonBraces()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            The template token {signature_field} is only descriptive.
            Use this actual schema:
            {
              "title": "Example",
              "fields": [
                {"type":"text","name":"name","label":"Name"}
              ]
            }
            """)!;

        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Example"));
        Assert.That(schema["fields"], Is.Not.Null);
    }

    [Test]
    public void ParsesFirstSchemaObjectWhenAiReturnsArray()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            [
              {
                "title": "Example",
                "fields": [
                  {"type":"text","name":"name","label":"Name"}
                ]
              }
            ]
            """)!;

        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Example"));
        Assert.That(schema["fields"], Is.Not.Null);
    }

    [Test]
    public void RepairsDesignerSectionNameFromItsExistingId()
    {
        var schema = AIFormSchemaRepair.ParseObject(
            """{"formTitle":"Example","sections":[{"id":"section-1","type":"section","label":"Details","fields":[{"type":"text","name":"name","label":"Name"}]}]}""")!;

        var repairs = AIFormSchemaRepair.NormalizeContainerNames(schema);

        Assert.That(schema["sections"]![0]!["name"]!.GetValue<string>(), Is.EqualTo("section-1"));
        Assert.That(repairs, Has.Count.EqualTo(1));
    }

    [Test]
    public void NormalizesLegacyRootSectionsAndFormTitleToDesignerShape()
    {
        var schema = AIFormSchemaRepair.ParseObject(
            """{"formTitle":"Example","sections":[{"id":"details","type":"section","label":"Details","fields":[{"type":"text","name":"name","label":"Name"}]}]}""")!;

        var repairs = AIFormSchemaRepair.NormalizeRootStructure(schema);

        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Example"));
        Assert.That(schema["fields"], Is.Not.Null);
        Assert.That(schema["sections"], Is.Null);
        Assert.That(schema["formTitle"], Is.Null);
        Assert.That(repairs, Has.Count.EqualTo(2));
    }

    [Test]
    public void WrapsEveryFieldWhenModelReturnsAFieldArray()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            [
              {"type":"email","name":"contactEmail","label":"Contact Email"},
              {"type":"date","name":"incidentDate","label":"Incident Date"},
              {"type":"signature","name":"reporterSignature","label":"Reporter Signature"}
            ]
            """)!;

        AIFormSchemaRepair.NormalizeRootStructure(schema, "Create an incident report.");

        using var document = JsonDocument.Parse(schema.ToJsonString());
        var errors = AIFormSchemaValidator.Validate(
                document.RootElement,
                ControlTypes,
                ValidationPatterns,
                _sampleSchemas,
                requireFormTitle: true)
            .Concat(AIFormSchemaValidator.ValidateRequestedControlTypes(
                document.RootElement,
                [("Email", "email"), ("Date", "date"), ("Signature", "signature")]))
            .ToArray();

        Assert.That(schema["fields"]!.AsArray(), Has.Count.EqualTo(3));
        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Create an incident report."));
        Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
    }

    [Test]
    public void ConvertsRootFieldNameMapToFieldsArray()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            {
              "photoRequired": {"type":"checkbox","label":"Photo required"},
              "incidentPhotos": {"type":"file","label":"Incident photos"}
            }
            """)!;

        AIFormSchemaRepair.NormalizeRootStructure(schema, "Create an incident report");

        using var document = JsonDocument.Parse(schema.ToJsonString());
        var errors = AIFormSchemaValidator.Validate(
            document.RootElement,
            ControlTypes,
            ValidationPatterns,
            _sampleSchemas,
            requireFormTitle: true);

        Assert.That(schema["fields"]!.AsArray(), Has.Count.EqualTo(2));
        Assert.That(schema["fields"]![0]!["name"]!.GetValue<string>(), Is.EqualTo("photoRequired"));
        Assert.That(schema["fields"]![1]!["name"]!.GetValue<string>(), Is.EqualTo("incidentPhotos"));
        Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
    }

    [Test]
    public void RepairsExampleWrapperRootAndMissingRequestedContainerFields()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            {
              "approvedPrompt": "Create a patient intake form",
              "name": "Patient intake",
              "dataType": "varchar",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": true,
              "placeholder": "",
              "errorMessage": "",
              "regexPattern": "",
              "fields": [{
                "type": "text",
                "name": "fullName",
                "label": "Full Name"
              }]
            }
            """)!;
        var instruction =
            "Create a patient intake form with a Personal Details section for full name, date of birth, " +
            "gender dropdown with options Female, Male, and Prefer not to say, email, phone, and a nested " +
            "Emergency Contact section for contact name, relationship, and phone.";

        AIFormSchemaRepair.NormalizeRootStructure(schema, instruction);
        AIFormSchemaRepair.RepairRequestedContainerFields(
            schema,
            instruction,
            ControlTypes.Select(type => (Label: type, Type: type)),
            ValidationPatterns);

        using var document = JsonDocument.Parse(schema.ToJsonString());
        var errors = AIFormSchemaValidator.Validate(
                document.RootElement,
                ControlTypes,
                ValidationPatterns,
                _sampleSchemas,
                ["section"],
                requireFormTitle: true)
            .Concat(AIFormSchemaValidator.ValidateRequestedContainerFields(
                document.RootElement,
                instruction))
            .Concat(AIFormSchemaValidator.ValidateRequestedContainerHierarchy(
                document.RootElement,
                instruction))
            .ToArray();

        Assert.That(schema["approvedPrompt"], Is.Null);
        Assert.That(schema["name"], Is.Null);
        Assert.That(schema["fields"]!.AsArray(), Has.Count.EqualTo(1));
        Assert.That(schema["fields"]![0]!["label"]!.GetValue<string>(), Is.EqualTo("Personal Details"));
        Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
    }

    [Test]
    public void ReplacesUnsupportedGeneratedRegexPatternsWithEmptyPatterns()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            {
              "title": "Patient Intake",
              "fields": [
                {"type":"text","name":"fullName","label":"Full Name","regexPattern":""},
                {"type":"email","name":"email","label":"Email","regexPattern":"^[^@]+@[^@]+$"},
                {"type":"tel","name":"phone","label":"Phone","regexPattern":"^[0-9]{10}$"}
              ]
            }
            """)!;

        var repairs = AIFormSchemaRepair.NormalizeValidationPatterns(
            schema,
            [("Email", "email-pattern"), ("Phone", "phone-pattern")]);

        Assert.That(schema["fields"]![1]!["regexPattern"]!.GetValue<string>(), Is.Empty);
        Assert.That(schema["fields"]![2]!["regexPattern"]!.GetValue<string>(), Is.Empty);
        Assert.That(repairs, Has.Count.EqualTo(2));
    }

    [Test]
    public void WrapsSingleRootFieldObjectInFieldsArray()
    {
        var schema = AIFormSchemaRepair.ParseObject(
            """{"type":"checkbox","name":"photoRequired","label":"Photo required"}""")!;

        AIFormSchemaRepair.NormalizeRootStructure(schema, "Create an incident report");

        Assert.That(schema["fields"]!.AsArray(), Has.Count.EqualTo(1));
        Assert.That(schema["fields"]![0]!["type"]!.GetValue<string>(), Is.EqualTo("checkbox"));
        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Create an incident report"));
    }

    [Test]
    public void NormalizesRendererPropertiesAndNestedControlAliases()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            {
              "label": "Incident report",
              "fields": [{
                "type": "nested_section",
                "name": "witnessDetails",
                "children": [
                  {"type":"email","name":"witness_email","is_required":true},
                  {"type":"select","name":"severity","options":["low","high"]}
                ]
              },{
                "type": "nested_repeater",
                "name": "actions",
                "fields": [{"type":"date","name":"action_date","label":"Action date"}]
              }]
            }
            """)!;

        AIFormSchemaRepair.NormalizeRootStructure(schema);
        AIFormSchemaRepair.NormalizeControlTypes(
            schema,
            ControlTypes.Select(type => (Label: type, Type: type)));

        using var document = JsonDocument.Parse(schema.ToJsonString());
        var errors = Validate(document.RootElement, requiredContainerTypes: ["section", "repeater"])
            .Concat(AIFormSchemaValidator.ValidateRequestedControlTypes(
                document.RootElement,
                [
                    ("Section (Container)", "section"),
                    ("Repeater", "repeater"),
                    ("Email", "email"),
                    ("Dropdown Select", "select"),
                    ("Date", "date")
                ]))
            .ToArray();

        var section = schema["fields"]![0]!;
        var email = section["fields"]![0]!;
        var select = section["fields"]![1]!;
        var repeater = schema["fields"]![1]!;
        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Incident report"));
        Assert.That(section["type"]!.GetValue<string>(), Is.EqualTo("section"));
        Assert.That(section["children"], Is.Null);
        Assert.That(repeater["type"]!.GetValue<string>(), Is.EqualTo("repeater"));
        Assert.That(repeater["fields"]!.AsArray(), Has.Count.EqualTo(1));
        Assert.That(email["isRequired"]!.GetValue<bool>(), Is.True);
        Assert.That(email["label"]!.GetValue<string>(), Is.EqualTo("Witness email"));
        Assert.That(select["optionItems"]!.AsArray(), Has.Count.EqualTo(2));
        Assert.That(select["optionItems"]![0]!["text"]!.GetValue<string>(), Is.EqualTo("low"));
        Assert.That(email["dataType"]!.GetValue<string>(), Is.EqualTo("varchar"));
        Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
    }

    [TestCase("form")]
    [TestCase("formSchema")]
    [TestCase("schema")]
    public void UnwrapsNestedFormSchemaAndRepairsSignatureFallback(string wrapperName)
    {
        var schema = AIFormSchemaRepair.ParseObject($$"""
            {
              "{{wrapperName}}": {
                "title": "Approval",
                "fields": [{
                  "type": "text",
                  "name": "customerSignature",
                  "label": "Customer Signature"
                }]
              }
            }
            """)!;

        AIFormSchemaRepair.NormalizeRootStructure(schema);
        AIFormSchemaRepair.NormalizeExplicitSignatureFallbacks(
            schema,
            [("Signature", "signature")]);

        using var document = JsonDocument.Parse(schema.ToJsonString());
        var errors = AIFormSchemaValidator.Validate(
            document.RootElement,
            ControlTypes,
            ValidationPatterns,
            _sampleSchemas,
            requireFormTitle: true);

        Assert.That(schema["fields"]![0]!["type"]!.GetValue<string>(), Is.EqualTo("signature"));
        Assert.That(schema[wrapperName], Is.Null);
        Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
    }

    [Test]
    public void PromotesDeeplyNestedRootSchemaFromUnknownWrapper()
    {
        var schema = AIFormSchemaRepair.ParseObject("""
            {
              "payload": {
                "result": {
                  "generated": {
                    "title": "Nested Result",
                    "fields": [{
                      "type": "text",
                      "name": "customerName",
                      "label": "Customer Name"
                    }]
                  }
                }
              }
            }
            """)!;

        var repairs = AIFormSchemaRepair.NormalizeRootStructure(schema);

        using var document = JsonDocument.Parse(schema.ToJsonString());
        var errors = AIFormSchemaValidator.Validate(
            document.RootElement,
            ControlTypes,
            ValidationPatterns,
            _sampleSchemas,
            requireFormTitle: true);

        Assert.That(schema["title"]!.GetValue<string>(), Is.EqualTo("Nested Result"));
        Assert.That(schema["fields"], Is.Not.Null);
        Assert.That(schema["payload"], Is.Null);
        Assert.That(repairs.Any(change => change.Contains("Promoted a nested form schema")), Is.True);
        Assert.That(errors, Is.Empty, string.Join(Environment.NewLine, errors));
    }

    [Test]
    public void NormalizesLegacyNestedChildrenToFields()
    {
        var schema = AIFormSchemaRepair.ParseObject(
            """{"formTitle":"Example","fields":[{"type":"section","name":"details","label":"Details","children":[{"type":"text","name":"name","label":"Name"}]}]}""")!;

        AIFormSchemaRepair.NormalizeRootStructure(schema);

        Assert.That(schema["fields"]![0]!["fields"], Is.Not.Null);
        Assert.That(schema["fields"]![0]!["children"], Is.Null);
    }

    private IReadOnlyList<string> Validate(
        JsonElement schema,
        IEnumerable<string>? supportedControlTypes = null,
        IEnumerable<string>? samples = null,
        IEnumerable<string>? requiredContainerTypes = null,
        bool requireFormTitle = false)
    {
        return AIFormSchemaValidator.Validate(
            schema,
            supportedControlTypes ?? ControlTypes,
            ValidationPatterns,
            samples ?? _sampleSchemas,
            requiredContainerTypes,
            requireFormTitle);
    }

    private static JsonDocument Parse(string json) => JsonDocument.Parse(json);
}
