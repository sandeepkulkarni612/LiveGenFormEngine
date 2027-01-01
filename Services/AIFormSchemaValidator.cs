using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Services;

public static class AIFormSchemaValidator
{
    private static readonly HashSet<string> RendererControlTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "text", "email", "password", "url", "number", "tel", "date", "time", "textarea",
        "select", "radio", "checkbox", "toggle", "multiselect", "range", "datetime", "file",
        "photowithcomment", "documentwithexpiration", "documentwithexpirationandremarknote",
        "gps", "webcamphoto", "imageannotation", "hidden", "colorpicker", "currency", "otp",
        "duration", "daterange", "tags", "rating", "buttongroup", "cardselect", "autocomplete",
        "cascadeselect", "formula", "counter", "qrcodedisplay", "heading", "statusbadge", "matrix",
        "progressbar", "voiceinput", "barcodescanner", "signature", "section", "repeater",
        "repeatable-section"
    };

    private static readonly HashSet<string> RootProperties = new(StringComparer.OrdinalIgnoreCase)
    {
        "id", "title", "formTitle", "description", "type", "layout", "fields", "sections"
    };

    private static readonly HashSet<string> CommonFieldProperties = new(StringComparer.OrdinalIgnoreCase)
    {
        "id", "type", "name", "label", "title", "placeholder", "value",
        "isRequired", "isEnable", "isVisible", "fieldLock", "readonly",
        "regexPattern", "controlCss", "errorMessage", "dataType", "validations",
        "labelTranslations", "placeholderTranslations", "errorMessageTranslations", "titleTranslations"
    };

    private static readonly HashSet<string> ContainerTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "section", "repeater", "repeatable-section"
    };

    private static readonly HashSet<string> OptionRequiredTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "select", "radio", "multiselect", "autocomplete", "buttongroup", "cardselect"
    };

    private static readonly IReadOnlyDictionary<string, HashSet<string>> ControlSpecificProperties =
        new Dictionary<string, HashSet<string>>(StringComparer.OrdinalIgnoreCase)
        {
            ["section"] = Set("fields", "children"),
            ["repeater"] = Set("fields", "children"),
            ["repeatable-section"] = Set("fields", "children"),
            ["select"] = Set("optionItems"),
            ["radio"] = Set("optionItems"),
            ["multiselect"] = Set("optionItems"),
            ["buttongroup"] = Set("optionItems"),
            ["cardselect"] = Set("optionItems"),
            ["autocomplete"] = Set("optionItems"),
            ["statusbadge"] = Set("optionItems"),
            ["range"] = Set("min", "max"),
            ["progressbar"] = Set("progressLabel", "currentField", "totalField", "max"),
            ["file"] = Set("multiple", "accept", "controlNo", "recordGuid", "formFieldUniqueName"),
            ["photowithcomment"] = Set("controlNo", "recordGuid", "formFieldUniqueName"),
            ["documentwithexpiration"] = Set("controlNo", "recordGuid", "formFieldUniqueName"),
            ["documentwithexpirationandremarknote"] = Set("controlNo", "recordGuid", "formFieldUniqueName"),
            ["webcamphoto"] = Set("controlNo", "recordGuid", "formFieldUniqueName"),
            ["imageannotation"] = Set("controlNo", "recordGuid", "formFieldUniqueName"),
            ["currency"] = Set("currencyType", "currencySymbol"),
            ["otp"] = Set("otpLength"),
            ["cascadeselect"] = Set("parentLabel", "childLabel", "cascadeItems"),
            ["counter"] = Set("counterPrefix"),
            ["formula"] = Set("formulaExpression", "formulaFields"),
            ["qrcodedisplay"] = Set("sourceField"),
            ["matrix"] = Set("matrixRows", "matrixCols", "matrixRowHeaders", "matrixColHeaders")
        };

    private static readonly IReadOnlyDictionary<string, string> ControlDescriptions =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["text"] = "short, single-line free text",
            ["email"] = "an email address with email-format validation",
            ["password"] = "a masked password value",
            ["url"] = "a website URL",
            ["number"] = "a numeric value",
            ["tel"] = "a telephone number",
            ["date"] = "a calendar date",
            ["time"] = "a time of day",
            ["textarea"] = "long or multi-line free text",
            ["select"] = "one choice from a dropdown; requires optionItems",
            ["radio"] = "one choice from visible radio options; requires optionItems",
            ["checkbox"] = "one boolean checkbox",
            ["toggle"] = "one boolean on/off switch",
            ["multiselect"] = "zero or more choices from checkboxes; requires optionItems",
            ["range"] = "a numeric slider, optionally bounded by min and max",
            ["datetime"] = "a date and time",
            ["file"] = "one or more uploaded files",
            ["photowithcomment"] = "photo uploads with a related comment",
            ["documentwithexpiration"] = "a document upload with from/to expiry dates",
            ["documentwithexpirationandremarknote"] = "a document upload with expiry dates and a remark",
            ["gps"] = "browser geolocation capture/display of latitude and longitude; never substitute a text field",
            ["webcamphoto"] = "a photo captured from the webcam or uploaded as an image",
            ["imageannotation"] = "an image upload with drawing/annotation",
            ["hidden"] = "a non-visible value carried with the form",
            ["colorpicker"] = "a color value selected with a color picker",
            ["currency"] = "an amount with LiveGen's pricing/tax/discount controls",
            ["otp"] = "a one-time-password digit input",
            ["duration"] = "a start/stop/reset elapsed-time control",
            ["daterange"] = "a paired start and end date range",
            ["tags"] = "a free-form list of user-entered tags; not ordinary text",
            ["rating"] = "a five-star rating",
            ["buttongroup"] = "one choice from segmented buttons; requires optionItems",
            ["cardselect"] = "one choice from selectable cards; requires optionItems",
            ["autocomplete"] = "a searchable choice from optionItems",
            ["cascadeselect"] = "a parent/child choice pair using cascadeItems",
            ["formula"] = "a read-only value computed from formulaExpression and formulaFields",
            ["counter"] = "a read-only prefixed sequence value",
            ["qrcodedisplay"] = "a QR code displayed from sourceField",
            ["heading"] = "a visual heading/divider, not an input",
            ["statusbadge"] = "a status choice displayed as selectable badges",
            ["matrix"] = "an editable matrix/table of rows and columns",
            ["progressbar"] = "a visual percentage derived from currentField and totalField",
            ["voiceinput"] = "speech-to-text entry with a microphone control",
            ["barcodescanner"] = "manual barcode entry with camera/image scanning",
            ["signature"] = "a drawn mouse/touch signature; never substitute a text field",
            ["section"] = "a nested group of fields using fields",
            ["repeater"] = "a repeatable list of row groups using fields",
            ["repeatable-section"] = "legacy alias of repeater, using fields"
        };

    private static readonly IReadOnlyDictionary<string, string[]> ControlRequestAliases =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["gps"] = ["gps", "geolocation"],
            ["signature"] = ["signature", "sign here", "draw signature"],
            ["tags"] = ["tags", "tag input", "tag field"],
            ["webcamphoto"] = ["webcam photo", "camera photo"],
            ["imageannotation"] = ["image annotation", "annotate image"],
            ["barcodescanner"] = ["barcode scanner", "barcode reader"],
            ["qrcodedisplay"] = ["qr code display", "show qr code"],
            ["daterange"] = ["date range"],
            ["datetime"] = ["date and time", "date with time"],
            ["multiselect"] = ["multi select", "multiple choice"],
            ["buttongroup"] = ["button group", "segmented buttons"],
            ["cardselect"] = ["card select", "selectable cards"],
            ["select"] = ["dropdown", "drop down", "dropdown select"],
            ["autocomplete"] = ["searchable dropdown"],
            ["textarea"] = ["text area", "multi-line text"],
            ["repeater"] = ["repeatable list", "repeating list", "repeatable section", "repeating section"]
        };

    private static readonly HashSet<string> OptionItemProperties = new(StringComparer.OrdinalIgnoreCase)
    {
        "text", "value", "icon", "textTranslations"
    };

    private static readonly HashSet<string> ValidationProperties = new(StringComparer.OrdinalIgnoreCase)
    {
        "required", "email", "minLength", "maxLength", "min", "max", "pattern"
    };

    private static readonly HashSet<string> CascadeItemProperties = new(StringComparer.OrdinalIgnoreCase)
    {
        "parent", "text", "value"
    };

    public static string DescribeSampleStructure(
        IEnumerable<string> sampleSchemas,
        IEnumerable<string>? exampleContainerTypes = null)
    {
        var rootProperties = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var fieldPropertySets = new List<HashSet<string>>();
        var containerTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var optionItemProperties = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var requestedExampleTypes = new HashSet<string>(
            exampleContainerTypes ?? Array.Empty<string>(),
            StringComparer.OrdinalIgnoreCase);
        var containerExamples = new Dictionary<string, JsonNode>(StringComparer.OrdinalIgnoreCase);

        foreach (var schemaJson in sampleSchemas)
        {
            using var document = JsonDocument.Parse(schemaJson);
            var schema = document.RootElement;
            if (schema.ValueKind != JsonValueKind.Object)
                continue;

            foreach (var property in schema.EnumerateObject())
                rootProperties.Add(property.Name);

            if (TryGetProperty(schema, "fields", out var fields))
            {
                InspectFields(
                    fields,
                    fieldPropertySets,
                    containerTypes,
                    optionItemProperties,
                    requestedExampleTypes,
                    containerExamples);
            }
        }

        var commonFieldProperties = fieldPropertySets.Count == 0
            ? new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            : new HashSet<string>(fieldPropertySets[0], StringComparer.OrdinalIgnoreCase);
        foreach (var properties in fieldPropertySets.Skip(1))
            commonFieldProperties.IntersectWith(properties);

        var structureDescription = new List<string>
        {
            "Active sample_forms structure observed in the database:",
            $"- Root properties: {FormatValues(rootProperties)}",
            $"- Properties shared by sampled fields: {FormatValues(commonFieldProperties)}",
            $"- Types observed on fields with nested fields arrays: {FormatValues(containerTypes)}",
            $"- optionItems properties: {FormatValues(optionItemProperties)}"
        };
        if (containerExamples.Count > 0)
        {
            structureDescription.Add(
                "- Copy the nesting shape of these real database examples when groups or repeatable lists are requested:");
            structureDescription.Add(JsonSerializer.Serialize(containerExamples));
        }

        return string.Join(Environment.NewLine, structureDescription);
    }

    public static string DescribeSupportedProperties()
    {
        return string.Join(
            Environment.NewLine,
            new[]
            {
                "Supported LiveGen JSON properties (use only these exact names):",
                $"- Root: {FormatValues(RootProperties)}",
                $"- Common field: {FormatValues(CommonFieldProperties)}",
                $"- Type-specific field properties: {string.Join("; ", ControlSpecificProperties.Select(item => $"{item.Key}: {FormatValues(item.Value)}"))}",
                "- optionItems entry: text and scalar value; cardselect may also use icon",
                $"- validations: {FormatValues(ValidationProperties)}",
                $"- cascadeItems entry: {FormatValues(CascadeItemProperties)}"
            });
    }

    public static string DescribeControlCatalog(
        IEnumerable<(string Label, string Type)> databaseControls)
    {
        var controls = databaseControls
            .Where(control => RendererControlTypes.Contains(control.Type))
            .DistinctBy(control => control.Type, StringComparer.OrdinalIgnoreCase)
            .ToArray();
        var definitions = controls.Select(control =>
        {
            var properties = new HashSet<string>(CommonFieldProperties, StringComparer.OrdinalIgnoreCase);
            if (ControlSpecificProperties.TryGetValue(control.Type, out var specificProperties))
                properties.UnionWith(specificProperties);

            return new
            {
                label = control.Label,
                type = control.Type,
                description = ControlDescriptions[control.Type],
                properties = properties.OrderBy(property => property),
                requiresOptions = OptionRequiredTypes.Contains(control.Type),
                isContainer = ContainerTypes.Contains(control.Type)
            };
        });

        return "LiveGen control catalog (field structure contract): " +
               JsonSerializer.Serialize(definitions);
    }

    public static string DescribeSupportedControlTypes(
        IEnumerable<(string Label, string Type)> databaseControls)
    {
        var supportedControls = databaseControls
            .Where(control => RendererControlTypes.Contains(control.Type))
            .DistinctBy(control => control.Type, StringComparer.OrdinalIgnoreCase)
            .ToArray();
        var undescribedTypes = supportedControls
            .Where(control => !ControlDescriptions.ContainsKey(control.Type))
            .Select(control => control.Type)
            .ToArray();
        if (undescribedTypes.Length > 0)
        {
            throw new InvalidOperationException(
                $"Renderer control guidance is missing for: {string.Join(", ", undescribedTypes)}.");
        }

        return string.Join(
            Environment.NewLine,
            new[] { "Control selection guide (choose the type matching the requested interaction, not merely a text fallback):" }
                .Concat(supportedControls.Select(control =>
                    $"- {control.Type} ({control.Label}): {ControlDescriptions[control.Type]}")));
    }

    public static IReadOnlyList<(string Label, string Type)> FindExplicitlyRequestedControlTypes(
        string instruction,
        IEnumerable<(string Label, string Type)> databaseControls)
    {
        var supportedControls = databaseControls
            .Where(control => RendererControlTypes.Contains(control.Type))
            .DistinctBy(control => control.Type, StringComparer.OrdinalIgnoreCase);
        return supportedControls
            .Where(control =>
            {
                var aliases = new List<string> { control.Type, control.Label };
                if (ControlRequestAliases.TryGetValue(control.Type, out var typeAliases))
                    aliases.AddRange(typeAliases);

                if (string.Equals(control.Type, "date", StringComparison.OrdinalIgnoreCase) &&
                    (ContainsPhrase(instruction, "date and time") ||
                     ContainsPhrase(instruction, "date with time") ||
                     ContainsPhrase(instruction, "date range")))
                {
                    return false;
                }

                if (string.Equals(control.Type, "time", StringComparison.OrdinalIgnoreCase) &&
                    (ContainsPhrase(instruction, "date and time") || ContainsPhrase(instruction, "date with time")))
                {
                    return false;
                }

                if (string.Equals(control.Type, "text", StringComparison.OrdinalIgnoreCase) &&
                    (ContainsPhrase(instruction, "text area") || ContainsPhrase(instruction, "multi-line text")))
                {
                    return false;
                }

                if (string.Equals(control.Type, "select", StringComparison.OrdinalIgnoreCase) &&
                    (ContainsPhrase(instruction, "multi select") || ContainsPhrase(instruction, "card select")))
                {
                    return false;
                }

                if (string.Equals(control.Type, "section", StringComparison.OrdinalIgnoreCase) &&
                    (ContainsPhrase(instruction, "repeatable section") ||
                     ContainsPhrase(instruction, "repeating section")))
                {
                    return false;
                }

                if (string.Equals(control.Type, "repeatable-section", StringComparison.OrdinalIgnoreCase) &&
                    !ContainsPhrase(instruction, "repeatable-section"))
                {
                    return false;
                }

                return aliases.Any(alias => ContainsPhrase(instruction, alias));
            })
            .ToArray();
    }

    public static IReadOnlyList<string> ValidateRequestedContainerHierarchy(
        JsonElement schema,
        string instruction)
    {
        var errors = new List<string>();
        foreach (var (childLabel, parentLabel) in FindNestedContainerRequirements(instruction))
        {
            if (!TryFindContainer(schema, parentLabel, out var parentContainer))
            {
                errors.Add(
                    $"$ must contain the requested '{parentLabel}' container so '{childLabel}' can be nested inside it.");
                continue;
            }

            if (!TryFindContainer(schema, childLabel, out _))
            {
                errors.Add(
                    $"$ must contain the requested '{childLabel}' container.");
                continue;
            }

            if (!ContainsContainer(parentContainer, childLabel))
            {
                errors.Add(
                    $"$ must nest the requested '{childLabel}' section inside the '{parentLabel}' section.");
            }
        }

        return errors;
    }

    public static IReadOnlyList<string> ValidateRequestedContainerFields(
        JsonElement schema,
        string instruction)
    {
        var errors = new List<string>();
        foreach (var (containerLabel, fieldLabels) in FindRequestedContainerFields(instruction))
        {
            if (!TryFindContainer(schema, containerLabel, out var container))
            {
                errors.Add($"$ must contain the requested '{containerLabel}' container.");
                continue;
            }

            foreach (var fieldLabel in fieldLabels)
            {
                if (!TryFindDirectField(container, fieldLabel))
                {
                    errors.Add(
                        $"$ must contain the requested '{fieldLabel}' field inside the '{containerLabel}' container.");
                }
            }
        }

        return errors;
    }

    public static IReadOnlyList<string> ValidateRequestedControlTypes(
        JsonElement schema,
        IEnumerable<(string Label, string Type)> requestedControls)
    {
        var fieldTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        CollectFieldTypes(schema, fieldTypes);

        return requestedControls
            .Where(control => !fieldTypes.Contains(control.Type))
            .Select(control =>
                $"$ must contain a field with the explicitly requested '{control.Type}' control type ({control.Label}); a text field is not an equivalent control.")
            .ToArray();
    }

    public static IReadOnlyList<string> Validate(
        JsonElement schema,
        IEnumerable<string> supportedControlTypes,
        IEnumerable<(string Type, string Pattern)> validationPatterns,
        IEnumerable<string> sampleSchemas,
        IEnumerable<string>? requiredContainerTypes = null,
        bool requireFormTitle = false)
    {
        var errors = new List<string>();
        if (schema.ValueKind != JsonValueKind.Object)
            return ["$ must be a JSON object."];

        ValidateAllowedProperties(schema, "$", RootProperties, errors);

        var controlTypes = new HashSet<string>(
            supportedControlTypes.Where(type => RendererControlTypes.Contains(type)),
            StringComparer.OrdinalIgnoreCase);
        var patterns = validationPatterns
            .Where(item => !string.IsNullOrWhiteSpace(item.Pattern))
            .ToArray();
        var customMarker = patterns
            .FirstOrDefault(item => string.Equals(item.Type, "Custom", StringComparison.OrdinalIgnoreCase))
            .Pattern;
        var allowedPatterns = new HashSet<string>(
            patterns
                .Where(item => !string.Equals(item.Pattern, customMarker, StringComparison.Ordinal))
                .Select(item => item.Pattern),
            StringComparer.Ordinal);
        var sampleSchemasArray = sampleSchemas.ToArray();
        var containerTypes = new HashSet<string>(
            GetSampleContainerTypes(sampleSchemasArray),
            StringComparer.OrdinalIgnoreCase);
        var foundContainerTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var allFieldNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var hasFields = TryGetProperty(schema, "fields", out var fields);
        var hasSections = TryGetProperty(schema, "sections", out var sections);

        if (TryGetProperty(schema, "formTitle", out var formTitle) &&
            (formTitle.ValueKind != JsonValueKind.String || string.IsNullOrWhiteSpace(formTitle.GetString())))
        {
            AddError(errors, "$.formTitle must be a non-empty string.");
        }
        if (TryGetProperty(schema, "title", out var title) &&
            (title.ValueKind != JsonValueKind.String || string.IsNullOrWhiteSpace(title.GetString())))
        {
            AddError(errors, "$.title must be a non-empty string.");
        }
        if (requireFormTitle && !HasNonEmptyString(schema, "formTitle") && !HasNonEmptyString(schema, "title"))
            AddError(errors, "$.formTitle or $.title must be a non-empty string.");

        if (hasFields && hasSections)
            AddError(errors, "$ must use either a top-level fields array or a sections array, not both.");

        if (!hasFields && !hasSections)
        {
            AddError(errors, "$ must contain a fields or sections array.");
            return errors;
        }

        if (hasFields)
        {
            ValidateFieldArray(
                fields,
                "$.fields",
                controlTypes,
                allowedPatterns,
                customMarker,
                containerTypes,
                foundContainerTypes,
                allFieldNames,
                new HashSet<string>(StringComparer.OrdinalIgnoreCase),
                errors);
        }
        if (hasSections)
        {
            ValidateFieldArray(
                sections,
                "$.sections",
                controlTypes,
                allowedPatterns,
                customMarker,
                containerTypes,
                foundContainerTypes,
                allFieldNames,
                new HashSet<string>(StringComparer.OrdinalIgnoreCase),
                errors);
        }

        foreach (var requiredType in requiredContainerTypes ?? Array.Empty<string>())
        {
            if (!foundContainerTypes.Contains(requiredType))
            {
                AddError(
                    errors,
                    $"$ must include the requested '{requiredType}' container using its sample-backed nested structure.");
            }
        }

        return errors;
    }

    public static IReadOnlySet<string> GetSampleContainerTypes(IEnumerable<string> sampleSchemas)
    {
        var containerTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var schemaJson in sampleSchemas)
        {
            using var document = JsonDocument.Parse(schemaJson);
            if (TryGetProperty(document.RootElement, "fields", out var fields))
                CollectContainerTypes(fields, containerTypes);
        }

        return containerTypes;
    }

    public static bool IsContainerType(string type) => ContainerTypes.Contains(type);

    public static IReadOnlyList<string> FindRequestedContainerTypes(
        string instruction,
        IEnumerable<(string Label, string Type)> databaseControls,
        IEnumerable<string> sampleContainerTypes)
    {
        var sampleTypes = new HashSet<string>(sampleContainerTypes, StringComparer.OrdinalIgnoreCase);
        var wantsSection = ContainsAnyPhrase(
            instruction,
            "section", "sections", "group", "groups", "grouped", "grouping",
            "organize into groups", "organize into sections", "nested group", "nested section");
        var wantsRepeater = ContainsAnyPhrase(
            instruction,
            "repeater", "repeaters", "repeatable", "repeating", "repeat",
            "line items", "repeated entries", "repeated rows", "list of");

        if (!wantsSection && !wantsRepeater)
            return Array.Empty<string>();

        return databaseControls
            .Where(control =>
                sampleTypes.Contains(control.Type) &&
                IsContainerType(control.Type) &&
                (IsRepeaterType(control.Type) ? wantsRepeater : wantsSection))
            .Select(control => control.Type)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    public static IReadOnlyList<(string ChildLabel, string ParentLabel)> FindNestedContainerRequirements(
        string instruction)
    {
        const string labelPattern =
            @"(?:[A-Z][\p{L}\p{N}]*(?:\s+|&|/|-))*[A-Z][\p{L}\p{N}]*";
        var patterns = new[]
        {
            new Regex(
                $@"(?<parent>{labelPattern})\s+(?i:section)\s+(?i:for)\s+.+?\s+" +
                $@"(?i:and)\s+(?i:a)\s+(?i:nested)\s+(?<child>{labelPattern})\s+(?i:section)",
                RegexOptions.CultureInvariant),
            new Regex(
                $@"(?i:nest|place|put)\s+(?i:the\s+)?(?<child>{labelPattern})\s+" +
                $@"(?i:section|group)\s+(?i:inside|within|under)\s+(?i:the\s+)?" +
                $@"(?<parent>{labelPattern})\s+(?i:section|group)",
                RegexOptions.CultureInvariant),
            new Regex(
                $@"(?<child>{labelPattern})\s+(?i:section|group)\s+(?i:is\s+)?(?i:nested|placed)\s+" +
                $@"(?i:inside|within|under)\s+(?i:the\s+)?(?<parent>{labelPattern})\s+" +
                $"(?i:section|group)",
                RegexOptions.CultureInvariant),
            new Regex(
                $@"(?<parent>{labelPattern})\s+(?i:section|group)\s+" +
                $@"(?i:contains|includes|has|with)\s+(?i:the\s+)?" +
                $@"(?<child>{labelPattern})\s+(?i:section|group)",
                RegexOptions.CultureInvariant)
        };
        var requirements = new List<(string ChildLabel, string ParentLabel)>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var pattern in patterns)
        {
            foreach (Match match in pattern.Matches(instruction))
            {
                var childLabel = match.Groups["child"].Value.Trim();
                var parentLabel = match.Groups["parent"].Value.Trim();
                if (!string.IsNullOrWhiteSpace(childLabel) &&
                    !string.IsNullOrWhiteSpace(parentLabel) &&
                    seen.Add($"{childLabel}\0{parentLabel}"))
                {
                    requirements.Add((childLabel, parentLabel));
                }
            }
        }

        return requirements;
    }

    public static IReadOnlyList<(string ContainerLabel, IReadOnlyList<string> FieldLabels)>
        FindRequestedContainerFields(string instruction)
    {
        const string labelPattern =
            @"(?:[A-Z][\p{L}\p{N}]*(?:\s+|&|/|-))*[A-Z][\p{L}\p{N}]*";
        var containerPatterns = new[]
        {
            new Regex(
                $@"(?<container>{labelPattern})\s+(?i:section)\s+(?i:for)\s+" +
                @"(?<fields>.+?)(?=\s+(?i:and)\s+(?i:a)\s+(?i:nested)\s+|$)",
                RegexOptions.CultureInvariant),
            new Regex(
                $@"(?i:(?:a\s+)?nested)\s+(?<container>{labelPattern})\s+(?i:section)\s+(?i:for)\s+" +
                @"(?<fields>.+)$",
                RegexOptions.CultureInvariant)
        };
        var requirements = new List<(string ContainerLabel, IReadOnlyList<string> FieldLabels)>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var pattern in containerPatterns)
        {
            foreach (Match match in pattern.Matches(instruction))
            {
                var containerLabel = match.Groups["container"].Value.Trim();
                var fieldsText = match.Groups["fields"].Value.Trim();
                var fieldLabels = ParseRequestedFieldLabels(fieldsText);
                var key = $"{containerLabel}\0{string.Join("\0", fieldLabels)}";
                if (!string.IsNullOrWhiteSpace(containerLabel) &&
                    fieldLabels.Count > 0 &&
                    seen.Add(key))
                {
                    requirements.Add((containerLabel, fieldLabels));
                }
            }
        }

        return requirements;
    }

    public static IReadOnlyList<string> FindRequestedFieldOptions(
        string instruction,
        string fieldLabel)
    {
        var escapedLabel = Regex.Escape(fieldLabel);
        var pattern = new Regex(
            $@"(?i:{escapedLabel})\s+(?i:dropdown|drop\s+down)\s+(?i:with\s+options)\s+" +
            @"(?<options>.+?)(?=,\s*(?i:email|phone|date|relationship|contact|full|gender)\b|$)",
            RegexOptions.CultureInvariant);
        var match = pattern.Match(instruction);
        if (!match.Success)
            return Array.Empty<string>();

        return Regex.Split(match.Groups["options"].Value, @"\s*,\s*|\s+\band\b\s+", RegexOptions.IgnoreCase)
            .Select(value => Regex.Replace(
                value.Trim(),
                @"^and\s+",
                "",
                RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
            .Select(value => value.TrimEnd('.', '!', '?'))
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static IReadOnlyList<string> ParseRequestedFieldLabels(string fieldsText)
    {
        var normalized = Regex.Replace(
            fieldsText,
            @"(?<field>[\p{L}][\p{L}\p{N}]*(?:\s+[\p{L}\p{N}]+)*?)\s+" +
            @"(?:dropdown|drop\s+down)\s+with\s+options\s+.+?\s+and\s+[^,]+(?=,\s*|$)",
            "${field}",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        return normalized
            .Split([','], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .SelectMany(value => Regex.Split(value, @"\s+\band\b\s+", RegexOptions.IgnoreCase))
            .Select(value => Regex.Replace(
                value,
                @"^\s*and\s+",
                "",
                RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
            .Select(value => Regex.Replace(
                value,
                @"\s+(?:dropdown|drop\s+down|text\s+area|multi-line\s+text)\s*$",
                "",
                RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
            .Select(value => Regex.Replace(value.Trim(), @"[.!?]+$", ""))
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static bool TryFindContainer(
        JsonElement element,
        string label,
        out JsonElement container)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            if (TryGetProperty(element, "type", out var type) &&
                type.ValueKind == JsonValueKind.String &&
                IsContainerType(type.GetString() ?? string.Empty) &&
                MatchesContainerLabel(element, label))
            {
                container = element;
                return true;
            }

            foreach (var property in element.EnumerateObject())
            {
                if (TryFindContainer(property.Value, label, out container))
                    return true;
            }
        }
        else if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in element.EnumerateArray())
            {
                if (TryFindContainer(item, label, out container))
                    return true;
            }
        }

        container = default;
        return false;
    }

    private static bool ContainsContainer(JsonElement parent, string childLabel)
    {
        if (parent.ValueKind != JsonValueKind.Object)
            return false;

        foreach (var property in parent.EnumerateObject())
        {
            if (property.NameEquals("fields") ||
                property.NameEquals("sections") ||
                property.NameEquals("children"))
            {
                if (TryFindContainer(property.Value, childLabel, out _))
                    return true;
            }
        }

        return false;
    }

    private static bool TryFindDirectField(JsonElement container, string label)
    {
        if (container.ValueKind != JsonValueKind.Object)
            return false;

        foreach (var propertyName in new[] { "fields", "sections", "children" })
        {
            if (!TryGetProperty(container, propertyName, out var fields) ||
                fields.ValueKind != JsonValueKind.Array)
            {
                continue;
            }

            foreach (var field in fields.EnumerateArray())
            {
                if (field.ValueKind == JsonValueKind.Object &&
                    MatchesContainerLabel(field, label))
                {
                    return true;
                }
            }
        }

        return false;
    }

    private static bool MatchesContainerLabel(JsonElement container, string label)
    {
        foreach (var propertyName in new[] { "label", "title", "name" })
        {
            if (TryGetProperty(container, propertyName, out var value) &&
                value.ValueKind == JsonValueKind.String &&
                NormalizeLabel(value.GetString()) == NormalizeLabel(label))
            {
                return true;
            }
        }

        return false;
    }

    private static string NormalizeLabel(string? label) =>
        new((label ?? string.Empty)
            .Where(char.IsLetterOrDigit)
            .Select(char.ToLowerInvariant)
            .ToArray());

    private static void ValidateFieldArray(
        JsonElement fields,
        string path,
        HashSet<string> controlTypes,
        HashSet<string> allowedPatterns,
        string? customMarker,
        HashSet<string> containerTypes,
        HashSet<string> foundContainerTypes,
        HashSet<string> allFieldNames,
        HashSet<string> controlNames,
        List<string> errors)
    {
        if (fields.ValueKind != JsonValueKind.Array)
        {
            AddError(errors, $"{path} must be an array.");
            return;
        }

        for (var index = 0; index < fields.GetArrayLength(); index++)
        {
            ValidateField(
                fields[index],
                $"{path}[{index}]",
                controlTypes,
                allowedPatterns,
                customMarker,
                containerTypes,
                foundContainerTypes,
                allFieldNames,
                controlNames,
                errors);
        }

        if (fields.GetArrayLength() == 0)
            AddError(errors, $"{path} must contain at least one field.");
    }

    private static void ValidateField(
        JsonElement field,
        string path,
        HashSet<string> controlTypes,
        HashSet<string> allowedPatterns,
        string? customMarker,
        HashSet<string> containerTypes,
        HashSet<string> foundContainerTypes,
        HashSet<string> allFieldNames,
        HashSet<string> controlNames,
        List<string> errors)
    {
        if (field.ValueKind != JsonValueKind.Object)
        {
            AddError(errors, $"{path} must be an object.");
            return;
        }

        var type = GetStringProperty(field, "type");
        ValidateAllowedFieldProperties(field, type, path, errors);
        if (string.IsNullOrWhiteSpace(type))
        {
            AddError(errors, $"{path}.type must be a non-empty string.");
        }
        else if (!controlTypes.Contains(type))
        {
            AddError(
                errors,
                $"{path}.type '{type}' is not both configured in livegen.form_controls and supported by the LiveGen renderer.");
        }

        var name = GetStringProperty(field, "name");
        if (string.IsNullOrWhiteSpace(name))
        {
            AddError(errors, $"{path}.name must be a non-empty string.");
        }
        else if (!allFieldNames.Add(name))
        {
            AddError(errors, $"{path}.name duplicates a field name elsewhere in the form (names are case-insensitive).");
        }

        RequireString(field, "label", path, errors);
        ValidateBooleanProperties(field, path, errors);
        ValidateTranslationObject(field, "labelTranslations", path, errors);
        ValidateTranslationObject(field, "placeholderTranslations", path, errors);
        ValidateTranslationObject(field, "errorMessageTranslations", path, errors);
        ValidateTranslationObject(field, "titleTranslations", path, errors);
        ValidatePropertyValue(field, "regexPattern", JsonValueKind.String, path, errors);
        ValidatePropertyValue(field, "controlCss", JsonValueKind.String, path, errors);
        ValidatePropertyValue(field, "errorMessage", JsonValueKind.String, path, errors);

        if (TryGetProperty(field, "regexPattern", out var regexPattern) &&
            regexPattern.ValueKind == JsonValueKind.String)
        {
            var pattern = regexPattern.GetString() ?? string.Empty;
            if (!string.IsNullOrWhiteSpace(pattern) &&
                (string.Equals(pattern, customMarker, StringComparison.Ordinal) ||
                 !allowedPatterns.Contains(pattern)))
            {
                AddError(errors, $"{path}.regexPattern is not a supported livegen.validation_patterns value.");
            }
        }

        ValidateOptionItems(field, type, path, controlNames, errors);
        ValidateValidationObject(field, path, errors, allowedPatterns, customMarker);
        ValidateCascadeItems(field, path, errors);
        ValidateRequiredValidationSupport(field, type, path, errors);

        var hasNestedFields = TryGetProperty(field, "fields", out var nestedFields);
        var hasChildren = TryGetProperty(field, "children", out var children);
        if (hasNestedFields && hasChildren)
            AddError(errors, $"{path} must use either fields or children for nesting, not both.");

        if (hasNestedFields || hasChildren)
        {
            if (type is null || !containerTypes.Contains(type) || !ContainerTypes.Contains(type))
            {
                AddError(
                    errors,
                    $"{path} has nested fields, but '{type ?? "(missing type)"}' is not a sample-backed container type.");
            }
            else
            {
                foundContainerTypes.Add(type);
            }
        }

        if (hasNestedFields)
        {
            ValidateFieldArray(
                nestedFields,
                $"{path}.fields",
                controlTypes,
                allowedPatterns,
                customMarker,
                containerTypes,
                foundContainerTypes,
                allFieldNames,
                new HashSet<string>(StringComparer.OrdinalIgnoreCase),
                errors);
        }

        if (hasChildren)
        {
            ValidateFieldArray(
                children,
                $"{path}.children",
                controlTypes,
                allowedPatterns,
                customMarker,
                containerTypes,
                foundContainerTypes,
                allFieldNames,
                new HashSet<string>(StringComparer.OrdinalIgnoreCase),
                errors);
        }

        ValidateRuntimeControlNames(field, type, name, path, controlNames, errors);
        if (type is not null &&
            OptionRequiredTypes.Contains(type) &&
            (!TryGetProperty(field, "optionItems", out var choices) ||
             choices.ValueKind != JsonValueKind.Array ||
             choices.GetArrayLength() == 0))
        {
            AddError(errors, $"{path}.optionItems must contain at least one option for '{type}'.");
        }

    }

    private static void ValidateAllowedFieldProperties(
        JsonElement field,
        string? type,
        string path,
        List<string> errors)
    {
        var allowed = new HashSet<string>(CommonFieldProperties, StringComparer.OrdinalIgnoreCase);
        if (type is not null && ControlSpecificProperties.TryGetValue(type, out var typeProperties))
            allowed.UnionWith(typeProperties);

        ValidateAllowedProperties(field, path, allowed, errors);
    }

    private static void ValidateRequiredValidationSupport(
        JsonElement field,
        string? type,
        string path,
        List<string> errors)
    {
        if (!string.Equals(type, "multiselect", StringComparison.OrdinalIgnoreCase))
            return;

        var requiredByFlag =
            TryGetProperty(field, "isRequired", out var isRequired) &&
            isRequired.ValueKind == JsonValueKind.True;
        var requiredByValidation =
            TryGetProperty(field, "validations", out var validations) &&
            validations.ValueKind == JsonValueKind.Object &&
            TryGetProperty(validations, "required", out var validationRequired) &&
            validationRequired.ValueKind == JsonValueKind.True;

        if (requiredByFlag || requiredByValidation)
        {
            AddError(
                errors,
                $"{path}.isRequired is not supported for 'multiselect'; the renderer does not validate its option controls as a required field.");
        }
    }

    private static void ValidateAllowedProperties(
        JsonElement element,
        string path,
        HashSet<string> allowedProperties,
        List<string> errors)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var property in element.EnumerateObject())
        {
            var propertyPath = $"{path}.{property.Name}";
            if (!seen.Add(property.Name))
                AddError(errors, $"{propertyPath} duplicates a property name (property names are case-insensitive).");
            if (!allowedProperties.Contains(property.Name))
            {
                AddError(errors, $"{propertyPath} is not a supported LiveGen JSON property.");
            }
            else if (!allowedProperties.Any(name => string.Equals(name, property.Name, StringComparison.Ordinal)))
            {
                AddError(errors, $"{propertyPath} has incorrect casing; use the exact LiveGen property name.");
            }
        }
    }

    private static void ValidateBooleanProperties(JsonElement field, string path, List<string> errors)
    {
        foreach (var propertyName in new[] { "isRequired", "isEnable", "isVisible", "fieldLock", "readonly", "multiple" })
        {
            if (TryGetProperty(field, propertyName, out var value) &&
                value.ValueKind != JsonValueKind.True &&
                value.ValueKind != JsonValueKind.False)
            {
                AddError(errors, $"{path}.{propertyName} must be a boolean.");
            }
        }
    }

    private static void ValidateOptionItems(
        JsonElement field,
        string? type,
        string path,
        HashSet<string> controlNames,
        List<string> errors)
    {
        if (!TryGetProperty(field, "optionItems", out var optionItems))
            return;
        if (optionItems.ValueKind != JsonValueKind.Array)
        {
            AddError(errors, $"{path}.optionItems must be an array.");
            return;
        }

        for (var index = 0; index < optionItems.GetArrayLength(); index++)
        {
            var item = optionItems[index];
            var itemPath = $"{path}.optionItems[{index}]";
            if (item.ValueKind != JsonValueKind.Object)
            {
                AddError(errors, $"{itemPath} must be an object.");
                continue;
            }

            var itemProperties = new HashSet<string>(OptionItemProperties, StringComparer.OrdinalIgnoreCase);
            if (!string.Equals(type, "cardselect", StringComparison.OrdinalIgnoreCase))
                itemProperties.Remove("icon");
            ValidateAllowedProperties(item, itemPath, itemProperties, errors);
            RequireString(item, "text", itemPath, errors);
            if (!TryGetProperty(item, "value", out var optionValue) ||
                optionValue.ValueKind == JsonValueKind.Null ||
                optionValue.ValueKind == JsonValueKind.Object ||
                optionValue.ValueKind == JsonValueKind.Array ||
                optionValue.ValueKind == JsonValueKind.Undefined)
            {
                AddError(errors, $"{itemPath}.value must be a non-null scalar value.");
            }
            else if (string.Equals(type, "multiselect", StringComparison.OrdinalIgnoreCase))
            {
                var name = GetStringProperty(field, "name");
                if (!string.IsNullOrWhiteSpace(name))
                {
                    var optionKey = Regex.Replace(optionValue.ToString(), @"\s+", "_");
                    var derivedName = $"{name}_{optionKey}";
                    if (!controlNames.Add(derivedName))
                    {
                        AddError(errors, $"{itemPath}.value creates a duplicate renderer control name '{derivedName}'.");
                    }
                }
            }
            ValidatePropertyValue(item, "icon", JsonValueKind.String, itemPath, errors);
            ValidateTranslationObject(item, "textTranslations", itemPath, errors);
        }
    }

    private static void ValidateRuntimeControlNames(
        JsonElement field,
        string? type,
        string? name,
        string path,
        HashSet<string> controlNames,
        List<string> errors)
    {
        if (string.IsNullOrWhiteSpace(type) || string.IsNullOrWhiteSpace(name))
            return;

        var suffixes = type.ToLowerInvariant() switch
        {
            "daterange" => new[] { "_from", "_to" },
            "currency" => new[]
            {
                "_initial_price", "_profit_percent", "_selling_price", "_gst_percent", "_total",
                "_discount_percent"
            },
            "cascadeselect" => new[] { "_parent" },
            "datetime" => new[] { "_time" },
            "photowithcomment" => new[] { "_comment", "_guid" },
            "documentwithexpiration" => new[] { "_from_date", "_to_date", "_guid" },
            "documentwithexpirationandremarknote" => new[] { "_from_date", "_to_date", "_remark", "_guid" },
            _ => Array.Empty<string>()
        };

        if (!string.Equals(type, "multiselect", StringComparison.OrdinalIgnoreCase))
        {
            AddRuntimeControlName(name, path, controlNames, errors);
        }

        foreach (var suffix in suffixes)
            AddRuntimeControlName(name + suffix, path, controlNames, errors);
    }

    private static void AddRuntimeControlName(
        string name,
        string path,
        HashSet<string> controlNames,
        List<string> errors)
    {
        if (!controlNames.Add(name))
            AddError(errors, $"{path}.name collides with a renderer-generated control name '{name}'.");
    }

    private static HashSet<string> Set(params string[] values) =>
        new(values, StringComparer.OrdinalIgnoreCase);

    private static void ValidateValidationObject(
        JsonElement field,
        string path,
        List<string> errors,
        HashSet<string> allowedPatterns,
        string? customMarker)
    {
        if (!TryGetProperty(field, "validations", out var validations))
            return;
        var validationPath = $"{path}.validations";
        if (validations.ValueKind != JsonValueKind.Object)
        {
            AddError(errors, $"{validationPath} must be an object.");
            return;
        }

        ValidateAllowedProperties(validations, validationPath, ValidationProperties, errors);
        foreach (var propertyName in new[] { "required", "email" })
        {
            if (TryGetProperty(validations, propertyName, out var value) &&
                value.ValueKind != JsonValueKind.True &&
                value.ValueKind != JsonValueKind.False)
            {
                AddError(errors, $"{validationPath}.{propertyName} must be a boolean.");
            }
        }
        foreach (var propertyName in new[] { "minLength", "maxLength", "min", "max" })
        {
            if (TryGetProperty(validations, propertyName, out var value) &&
                value.ValueKind != JsonValueKind.Number)
            {
                AddError(errors, $"{validationPath}.{propertyName} must be a number.");
            }
        }

        if (TryGetProperty(validations, "pattern", out var pattern))
        {
            if (pattern.ValueKind != JsonValueKind.String)
            {
                AddError(errors, $"{validationPath}.pattern must be a string.");
            }
            else
            {
                var patternValue = pattern.GetString() ?? string.Empty;
                if (!string.IsNullOrWhiteSpace(patternValue) &&
                    (string.Equals(patternValue, customMarker, StringComparison.Ordinal) ||
                     !allowedPatterns.Contains(patternValue)))
                {
                    AddError(errors, $"{validationPath}.pattern is not a supported livegen.validation_patterns value.");
                }
            }
        }
    }

    private static void ValidateCascadeItems(JsonElement field, string path, List<string> errors)
    {
        if (!TryGetProperty(field, "cascadeItems", out var items))
            return;
        if (items.ValueKind != JsonValueKind.Array)
        {
            AddError(errors, $"{path}.cascadeItems must be an array.");
            return;
        }

        for (var index = 0; index < items.GetArrayLength(); index++)
        {
            var item = items[index];
            var itemPath = $"{path}.cascadeItems[{index}]";
            if (item.ValueKind != JsonValueKind.Object)
            {
                AddError(errors, $"{itemPath} must be an object.");
                continue;
            }

            ValidateAllowedProperties(item, itemPath, CascadeItemProperties, errors);
            RequireString(item, "text", itemPath, errors);
            RequireString(item, "value", itemPath, errors);
            RequireString(item, "parent", itemPath, errors);
        }
    }

    private static void ValidatePropertyValue(
        JsonElement element,
        string propertyName,
        JsonValueKind expectedKind,
        string path,
        List<string> errors)
    {
        if (TryGetProperty(element, propertyName, out var value) && value.ValueKind != expectedKind)
            AddError(errors, $"{path}.{propertyName} must be a {expectedKind.ToString().ToLowerInvariant()}.");
    }

    private static void ValidateTranslationObject(
        JsonElement element,
        string propertyName,
        string path,
        List<string> errors)
    {
        if (!TryGetProperty(element, propertyName, out var translations))
            return;
        if (translations.ValueKind != JsonValueKind.Object)
        {
            AddError(errors, $"{path}.{propertyName} must be an object.");
            return;
        }
        foreach (var property in translations.EnumerateObject())
        {
            if (property.Value.ValueKind != JsonValueKind.String)
                AddError(errors, $"{path}.{propertyName}.{property.Name} must be a string.");
        }
    }

    private static void RequireString(
        JsonElement element,
        string propertyName,
        string path,
        List<string> errors)
    {
        if (!TryGetProperty(element, propertyName, out var value) ||
            value.ValueKind != JsonValueKind.String ||
            string.IsNullOrWhiteSpace(value.GetString()))
        {
            AddError(errors, $"{path}.{propertyName} must be a non-empty string.");
        }
    }

    private static bool HasNonEmptyString(JsonElement element, string propertyName)
    {
        return TryGetProperty(element, propertyName, out var value) &&
               value.ValueKind == JsonValueKind.String &&
               !string.IsNullOrWhiteSpace(value.GetString());
    }

    private static void CollectContainerTypes(JsonElement fields, HashSet<string> containerTypes)
    {
        if (fields.ValueKind != JsonValueKind.Array)
            return;

        foreach (var field in fields.EnumerateArray())
        {
            if (field.ValueKind != JsonValueKind.Object)
                continue;

            var type = GetStringProperty(field, "type");
            var hasNestedFields = TryGetProperty(field, "fields", out var nestedFields);
            var hasChildren = TryGetProperty(field, "children", out var children);
            if (hasNestedFields || hasChildren)
            {
                if (!string.IsNullOrWhiteSpace(type))
                    containerTypes.Add(type);
                if (hasNestedFields)
                    CollectContainerTypes(nestedFields, containerTypes);
                if (hasChildren)
                    CollectContainerTypes(children, containerTypes);
            }
        }
    }

    private static void CollectFieldTypes(JsonElement node, HashSet<string> fieldTypes)
    {
        if (node.ValueKind == JsonValueKind.Object)
        {
            if (TryGetProperty(node, "type", out var type) && type.ValueKind == JsonValueKind.String)
            {
                var typeValue = type.GetString();
                if (!string.IsNullOrWhiteSpace(typeValue))
                    fieldTypes.Add(typeValue);
            }

            foreach (var property in node.EnumerateObject())
                CollectFieldTypes(property.Value, fieldTypes);
        }
        else if (node.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in node.EnumerateArray())
                CollectFieldTypes(item, fieldTypes);
        }
    }

    private static void InspectFields(
        JsonElement fields,
        List<HashSet<string>> fieldPropertySets,
        HashSet<string> containerTypes,
        HashSet<string> optionItemProperties,
        HashSet<string> requestedExampleTypes,
        Dictionary<string, JsonNode> containerExamples)
    {
        if (fields.ValueKind != JsonValueKind.Array)
            return;

        foreach (var field in fields.EnumerateArray())
        {
            if (field.ValueKind != JsonValueKind.Object)
                continue;

            var propertyNames = new HashSet<string>(
                field.EnumerateObject().Select(property => property.Name),
                StringComparer.OrdinalIgnoreCase);
            fieldPropertySets.Add(propertyNames);

            if (TryGetProperty(field, "optionItems", out var optionItems) &&
                optionItems.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in optionItems.EnumerateArray())
                {
                    if (item.ValueKind == JsonValueKind.Object)
                    {
                        foreach (var property in item.EnumerateObject())
                            optionItemProperties.Add(property.Name);
                    }
                }
            }

            var type = GetStringProperty(field, "type");
            if (TryGetProperty(field, "fields", out var nestedFields))
            {
                if (!string.IsNullOrWhiteSpace(type))
                {
                    containerTypes.Add(type);
                    if (requestedExampleTypes.Contains(type) && !containerExamples.ContainsKey(type))
                        containerExamples[type] = CreateStructureExample(field)!;
                }
                InspectFields(
                    nestedFields,
                    fieldPropertySets,
                    containerTypes,
                    optionItemProperties,
                    requestedExampleTypes,
                    containerExamples);
            }
        }
    }

    private static JsonNode? CreateStructureExample(JsonElement field)
    {
        if (field.ValueKind != JsonValueKind.Object)
            return JsonNode.Parse(field.GetRawText());

        var example = new JsonObject();
        foreach (var property in field.EnumerateObject())
        {
            if (property.Value.ValueKind == JsonValueKind.Array)
            {
                var values = new JsonArray();
                var maxItems = string.Equals(property.Name, "fields", StringComparison.OrdinalIgnoreCase) ? 2 : 1;
                foreach (var item in property.Value.EnumerateArray().Take(maxItems))
                    values.Add(CreateStructureExample(item));
                example[property.Name] = values;
            }
            else
            {
                example[property.Name] = JsonNode.Parse(property.Value.GetRawText());
            }
        }

        return example;
    }

    private static string? GetStringProperty(JsonElement element, string propertyName)
    {
        return TryGetProperty(element, propertyName, out var value) &&
               value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }

    private static bool ContainsPhrase(string text, string phrase)
    {
        return !string.IsNullOrWhiteSpace(phrase) &&
               Regex.IsMatch(
                   text,
                   $@"(?<![\p{{L}}\p{{N}}]){Regex.Escape(phrase.Trim())}(?![\p{{L}}\p{{N}}])",
                   RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    }

    private static bool ContainsAnyPhrase(string text, params string[] phrases) =>
        phrases.Any(phrase => ContainsPhrase(text, phrase));

    private static bool IsRepeaterType(string type) =>
        type.Contains("repeater", StringComparison.OrdinalIgnoreCase) ||
        type.Contains("repeatable", StringComparison.OrdinalIgnoreCase);

    private static bool TryGetProperty(JsonElement element, string propertyName, out JsonElement value)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (var property in element.EnumerateObject())
            {
                if (string.Equals(property.Name, propertyName, StringComparison.OrdinalIgnoreCase))
                {
                    value = property.Value;
                    return true;
                }
            }
        }

        value = default;
        return false;
    }

    private static string FormatValues(IEnumerable<string> values)
    {
        var formatted = values.OrderBy(value => value, StringComparer.OrdinalIgnoreCase).ToArray();
        return formatted.Length == 0 ? "(none)" : string.Join(", ", formatted);
    }

    private static void AddError(List<string> errors, string message)
    {
        if (errors.Count < 25)
            errors.Add(message);
    }
}
