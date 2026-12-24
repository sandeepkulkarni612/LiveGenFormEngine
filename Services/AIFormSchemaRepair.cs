using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Services;

public static class AIFormSchemaRepair
{
    private static readonly IReadOnlyDictionary<string, string> FieldPropertyAliases =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["id"] = "id",
            ["type"] = "type",
            ["name"] = "name",
            ["label"] = "label",
            ["title"] = "title",
            ["placeholder"] = "placeholder",
            ["value"] = "value",
            ["isrequired"] = "isRequired",
            ["is_required"] = "isRequired",
            ["required"] = "isRequired",
            ["isenable"] = "isEnable",
            ["is_enable"] = "isEnable",
            ["is_enabled"] = "isEnable",
            ["isvisible"] = "isVisible",
            ["is_visible"] = "isVisible",
            ["fieldlock"] = "fieldLock",
            ["field_lock"] = "fieldLock",
            ["readonly"] = "readonly",
            ["read_only"] = "readonly",
            ["regexpattern"] = "regexPattern",
            ["regex_pattern"] = "regexPattern",
            ["controlcss"] = "controlCss",
            ["control_css"] = "controlCss",
            ["errormessage"] = "errorMessage",
            ["error_message"] = "errorMessage",
            ["datatype"] = "dataType",
            ["data_type"] = "dataType",
            ["optionitems"] = "optionItems",
            ["option_items"] = "optionItems",
            ["options"] = "optionItems",
            ["default_value"] = "value",
            ["min"] = "min",
            ["min_value"] = "min",
            ["max"] = "max",
            ["max_value"] = "max",
            ["multiple"] = "multiple",
            ["accept"] = "accept",
            ["fields"] = "fields",
            ["children"] = "children",
            ["currency_type"] = "currencyType",
            ["currency_symbol"] = "currencySymbol",
            ["otp_length"] = "otpLength",
            ["parent_label"] = "parentLabel",
            ["child_label"] = "childLabel",
            ["cascade_items"] = "cascadeItems",
            ["counter_prefix"] = "counterPrefix",
            ["formula_expression"] = "formulaExpression",
            ["formula_fields"] = "formulaFields",
            ["source_field"] = "sourceField",
            ["matrix_rows"] = "matrixRows",
            ["matrix_cols"] = "matrixCols",
            ["matrix_row_headers"] = "matrixRowHeaders",
            ["matrix_col_headers"] = "matrixColHeaders",
            ["progress_label"] = "progressLabel",
            ["current_field"] = "currentField",
            ["total_field"] = "totalField"
        };

    private static readonly IReadOnlyDictionary<string, string[]> ControlLabelAliases =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["multiline"] = ["text area", "multi line"]
        };

    public static JsonObject? ParseObject(string json)
    {
        json = TryExtractRootJsonObject(json);
        using var document = JsonDocument.Parse(json);
        EnsureNoDuplicateProperties(document.RootElement, "$");
        if (document.RootElement.ValueKind == JsonValueKind.Object)
        {
            return ConvertToNode(document.RootElement) as JsonObject;
        }

        if (document.RootElement.ValueKind == JsonValueKind.Array &&
            document.RootElement.GetArrayLength() > 0 &&
            document.RootElement[0].ValueKind == JsonValueKind.Object)
        {
            var firstObject = document.RootElement[0];
            if (ContainsRootFieldArray(firstObject) ||
                HasKnownSchemaWrapper(firstObject))
            {
                return ConvertToNode(firstObject) as JsonObject;
            }

            if (document.RootElement.EnumerateArray().All(IsFieldDefinition))
            {
                return new JsonObject
                {
                    ["fields"] = ConvertToNode(document.RootElement)
                };
            }

            return ConvertToNode(firstObject) as JsonObject;
        }

        throw new JsonException("The generated JSON must be a form schema object.");
    }

    private static string TryExtractRootJsonObject(string raw)
    {
        var trimmed = raw?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmed))
            return trimmed;

        try
        {
            using var _ = JsonDocument.Parse(trimmed);
            return trimmed;
        }
        catch (JsonException)
        {
        }

        for (var startIndex = 0; startIndex < trimmed.Length; startIndex++)
        {
            if (trimmed[startIndex] is not ('{' or '['))
                continue;
            var candidate = TryExtractBalancedJsonCandidate(trimmed, startIndex);
            if (candidate is null)
                continue;
            try
            {
                using var _ = JsonDocument.Parse(candidate);
                return candidate;
            }
            catch (JsonException)
            {
            }
        }

        return trimmed;
    }

    private static string? TryExtractBalancedJsonCandidate(string text, int startIndex)
    {
        var stack = new Stack<char>();
        var inString = false;
        var isEscaped = false;

        for (var index = startIndex; index < text.Length; index++)
        {
            var ch = text[index];
            if (inString)
            {
                if (isEscaped)
                {
                    isEscaped = false;
                    continue;
                }

                if (ch == '\\')
                {
                    isEscaped = true;
                    continue;
                }

                if (ch == '"')
                    inString = false;

                continue;
            }

            if (ch == '"')
            {
                inString = true;
                continue;
            }

            if (ch is '{' or '[')
            {
                stack.Push(ch);
                continue;
            }

            if (ch is not ('}' or ']'))
                continue;
            if (stack.Count == 0)
                return null;

            var open = stack.Peek();
            if ((open == '{' && ch != '}') || (open == '[' && ch != ']'))
                return null;

            stack.Pop();
            if (stack.Count == 0)
                return text.Substring(startIndex, index - startIndex + 1);
        }

        return null;
    }

    public static IReadOnlyList<string> NormalizeContainerNames(JsonObject schema)
    {
        var changes = new List<string>();
        NormalizeContainerNames(schema["fields"] as JsonArray, "fields", changes);
        NormalizeContainerNames(schema["sections"] as JsonArray, "sections", changes);
        return changes;
    }

    public static IReadOnlyList<string> NormalizeRootStructure(
        JsonObject schema,
        string? fallbackTitle = null)
    {
        var changes = new List<string>();
        if (schema["fields"] is not JsonArray && schema["sections"] is not JsonArray)
        {
            var wrapperName = new[] { "form", "formSchema", "schema" }
                .FirstOrDefault(name =>
                    schema[name] is JsonObject wrapper &&
                    (wrapper["fields"] is JsonArray || wrapper["sections"] is JsonArray));
            if (wrapperName is not null && schema[wrapperName] is JsonObject wrappedSchema)
            {
                foreach (var property in wrappedSchema.ToArray())
                {
                    if (schema[property.Key] is null)
                        schema[property.Key] = property.Value?.DeepClone();
                }

                schema.Remove(wrapperName);
                changes.Add($"Unwrapped the nested '{wrapperName}' form schema to the canonical root.");
            }
        }

        if (schema["fields"] is not JsonArray &&
            schema["sections"] is not JsonArray &&
            TryFindNestedRootSchema(schema, out var topLevelWrapper, out var nestedSchema))
        {
            foreach (var property in nestedSchema!.ToArray())
            {
                if (schema[property.Key] is null)
                    schema[property.Key] = property.Value?.DeepClone();
            }

            if (!string.IsNullOrWhiteSpace(topLevelWrapper))
                schema.Remove(topLevelWrapper);
            changes.Add(
                $"Promoted a nested form schema from '{topLevelWrapper}' to the canonical root.");
        }

        if (schema["fields"] is not JsonArray &&
            schema["sections"] is not JsonArray &&
            IsFieldDefinition(schema))
        {
            var field = (JsonObject)schema.DeepClone();
            schema.Clear();
            schema["fields"] = new JsonArray(field);
            changes.Add("Wrapped a single root field object in the canonical fields array.");
        }

        if (schema["fields"] is not JsonArray && schema["sections"] is JsonArray legacySections)
        {
            schema["fields"] = legacySections.DeepClone();
            schema.Remove("sections");
            changes.Add("Moved the legacy root sections array to the renderer's root fields array.");
        }

        if (schema["fields"] is not JsonArray &&
            schema["sections"] is not JsonArray)
            TryNormalizeFieldMap(schema, changes);

        if (string.IsNullOrWhiteSpace(GetString(schema["title"])) &&
            !string.IsNullOrWhiteSpace(GetString(schema["formTitle"])))
        {
            schema["title"] = GetString(schema["formTitle"]);
            changes.Add("Normalized the legacy formTitle property to the Designer's title property.");
        }

        if (schema["formTitle"] is not null)
        {
            schema.Remove("formTitle");
            if (changes.All(change => !change.StartsWith(
                    "Normalized the legacy formTitle",
                    StringComparison.Ordinal)))
            {
                changes.Add("Removed the redundant legacy formTitle property.");
            }
        }

        if (schema["label"] is JsonNode legacyLabel)
        {
            if (string.IsNullOrWhiteSpace(GetString(schema["title"])) &&
                !string.IsNullOrWhiteSpace(GetString(legacyLabel)))
            {
                schema["title"] = GetString(legacyLabel);
                changes.Add("Normalized the root label property to the form title.");
            }

            schema.Remove("label");
        }

        RemoveUnsupportedRootProperties(schema, changes);

        if (string.IsNullOrWhiteSpace(GetString(schema["title"])) &&
            !string.IsNullOrWhiteSpace(fallbackTitle))
        {
            schema["title"] = CreateFallbackTitle(fallbackTitle);
            changes.Add("Added a missing form title derived from the user's request.");
        }

        NormalizeLegacyChildren(schema["fields"] as JsonArray, "fields", changes);
        return changes;
    }

    public static IReadOnlyList<string> RepairRequestedContainerFields(
        JsonObject schema,
        string instruction,
        IEnumerable<(string Label, string Type)> databaseControls,
        IEnumerable<(string Type, string Pattern)> validationPatterns)
    {
        var requirements = AIFormSchemaValidator.FindRequestedContainerFields(instruction);
        var nestedRequirements = AIFormSchemaValidator.FindNestedContainerRequirements(instruction);
        if (requirements.Count == 0)
            return Array.Empty<string>();

        var promptFields = AIFormPromptPlanner.PlanFields(
            instruction,
            databaseControls,
            validationPatterns)
            .ToDictionary(
                field => $"{field.ContainerLabel}\0{field.Label}",
                StringComparer.OrdinalIgnoreCase);
        var changes = new List<string>();
        var rootFields = schema["fields"] as JsonArray;
        if (rootFields is null)
            return changes;

        var parentLabel = nestedRequirements.FirstOrDefault().ParentLabel;
        if (string.IsNullOrWhiteSpace(parentLabel))
            parentLabel = requirements[0].ContainerLabel;

        var parentContainer = FindContainer(rootFields, parentLabel);
        if (parentContainer is null)
        {
            var hasExistingContainers = rootFields.OfType<JsonObject>().Any(IsContainer);
            parentContainer = CreateContainer(parentLabel);
            if (!hasExistingContainers && nestedRequirements.Count > 0)
            {
                parentContainer["fields"] = rootFields.DeepClone();
                schema["fields"] = new JsonArray(parentContainer);
                rootFields = schema["fields"]!.AsArray();
            }
            else
            {
                rootFields.Add(parentContainer);
            }
            changes.Add($"Created the requested '{parentLabel}' container.");
        }

        foreach (var (containerLabel, fieldLabels) in requirements)
        {
            var container = string.Equals(containerLabel, parentLabel, StringComparison.OrdinalIgnoreCase)
                ? parentContainer
                : FindContainer(rootFields, containerLabel);

            if (container is null)
            {
                container = CreateContainer(containerLabel);
                AddContainerToParent(parentContainer, container);
                changes.Add($"Created the requested '{containerLabel}' container.");
            }
            else if (!string.Equals(containerLabel, parentLabel, StringComparison.OrdinalIgnoreCase))
            {
                MoveContainerIntoParent(parentContainer, container, rootFields);
            }

            var nestedFields = container["fields"] as JsonArray ?? new JsonArray();
            container["fields"] = nestedFields;
            foreach (var fieldLabel in fieldLabels)
            {
                if (ContainsDirectField(nestedFields, fieldLabel))
                    continue;

                var field = promptFields.TryGetValue(
                    $"{containerLabel}\0{fieldLabel}",
                    out var promptField)
                    ? AIFormPromptPlanner.CreateField(
                        promptField,
                        string.Equals(containerLabel, parentLabel, StringComparison.OrdinalIgnoreCase)
                            ? null
                            : containerLabel)
                    : null;
                if (field is null)
                    continue;

                nestedFields.Add(field);
                changes.Add(
                    $"Added the requested '{fieldLabel}' field to '{containerLabel}'.");
            }
        }

        return changes;
    }

    public static IReadOnlyList<string> RepairRequestedControlTypes(
        JsonObject schema,
        string instruction,
        IEnumerable<(string Label, string Type)> databaseControls,
        IEnumerable<(string Type, string Pattern)> validationPatterns)
    {
        var controls = databaseControls.ToArray();
        var plans = AIFormPromptPlanner.PlanExplicitControls(
            instruction,
            controls,
            validationPatterns);
        if (plans.Count == 0)
            return Array.Empty<string>();

        var changes = new List<string>();
        var rootFields = schema["fields"] as JsonArray;
        if (rootFields is null)
        {
            rootFields = new JsonArray();
            schema["fields"] = rootFields;
        }

        var hasExistingContainers = rootFields.OfType<JsonObject>().Any(IsContainer);
        var formSection = FindContainer(rootFields, "Form Details");
        JsonArray sectionFields;
        if (formSection is null && !hasExistingContainers)
        {
            // Keep backward compatibility when the model returned a flat list of fields.
            formSection = CreateContainer("Form Details");
            formSection["fields"] = rootFields.DeepClone();
            schema["fields"] = new JsonArray(formSection);
            rootFields = schema["fields"]!.AsArray();
            sectionFields = formSection["fields"]!.AsArray();
            changes.Add("Created a Form Details section for requested controls.");
        }
        else if (formSection is not null)
        {
            sectionFields = formSection["fields"] as JsonArray ?? new JsonArray();
            formSection["fields"] = sectionFields;
        }
        else
        {
            // Do NOT wrap an already multi-section form inside a synthetic Form Details section.
            sectionFields = rootFields;
        }

        var existingNames = CollectFieldNames(rootFields);

        foreach (var plan in plans)
        {
            var isSectionPlan = plan.Type.Equals("section", StringComparison.OrdinalIgnoreCase);
            var isRepeaterPlan = plan.Type.Equals("repeater", StringComparison.OrdinalIgnoreCase) ||
                                 plan.Type.Equals("repeatable-section", StringComparison.OrdinalIgnoreCase);

            if (isSectionPlan || isRepeaterPlan)
            {
                // Skip adding a container when a container of the same type (or alias) already exists anywhere in the schema.
                if (ContainsContainerType(rootFields, plan.Type) ||
                    FindFieldRecursive(rootFields, plan.Label) is not null)
                {
                    continue;
                }

                var container = CreateContainer(plan.Label);
                container["type"] = isRepeaterPlan ? "repeater" : "section";
                container["name"] = MakeUniqueName(existingNames, GetString(container["name"]) ?? plan.Label);

                var starterLabel = isRepeaterPlan ? $"{plan.Label} item" : $"{plan.Label} details";
                var starterField = AIFormPromptPlanner.CreateField(
                    new AIFormPromptField(
                        plan.ContainerLabel,
                        starterLabel,
                        "text",
                        string.Empty,
                        Array.Empty<string>()),
                    plan.Label);
                starterField["name"] = MakeUniqueName(existingNames, GetString(starterField["name"]) ?? starterLabel);
                container["fields"] = new JsonArray(starterField);

                sectionFields.Add(container);
                changes.Add($"Added the requested '{plan.Label}' {(isRepeaterPlan ? "repeater" : "section")} with a starter field.");
                continue;
            }

            // Search the full nested tree before assuming the field is missing.
            var existingField = FindFieldRecursive(rootFields, plan.Label);
            if (existingField is not null)
            {
                if (!IsContainer(existingField))
                {
                    existingField["type"] = plan.Type;
                    if (!string.IsNullOrWhiteSpace(plan.RegexPattern))
                        existingField["regexPattern"] = plan.RegexPattern;
                    if (plan.Options.Count > 0)
                    {
                        existingField["optionItems"] = new JsonArray(
                            plan.Options.Select(option => new JsonObject
                            {
                                ["text"] = option,
                                ["value"] = option.ToLowerInvariant()
                            }).ToArray());
                    }
                    changes.Add(
                        $"Changed '{plan.Label}' to the requested '{plan.Type}' control.");
                }
                continue;
            }

            // Avoid appending duplicate generic controls (e.g. "Signature", "Email", "GPS location")
            // when the requested control type already exists inside a nested section or repeater.
            if (ContainsFieldType(rootFields, plan.Type))
                continue;

            var newField = AIFormPromptPlanner.CreateField(plan);
            newField["name"] = MakeUniqueName(existingNames, GetString(newField["name"]) ?? plan.Label);
            sectionFields.Add(newField);
            changes.Add($"Added the requested '{plan.Label}' control.");
        }

        return changes;
    }

    private static void RemoveUnsupportedRootProperties(
        JsonObject schema,
        List<string> changes)
    {
        var allowedProperties = new HashSet<string>(
            ["id", "title", "formTitle", "description", "type", "layout", "fields", "sections"],
            StringComparer.OrdinalIgnoreCase);
        foreach (var property in schema.ToArray())
        {
            if (allowedProperties.Contains(property.Key))
                continue;

            schema.Remove(property.Key);
            changes.Add($"Removed unsupported root property '{property.Key}'.");
        }
    }

    private static JsonObject CreateContainer(string label)
    {
        return new JsonObject
        {
            ["type"] = "section",
            ["name"] = CreateFieldName(label),
            ["label"] = label,
            ["fields"] = new JsonArray()
        };
    }

    private static JsonObject? FindContainer(JsonArray fields, string label)
    {
        foreach (var field in fields)
        {
            if (field is not JsonObject fieldObject)
                continue;
            if (IsContainer(fieldObject) &&
                MatchesLabel(fieldObject, label))
            {
                return fieldObject;
            }

            if (fieldObject["fields"] is JsonArray nestedFields &&
                FindContainer(nestedFields, label) is JsonObject nestedContainer)
            {
                return nestedContainer;
            }
        }

        return null;
    }

    private static bool IsContainer(JsonObject field) =>
        field["type"]?.GetValue<string>() is string type &&
        (type.Equals("section", StringComparison.OrdinalIgnoreCase) ||
         type.Equals("repeater", StringComparison.OrdinalIgnoreCase) ||
         type.Equals("repeatable-section", StringComparison.OrdinalIgnoreCase));

    private static bool MatchesLabel(JsonObject field, string label) =>
        new[] { "label", "title", "name" }
            .Select(property => GetString(field[property]))
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .Any(value => NormalizeFieldLabel(value!) == NormalizeFieldLabel(label));

    private static bool ContainsDirectField(JsonArray fields, string label) =>
        fields.OfType<JsonObject>().Any(field => MatchesLabel(field, label));

    private static JsonObject? FindDirectField(JsonArray fields, string label) =>
        fields.OfType<JsonObject>().FirstOrDefault(field => MatchesLabel(field, label));

    private static void AddContainerToParent(JsonObject parent, JsonObject container)
    {
        var fields = parent["fields"] as JsonArray ?? new JsonArray();
        parent["fields"] = fields;
        fields.Add(container);
    }

    private static void MoveContainerIntoParent(
        JsonObject parent,
        JsonObject container,
        JsonArray rootFields)
    {
        if (parent["fields"] is JsonArray parentFields &&
            parentFields.Any(field => ReferenceEquals(field, container)))
        {
            return;
        }

        RemoveContainerReference(rootFields, container);
        AddContainerToParent(parent, container);
    }

    private static bool RemoveContainerReference(JsonArray fields, JsonObject container)
    {
        for (var index = 0; index < fields.Count; index++)
        {
            if (ReferenceEquals(fields[index], container))
            {
                fields.RemoveAt(index);
                return true;
            }

            if (fields[index] is JsonObject field &&
                field["fields"] is JsonArray nestedFields &&
                RemoveContainerReference(nestedFields, container))
            {
                return true;
            }
        }

        return false;
    }

    private static string NormalizeFieldLabel(string? label) =>
        new((label ?? string.Empty)
            .Where(char.IsLetterOrDigit)
            .Select(char.ToLowerInvariant)
            .ToArray());

    private static string CreateFieldName(string label)
    {
        var words = Regex.Split(label, @"[^A-Za-z0-9]+")
            .Where(word => !string.IsNullOrWhiteSpace(word))
            .ToArray();
        if (words.Length == 0)
            return "field";

        var name = words[0].ToLowerInvariant();
        foreach (var word in words.Skip(1))
            name += char.ToUpperInvariant(word[0]) + word[1..].ToLowerInvariant();
        return name;
    }

    private static bool TryNormalizeFieldMap(JsonObject schema, List<string> changes)
    {
        var rootMetadata = new HashSet<string>(
            ["id", "title", "formTitle", "description", "type", "layout", "label"],
            StringComparer.OrdinalIgnoreCase);
        var fieldEntries = schema
            .Where(property => !rootMetadata.Contains(property.Key))
            .ToArray();

        if (fieldEntries.Length == 0 ||
            fieldEntries.Any(property => property.Value is not JsonObject field || !IsFieldDefinition(field)))
        {
            return false;
        }

        var fields = new JsonArray();
        foreach (var entry in fieldEntries)
        {
            var field = (JsonObject)entry.Value!.DeepClone();
            if (string.IsNullOrWhiteSpace(GetString(field["name"])))
                field["name"] = entry.Key;
            if (string.IsNullOrWhiteSpace(GetString(field["label"])))
                field["label"] = HumanizeFieldName(entry.Key);
            fields.Add(field);
            schema.Remove(entry.Key);
        }

        schema["fields"] = fields;
        changes.Add("Converted a root field-name map to the renderer's fields array.");
        return true;
    }

    private static bool HasKnownSchemaWrapper(JsonElement element) =>
        element.ValueKind == JsonValueKind.Object &&
        new[] { "form", "formSchema", "schema" }.Any(name =>
            TryGetProperty(element, name, out var wrapper) &&
            wrapper.ValueKind == JsonValueKind.Object &&
            (TryGetProperty(wrapper, "fields", out var fields) && fields.ValueKind == JsonValueKind.Array ||
             TryGetProperty(wrapper, "sections", out var sections) && sections.ValueKind == JsonValueKind.Array));

    private static bool ContainsRootFieldArray(JsonElement element) =>
        element.ValueKind == JsonValueKind.Object &&
        (TryGetProperty(element, "fields", out var fields) && fields.ValueKind == JsonValueKind.Array ||
         TryGetProperty(element, "sections", out var sections) && sections.ValueKind == JsonValueKind.Array);

    private static bool IsFieldDefinition(JsonElement element) =>
        element.ValueKind == JsonValueKind.Object &&
        TryGetProperty(element, "type", out _) &&
        (TryGetProperty(element, "name", out _) || TryGetProperty(element, "label", out _));

    private static bool IsFieldDefinition(JsonObject field) =>
        GetString(field["type"]) is not null &&
        (GetString(field["name"]) is not null || GetString(field["label"]) is not null);

    private static string HumanizeFieldName(string name)
    {
        var spaced = Regex.Replace(name, "([a-z0-9])([A-Z])", "$1 $2");
        spaced = Regex.Replace(spaced.Replace('_', ' ').Replace('-', ' '), @"\s+", " ").Trim();
        return spaced.Length == 0
            ? name
            : char.ToUpperInvariant(spaced[0]) + spaced[1..];
    }

    private static string CreateFallbackTitle(string description)
    {
        var firstSentence = Regex.Split(description.Trim(), @"(?<=[.!?])\s+")[0].Trim();
        if (string.IsNullOrWhiteSpace(firstSentence))
            return "Generated Form";

        const int maxTitleLength = 80;
        if (firstSentence.Length > maxTitleLength)
        {
            firstSentence = firstSentence[..maxTitleLength].TrimEnd();
        }

        return firstSentence;
    }

    public static IReadOnlyList<string> NormalizeControlTypes(
        JsonObject schema,
        IEnumerable<(string Label, string Type)> databaseControls)
    {
        var controls = databaseControls.ToArray();
        var changes = new List<string>();
        var fieldNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        NormalizeFields(schema["fields"] as JsonArray, controls, "fields", changes, fieldNames);
        NormalizeFields(schema["sections"] as JsonArray, controls, "sections", changes, fieldNames);
        return changes;
    }

    public static IReadOnlyList<string> NormalizeValidationPatterns(
        JsonObject schema,
        IEnumerable<(string Type, string Pattern)> validationPatterns)
    {
        var patterns = validationPatterns
            .Where(item => !string.IsNullOrWhiteSpace(item.Pattern))
            .ToArray();
        var customMarker = patterns
            .FirstOrDefault(item =>
                string.Equals(item.Type, "Custom", StringComparison.OrdinalIgnoreCase))
            .Pattern;
        var allowedPatterns = patterns
            .Where(item => !string.Equals(item.Pattern, customMarker, StringComparison.Ordinal))
            .Select(item => item.Pattern)
            .ToHashSet(StringComparer.Ordinal);
        var changes = new List<string>();

        NormalizeValidationPatterns(
            schema["fields"] as JsonArray,
            "fields",
            allowedPatterns,
            customMarker,
            changes);
        NormalizeValidationPatterns(
            schema["sections"] as JsonArray,
            "sections",
            allowedPatterns,
            customMarker,
            changes);

        return changes;
    }

    public static IReadOnlyList<string> NormalizeExplicitSignatureFallbacks(
        JsonObject schema,
        IEnumerable<(string Label, string Type)> explicitlyRequestedControls)
    {
        if (!explicitlyRequestedControls.Any(control =>
                string.Equals(control.Type, "signature", StringComparison.OrdinalIgnoreCase)) ||
            ContainsFieldType(schema, "signature"))
        {
            return Array.Empty<string>();
        }

        var changes = new List<string>();
        NormalizeSignatureFallbacks(schema["fields"] as JsonArray, "fields", changes);
        NormalizeSignatureFallbacks(schema["sections"] as JsonArray, "sections", changes);
        return changes;
    }

    public static bool AddRequestedSection(
        JsonObject schema,
        string sectionType,
        IEnumerable<string> sampleSchemas)
    {
        if (ContainsNestedType(schema, sectionType))
            return false;

        var rootProperty = schema["fields"] is JsonArray ? "fields"
            : schema["sections"] is JsonArray ? "sections"
            : null;
        if (rootProperty is null || schema[rootProperty] is not JsonArray fields || fields.Count == 0)
            return false;

        var section = FindSampleContainer(sampleSchemas, sectionType);
        if (section is null)
            return false;

        var title = GetString(schema["title"]) ?? GetString(schema["formTitle"]);
        section["name"] = "formDetails";
        section["label"] = string.IsNullOrWhiteSpace(title) ? "Form Details" : title;
        if (section.ContainsKey("errorMessage"))
            section["errorMessage"] = string.Empty;

        schema[rootProperty] = null;
        section["fields"] = fields;
        schema[rootProperty] = new JsonArray(section);
        return true;
    }

    private static void NormalizeFields(
        JsonArray? fields,
        (string Label, string Type)[] databaseControls,
        string path,
        List<string> changes,
        HashSet<string> fieldNames)
    {
        if (fields is null)
            return;

        for (var index = 0; index < fields.Count; index++)
        {
            if (fields[index] is not JsonObject field)
                continue;

            var fieldPath = $"{path}[{index}]";
            NormalizeFieldPropertyAliases(field, fieldPath, changes);
            var originalType = GetString(field["type"]);
            if (!string.IsNullOrWhiteSpace(originalType))
            {
                var canonicalType = ResolveType(originalType, databaseControls);
                if (canonicalType is not null &&
                    !string.Equals(originalType, canonicalType.Value.Value, StringComparison.Ordinal))
                {
                    field["type"] = canonicalType.Value.Value;
                    changes.Add(
                        $"Normalized '{fieldPath}.type' from '{originalType}' to '{canonicalType.Value.Value}' ({canonicalType.Value.Label}).");
                }
            }

            var type = GetString(field["type"]) ?? "text";
            NormalizeFieldDefaults(field, type, fieldPath, changes, fieldNames);
            NormalizeFields(field["fields"] as JsonArray, databaseControls, $"{fieldPath}.fields", changes, fieldNames);
            NormalizeFields(field["children"] as JsonArray, databaseControls, $"{fieldPath}.children", changes, fieldNames);
        }
    }

    private static void NormalizeValidationPatterns(
        JsonArray? fields,
        string path,
        HashSet<string> allowedPatterns,
        string? customMarker,
        List<string> changes)
    {
        if (fields is null)
            return;

        for (var index = 0; index < fields.Count; index++)
        {
            if (fields[index] is not JsonObject field)
                continue;

            var fieldPath = $"{path}[{index}]";
            if (field["regexPattern"] is JsonValue regexPattern &&
                regexPattern.TryGetValue<string>(out var pattern) &&
                !string.IsNullOrWhiteSpace(pattern) &&
                (string.Equals(pattern, customMarker, StringComparison.Ordinal) ||
                 !allowedPatterns.Contains(pattern)))
            {
                field["regexPattern"] = string.Empty;
                changes.Add(
                    $"Replaced unsupported '{fieldPath}.regexPattern' with an empty pattern.");
            }

            if (field["validations"] is JsonArray validations)
            {
                for (var validationIndex = 0; validationIndex < validations.Count; validationIndex++)
                {
                    if (validations[validationIndex] is not JsonObject validation ||
                        validation["pattern"] is not JsonValue validationPattern ||
                        !validationPattern.TryGetValue<string>(out var validationValue) ||
                        string.IsNullOrWhiteSpace(validationValue) ||
                        (!string.Equals(validationValue, customMarker, StringComparison.Ordinal) &&
                         allowedPatterns.Contains(validationValue)))
                    {
                        continue;
                    }

                    validation["pattern"] = string.Empty;
                    changes.Add(
                        $"Replaced unsupported '{fieldPath}.validations[{validationIndex}].pattern' with an empty pattern.");
                }
            }

            NormalizeValidationPatterns(
                field["fields"] as JsonArray,
                $"{fieldPath}.fields",
                allowedPatterns,
                customMarker,
                changes);
            NormalizeValidationPatterns(
                field["children"] as JsonArray,
                $"{fieldPath}.children",
                allowedPatterns,
                customMarker,
                changes);
        }
    }

    private static void NormalizeFieldPropertyAliases(
        JsonObject field,
        string fieldPath,
        List<string> changes)
    {
        foreach (var property in field.ToArray())
        {
            if (!FieldPropertyAliases.TryGetValue(property.Key, out var canonicalName) ||
                string.Equals(property.Key, canonicalName, StringComparison.Ordinal))
            {
                continue;
            }

            if (field[canonicalName] is null)
                field[canonicalName] = property.Value?.DeepClone();
            field.Remove(property.Key);
            changes.Add($"Normalized '{fieldPath}.{property.Key}' to '{canonicalName}'.");
        }

        NormalizeBooleanProperty(field, "isRequired");
        NormalizeBooleanProperty(field, "isEnable");
        NormalizeBooleanProperty(field, "isVisible");
        NormalizeBooleanProperty(field, "fieldLock");
        NormalizeBooleanProperty(field, "readonly");
        NormalizeBooleanProperty(field, "multiple");

        if (field["validations"] is JsonObject validations)
        {
            foreach (var property in validations.ToArray())
            {
                var canonicalName = property.Key.ToLowerInvariant() switch
                {
                    "min_length" => "minLength",
                    "max_length" => "maxLength",
                    _ => property.Key
                };
                if (!string.Equals(property.Key, canonicalName, StringComparison.Ordinal))
                {
                    if (validations[canonicalName] is null)
                        validations[canonicalName] = property.Value?.DeepClone();
                    validations.Remove(property.Key);
                    changes.Add($"Normalized '{fieldPath}.validations.{property.Key}' to '{canonicalName}'.");
                }
            }
        }

        if (field["optionItems"] is JsonArray options)
        {
            for (var index = 0; index < options.Count; index++)
            {
                if (options[index] is JsonValue optionValue &&
                    optionValue.TryGetValue<string>(out var textValue))
                {
                    options[index] = new JsonObject
                    {
                        ["text"] = textValue,
                        ["value"] = textValue
                    };
                    changes.Add($"Normalized '{fieldPath}.optionItems[{index}]' from a string to a text/value option.");
                    continue;
                }

                if (options[index] is not JsonObject option)
                    continue;
                if (option["text"] is null && option["label"] is JsonNode optionLabel)
                {
                    option["text"] = optionLabel.DeepClone();
                    option.Remove("label");
                    changes.Add($"Normalized '{fieldPath}.optionItems[{index}].label' to 'text'.");
                }

                if (option["value"] is null && option["text"] is JsonNode optionText)
                    option["value"] = optionText.DeepClone();
                if (option["label"] is not null)
                    option.Remove("label");
            }
        }
    }

    private static void NormalizeBooleanProperty(JsonObject field, string propertyName)
    {
        if (field[propertyName] is JsonValue value &&
            value.TryGetValue<string>(out var text) &&
            bool.TryParse(text, out var boolean))
        {
            field[propertyName] = boolean;
        }
    }

    private static void NormalizeFieldDefaults(
        JsonObject field,
        string type,
        string fieldPath,
        List<string> changes,
        HashSet<string> fieldNames)
    {
        var name = GetString(field["name"]);
        if (string.IsNullOrWhiteSpace(name))
        {
            name = GetString(field["id"]) ?? GetString(field["label"]) ?? type;
            name = NormalizeFieldName(name, type);
            field["name"] = name;
            changes.Add($"Added the missing '{fieldPath}.name' from the available field metadata.");
        }

        if (!fieldNames.Add(name))
        {
            var uniqueName = name;
            var suffix = 2;
            while (!fieldNames.Add(uniqueName))
                uniqueName = $"{name}_{suffix++}";
            field["name"] = uniqueName;
            changes.Add($"Renamed duplicate '{fieldPath}.name' to '{uniqueName}'.");
            name = uniqueName;
        }

        var label = GetString(field["label"]);
        if (string.IsNullOrWhiteSpace(label))
        {
            label = GetString(field["title"]) ?? name ?? type;
            field["label"] = HumanizeFieldName(label);
            changes.Add($"Added the missing '{fieldPath}.label' from the available field metadata.");
        }

        SetDefault(field, "isRequired", false, fieldPath, changes);
        SetDefault(field, "isEnable", true, fieldPath, changes);
        SetDefault(field, "isVisible", true, fieldPath, changes);
        if (field["fieldLock"] is null)
            field["fieldLock"] = field["readonly"]?.DeepClone() ?? JsonValue.Create(false);
        SetDefault(field, "regexPattern", string.Empty, fieldPath, changes);
        SetDefault(field, "controlCss", "form-control", fieldPath, changes);
        SetDefault(field, "placeholder", label, fieldPath, changes);
        SetDefault(field, "errorMessage", $"{label} is required", fieldPath, changes);
        SetDefault(field, "dataType", DefaultDataType(type), fieldPath, changes);
        if (string.Equals(type, "range", StringComparison.OrdinalIgnoreCase))
        {
            SetDefault(field, "min", 0, fieldPath, changes);
            SetDefault(field, "max", 100, fieldPath, changes);
        }
        else if (string.Equals(type, "file", StringComparison.OrdinalIgnoreCase))
        {
            SetDefault(field, "multiple", false, fieldPath, changes);
        }
        else if (string.Equals(type, "currency", StringComparison.OrdinalIgnoreCase))
        {
            SetDefault(field, "currencyType", "INR", fieldPath, changes);
            SetDefault(field, "currencySymbol", string.Empty, fieldPath, changes);
        }
        else if (string.Equals(type, "otp", StringComparison.OrdinalIgnoreCase))
        {
            SetDefault(field, "otpLength", 6, fieldPath, changes);
        }
    }

    private static void SetDefault(
        JsonObject field,
        string propertyName,
        JsonNode value,
        string fieldPath,
        List<string> changes)
    {
        if (field[propertyName] is not null)
            return;

        field[propertyName] = value.DeepClone();
        changes.Add($"Added the LiveGen default '{fieldPath}.{propertyName}'.");
    }

    private static string DefaultDataType(string type) =>
        type.ToLowerInvariant() switch
        {
            "text" or "email" or "password" or "url" or "tel" or "select" or "radio" or "file" or "hidden" => "varchar",
            "number" => "integer",
            "date" => "date",
            "time" or "datetime" => "timestamp",
            "textarea" => "text",
            "multiselect" or "photowithcomment" or "documentwithexpiration" or
                "documentwithexpirationandremarknote" or "gps" or "section" or "repeater" or "repeatable-section" => "jsonb",
            "checkbox" or "toggle" => "boolean",
            "range" => "numeric",
            "currency" => "bigint",
            _ => "varchar"
        };

    private static string NormalizeFieldName(string value, string fallbackType)
    {
        var normalized = Regex.Replace(value.Trim(), @"[^a-zA-Z0-9_]+", "_");
        normalized = Regex.Replace(normalized, @"_+", "_").Trim('_').ToLowerInvariant();
        return string.IsNullOrWhiteSpace(normalized)
            ? fallbackType.ToLowerInvariant()
            : normalized;
    }

    private static void NormalizeSignatureFallbacks(
        JsonArray? fields,
        string path,
        List<string> changes)
    {
        if (fields is null)
            return;

        for (var index = 0; index < fields.Count; index++)
        {
            if (fields[index] is not JsonObject field)
                continue;

            var fieldPath = $"{path}[{index}]";
            var type = GetString(field["type"]);
            if (string.Equals(type, "text", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(type, "textarea", StringComparison.OrdinalIgnoreCase))
            {
                var semanticText = string.Join(
                    " ",
                    GetString(field["name"]),
                    GetString(field["label"]),
                    GetString(field["placeholder"]));
                var normalizedText = Regex.Replace(semanticText, "([a-z0-9])([A-Z])", "$1 $2");
                if (Regex.IsMatch(
                    normalizedText,
                    @"\b(signature|signing|sign here|sign below)\b",
                    RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
                {
                    field["type"] = "signature";
                    changes.Add(
                        $"Changed '{fieldPath}.type' from '{type}' to 'signature' because its name or label identifies it as a signature field.");
                    return;
                }
            }

            NormalizeSignatureFallbacks(field["fields"] as JsonArray, $"{fieldPath}.fields", changes);
            NormalizeSignatureFallbacks(field["children"] as JsonArray, $"{fieldPath}.children", changes);
            if (changes.Count > 0)
                return;
        }
    }

    private static bool ContainsFieldType(JsonNode? node, string type)
    {
        if (node is JsonObject field)
        {
            if (string.Equals(GetString(field["type"]), type, StringComparison.OrdinalIgnoreCase))
                return true;

            return field.Any(property => ContainsFieldType(property.Value, type));
        }

        return node is JsonArray array && array.Any(item => ContainsFieldType(item, type));
    }

    private static bool TryFindNestedRootSchema(
        JsonObject root,
        out string? topLevelWrapper,
        out JsonObject? nestedSchema)
    {
        foreach (var property in root.ToArray())
        {
            if (property.Value is not JsonObject child)
                continue;

            if (ContainsRootFieldArray(child))
            {
                topLevelWrapper = property.Key;
                nestedSchema = child;
                return true;
            }

            if (TryFindNestedSchemaRecursive(child, out nestedSchema))
            {
                topLevelWrapper = property.Key;
                return true;
            }
        }

        topLevelWrapper = null;
        nestedSchema = null;
        return false;
    }

    private static bool TryFindNestedSchemaRecursive(
        JsonObject node,
        out JsonObject? nestedSchema)
    {
        if (ContainsRootFieldArray(node))
        {
            nestedSchema = node;
            return true;
        }

        foreach (var property in node.ToArray())
        {
            if (property.Value is JsonObject child &&
                TryFindNestedSchemaRecursive(child, out nestedSchema))
            {
                return true;
            }
        }

        nestedSchema = null;
        return false;
    }

    private static bool ContainsRootFieldArray(JsonObject node) =>
        node["fields"] is JsonArray || node["sections"] is JsonArray;

    private static void NormalizeContainerNames(JsonArray? fields, string path, List<string> changes)
    {
        if (fields is null)
            return;

        for (var index = 0; index < fields.Count; index++)
        {
            if (fields[index] is not JsonObject field)
                continue;

            var fieldPath = $"{path}[{index}]";
            var hasNestedFields = field["fields"] is JsonArray || field["children"] is JsonArray;
            var name = GetString(field["name"]);
            var id = GetString(field["id"]);
            if (hasNestedFields && string.IsNullOrWhiteSpace(name) && !string.IsNullOrWhiteSpace(id))
            {
                field["name"] = id;
                changes.Add($"Set '{fieldPath}.name' from its existing id to match LiveGen's section import behavior.");
            }

            NormalizeContainerNames(field["fields"] as JsonArray, $"{fieldPath}.fields", changes);
            NormalizeContainerNames(field["children"] as JsonArray, $"{fieldPath}.children", changes);
        }
    }

    private static void NormalizeLegacyChildren(JsonArray? fields, string path, List<string> changes)
    {
        if (fields is null)
            return;

        for (var index = 0; index < fields.Count; index++)
        {
            if (fields[index] is not JsonObject field)
                continue;

            var fieldPath = $"{path}[{index}]";
            if (field["fields"] is not JsonArray && field["children"] is JsonArray legacyChildren)
            {
                field["fields"] = legacyChildren.DeepClone();
                field.Remove("children");
                changes.Add($"Moved '{fieldPath}.children' to the renderer's nested fields array.");
            }

            NormalizeLegacyChildren(field["fields"] as JsonArray, $"{fieldPath}.fields", changes);
        }
    }

    private static void EnsureNoDuplicateProperties(JsonElement element, string path)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var property in element.EnumerateObject())
            {
                if (!names.Add(property.Name))
                {
                    throw new JsonException(
                        $"{path}.{property.Name} duplicates a property name (property names are case-insensitive).");
                }

                EnsureNoDuplicateProperties(property.Value, $"{path}.{property.Name}");
            }
        }
        else if (element.ValueKind == JsonValueKind.Array)
        {
            for (var index = 0; index < element.GetArrayLength(); index++)
                EnsureNoDuplicateProperties(element[index], $"{path}[{index}]");
        }
    }

    private static (string Label, string Value)? ResolveType(
        string generatedType,
        (string Label, string Type)[] databaseControls)
    {
        var normalizedType = Normalize(generatedType);
        var typeAliases = normalizedType switch
        {
            "nestedsection" or "sectioncontainer" => new[] { "section" },
            "nestedrepeater" or "repeatersection" => new[] { "repeater", "repeatable-section" },
            "repeatablesection" => new[] { "repeater", "repeatable-section" },
            _ => Array.Empty<string>()
        };
        foreach (var alias in typeAliases)
        {
            var aliasedControl = databaseControls.FirstOrDefault(control =>
                string.Equals(control.Type, alias, StringComparison.OrdinalIgnoreCase));
            if (!string.IsNullOrWhiteSpace(aliasedControl.Type))
                return (aliasedControl.Label, aliasedControl.Type);
        }

        var exactMatch = databaseControls.FirstOrDefault(control =>
            string.Equals(Normalize(control.Type), normalizedType, StringComparison.OrdinalIgnoreCase) ||
            string.Equals(Normalize(control.Label), normalizedType, StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(exactMatch.Type))
            return (exactMatch.Label, exactMatch.Type);

        var labelMatch = databaseControls
            .Where(control =>
                normalizedType.Length >= 4 &&
                Normalize(control.Label).Contains(normalizedType, StringComparison.OrdinalIgnoreCase))
            .ToArray();
        if (labelMatch.Length == 1)
            return (labelMatch[0].Label, labelMatch[0].Type);

        if (ControlLabelAliases.TryGetValue(normalizedType, out var aliases))
        {
            var aliasMatches = databaseControls
                .Where(control => aliases.Any(alias =>
                    Normalize(control.Label).Contains(Normalize(alias), StringComparison.OrdinalIgnoreCase)))
                .ToArray();
            if (aliasMatches.Length == 1)
                return (aliasMatches[0].Label, aliasMatches[0].Type);
        }

        return null;
    }

    private static bool ContainsNestedType(JsonNode? node, string type)
    {
        if (node is JsonObject field)
        {
            if (string.Equals(GetString(field["type"]), type, StringComparison.OrdinalIgnoreCase) &&
                field["fields"] is JsonArray)
            {
                return true;
            }

            return field.Any(property => ContainsNestedType(property.Value, type));
        }

        return node is JsonArray array && array.Any(item => ContainsNestedType(item, type));
    }

    private static JsonObject? FindSampleContainer(IEnumerable<string> sampleSchemas, string type)
    {
        foreach (var schemaJson in sampleSchemas)
        {
            using var document = JsonDocument.Parse(schemaJson);
            var found = FindSampleContainer(document.RootElement, type);
            if (found is not null)
                return ConvertToNode(found.Value) as JsonObject;
        }

        return null;
    }

    private static JsonElement? FindSampleContainer(JsonElement fields, string type)
    {
        if (fields.ValueKind == JsonValueKind.Object)
        {
            var typeValue = TryGetString(fields, "type");
            if (string.Equals(typeValue, type, StringComparison.OrdinalIgnoreCase) &&
                TryGetProperty(fields, "fields", out _))
            {
                return fields;
            }

            foreach (var property in fields.EnumerateObject())
            {
                var nested = FindSampleContainer(property.Value, type);
                if (nested.HasValue)
                    return nested;
            }
        }
        else if (fields.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in fields.EnumerateArray())
            {
                var nested = FindSampleContainer(item, type);
                if (nested.HasValue)
                    return nested;
            }
        }

        return null;
    }

    private static bool TryGetProperty(JsonElement element, string name, out JsonElement value)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (var property in element.EnumerateObject())
            {
                if (string.Equals(property.Name, name, StringComparison.OrdinalIgnoreCase))
                {
                    value = property.Value;
                    return true;
                }
            }
        }

        value = default;
        return false;
    }

    private static string? TryGetString(JsonElement element, string name)
    {
        return TryGetProperty(element, name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }

    private static string? GetString(JsonNode? node)
    {
        return node is JsonValue value && value.TryGetValue<string>(out var text) ? text : null;
    }

    private static JsonNode? ConvertToNode(JsonElement element)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            var result = new JsonObject();
            foreach (var property in element.EnumerateObject())
                result[property.Name] = ConvertToNode(property.Value);
            return result;
        }

        if (element.ValueKind == JsonValueKind.Array)
        {
            var result = new JsonArray();
            foreach (var item in element.EnumerateArray())
                result.Add(ConvertToNode(item));
            return result;
        }

        return JsonNode.Parse(element.GetRawText());
    }

    public static IReadOnlyList<string> EnsureUniqueFieldNames(JsonObject schema)
    {
        var changes = new List<string>();
        var seenNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        EnsureUniqueFieldNamesRecursive(schema["fields"] as JsonArray, "fields", seenNames, changes);
        EnsureUniqueFieldNamesRecursive(schema["sections"] as JsonArray, "sections", seenNames, changes);
        return changes;
    }

    public static IReadOnlyList<string> RemoveDuplicateEmptyContainers(JsonObject schema)
    {
        var changes = new List<string>();
        var nonEmptyContainerLabels = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var nonEmptyContainerTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        CollectNonEmptyContainers(schema["fields"] as JsonArray, nonEmptyContainerLabels, nonEmptyContainerTypes);
        CollectNonEmptyContainers(schema["sections"] as JsonArray, nonEmptyContainerLabels, nonEmptyContainerTypes);

        RemoveDuplicateEmptyContainersRecursive(
            schema["fields"] as JsonArray,
            "fields",
            nonEmptyContainerLabels,
            nonEmptyContainerTypes,
            changes);
        RemoveDuplicateEmptyContainersRecursive(
            schema["sections"] as JsonArray,
            "sections",
            nonEmptyContainerLabels,
            nonEmptyContainerTypes,
            changes);
        return changes;
    }

    private static void EnsureUniqueFieldNamesRecursive(
        JsonArray? fields,
        string path,
        HashSet<string> seenNames,
        List<string> changes)
    {
        if (fields is null)
            return;

        for (var index = 0; index < fields.Count; index++)
        {
            if (fields[index] is not JsonObject field)
                continue;

            var fieldPath = $"{path}[{index}]";
            var type = GetString(field["type"]) ?? "field";
            var rawName = GetString(field["name"]);
            var baseName = string.IsNullOrWhiteSpace(rawName)
                ? NormalizeFieldName(GetString(field["label"]) ?? GetString(field["id"]) ?? type, type)
                : rawName.Trim();

            var uniqueName = MakeUniqueName(seenNames, baseName);
            if (!string.Equals(rawName, uniqueName, StringComparison.Ordinal))
            {
                field["name"] = uniqueName;
                changes.Add($"Normalized duplicate or missing '{fieldPath}.name' to '{uniqueName}'.");
            }

            EnsureUniqueFieldNamesRecursive(field["fields"] as JsonArray, $"{fieldPath}.fields", seenNames, changes);
            EnsureUniqueFieldNamesRecursive(field["children"] as JsonArray, $"{fieldPath}.children", seenNames, changes);
        }
    }

    private static HashSet<string> CollectFieldNames(JsonArray? fields)
    {
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        CollectFieldNamesRecursive(fields, names);
        return names;
    }

    private static void CollectFieldNamesRecursive(JsonArray? fields, HashSet<string> names)
    {
        if (fields is null)
            return;

        foreach (var item in fields)
        {
            if (item is not JsonObject field)
                continue;

            var name = GetString(field["name"]);
            if (!string.IsNullOrWhiteSpace(name))
                names.Add(name.Trim());

            CollectFieldNamesRecursive(field["fields"] as JsonArray, names);
            CollectFieldNamesRecursive(field["children"] as JsonArray, names);
        }
    }

    private static string MakeUniqueName(HashSet<string> seenNames, string baseName)
    {
        var candidate = string.IsNullOrWhiteSpace(baseName) ? "field" : baseName.Trim();
        if (seenNames.Add(candidate))
            return candidate;

        var suffix = 2;
        while (!seenNames.Add($"{candidate}_{suffix}"))
            suffix++;
        return $"{candidate}_{suffix}";
    }

    private static JsonObject? FindFieldRecursive(JsonArray? fields, string label)
    {
        if (fields is null)
            return null;

        foreach (var item in fields)
        {
            if (item is not JsonObject field)
                continue;

            if (MatchesLabel(field, label))
                return field;

            if (FindFieldRecursive(field["fields"] as JsonArray, label) is JsonObject nested)
                return nested;

            if (FindFieldRecursive(field["children"] as JsonArray, label) is JsonObject nestedChild)
                return nestedChild;
        }

        return null;
    }

    private static bool ContainsContainerType(JsonArray? fields, string type)
    {
        if (fields is null)
            return false;

        var isRepeater = type.Equals("repeater", StringComparison.OrdinalIgnoreCase) ||
                         type.Equals("repeatable-section", StringComparison.OrdinalIgnoreCase);

        foreach (var item in fields)
        {
            if (item is not JsonObject field)
                continue;

            var fieldType = GetString(field["type"]) ?? string.Empty;
            var matches = isRepeater
                ? fieldType.Equals("repeater", StringComparison.OrdinalIgnoreCase) ||
                  fieldType.Equals("repeatable-section", StringComparison.OrdinalIgnoreCase)
                : fieldType.Equals(type, StringComparison.OrdinalIgnoreCase);
            if (matches)
                return true;

            if (ContainsContainerType(field["fields"] as JsonArray, type) ||
                ContainsContainerType(field["children"] as JsonArray, type))
            {
                return true;
            }
        }

        return false;
    }

    private static void CollectNonEmptyContainers(
        JsonArray? fields,
        HashSet<string> nonEmptyLabels,
        HashSet<string> nonEmptyTypes)
    {
        if (fields is null)
            return;

        foreach (var item in fields)
        {
            if (item is not JsonObject field)
                continue;

            var nested = field["fields"] as JsonArray;
            var children = field["children"] as JsonArray;
            if (IsContainer(field) && ((nested?.Count ?? 0) > 0 || (children?.Count ?? 0) > 0))
            {
                var type = GetString(field["type"]);
                if (!string.IsNullOrWhiteSpace(type))
                    nonEmptyTypes.Add(type);
                var label = NormalizeFieldLabel(GetString(field["label"]) ?? GetString(field["name"]));
                if (!string.IsNullOrWhiteSpace(label))
                    nonEmptyLabels.Add(label);
            }

            CollectNonEmptyContainers(nested, nonEmptyLabels, nonEmptyTypes);
            CollectNonEmptyContainers(children, nonEmptyLabels, nonEmptyTypes);
        }
    }

    private static void RemoveDuplicateEmptyContainersRecursive(
        JsonArray? fields,
        string path,
        HashSet<string> nonEmptyLabels,
        HashSet<string> nonEmptyTypes,
        List<string> changes)
    {
        if (fields is null)
            return;

        for (var index = fields.Count - 1; index >= 0; index--)
        {
            if (fields[index] is not JsonObject field)
                continue;

            var fieldPath = $"{path}[{index}]";
            var nested = field["fields"] as JsonArray;
            var children = field["children"] as JsonArray;

            RemoveDuplicateEmptyContainersRecursive(nested, $"{fieldPath}.fields", nonEmptyLabels, nonEmptyTypes, changes);
            RemoveDuplicateEmptyContainersRecursive(children, $"{fieldPath}.children", nonEmptyLabels, nonEmptyTypes, changes);

            if (!IsContainer(field))
                continue;

            var count = (nested?.Count ?? 0) + (children?.Count ?? 0);
            if (count > 0)
                continue;

            var type = GetString(field["type"]) ?? string.Empty;
            var normalizedLabel = NormalizeFieldLabel(GetString(field["label"]) ?? GetString(field["name"]));
            var hasNonEmptyCounterpart =
                (!string.IsNullOrWhiteSpace(normalizedLabel) && nonEmptyLabels.Contains(normalizedLabel)) ||
                (!string.IsNullOrWhiteSpace(type) && nonEmptyTypes.Contains(type));

            if (hasNonEmptyCounterpart)
            {
                fields.RemoveAt(index);
                changes.Add($"Removed empty duplicate container '{fieldPath}' ({GetString(field["label"]) ?? type}).");
            }
        }
    }

    private static string Normalize(string value)
    {
        return string.Concat(value.Where(char.IsLetterOrDigit)).ToLowerInvariant();
    }
}
