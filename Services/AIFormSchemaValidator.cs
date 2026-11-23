using System.Text.Json;
using System.Text.Json.Nodes;

namespace LiveGenFormEngineServer.Services;

public static class AIFormSchemaValidator
{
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

    public static IReadOnlyList<string> Validate(
        JsonElement schema,
        IEnumerable<string> supportedControlTypes,
        IEnumerable<(string Type, string Pattern)> validationPatterns,
        IEnumerable<string> sampleSchemas,
        IEnumerable<string>? requiredContainerTypes = null)
    {
        var errors = new List<string>();
        if (schema.ValueKind != JsonValueKind.Object)
            return ["The generated schema must be a JSON object."];

        var controlTypes = new HashSet<string>(supportedControlTypes, StringComparer.OrdinalIgnoreCase);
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
        var containerTypes = new HashSet<string>(
            GetSampleContainerTypes(sampleSchemas),
            StringComparer.OrdinalIgnoreCase);
        var foundContainerTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var hasFields = TryGetProperty(schema, "fields", out var fields);
        var hasSections = TryGetProperty(schema, "sections", out var sections);

        if (hasFields && hasSections)
            AddError(errors, "The schema must use either a top-level fields array or a sections array, not both.");

        if (!hasFields && !hasSections)
        {
            errors.Add("The schema must contain a fields or sections array.");
            return errors;
        }

        if (hasFields)
        {
            ValidateFieldArray(
                fields,
                "fields",
                controlTypes,
                allowedPatterns,
                customMarker,
                containerTypes,
                foundContainerTypes,
                errors);
        }
        if (hasSections)
        {
            ValidateFieldArray(
                sections,
                "sections",
                controlTypes,
                allowedPatterns,
                customMarker,
                containerTypes,
                foundContainerTypes,
                errors);
        }

        foreach (var requiredType in requiredContainerTypes ?? Array.Empty<string>())
        {
            if (!foundContainerTypes.Contains(requiredType))
            {
                AddError(
                    errors,
                    $"The prompt requests a '{requiredType}' container, but it was not generated. Describe the fields that belong inside it.");
            }
        }

        return errors;
    }

    private static void ValidateFieldArray(
        JsonElement fields,
        string path,
        HashSet<string> controlTypes,
        HashSet<string> allowedPatterns,
        string? customMarker,
        HashSet<string> containerTypes,
        HashSet<string> foundContainerTypes,
        List<string> errors)
    {
        if (fields.ValueKind != JsonValueKind.Array)
        {
            AddError(errors, $"'{path}' must be an array.");
            return;
        }

        var fieldNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var index = 0; index < fields.GetArrayLength(); index++)
        {
            var field = fields[index];
            if (field.ValueKind == JsonValueKind.Object)
            {
                var name = GetStringProperty(field, "name");
                if (!string.IsNullOrWhiteSpace(name) && !fieldNames.Add(name))
                    AddError(errors, $"'{path}[{index}].name' duplicates another field name in the same group.");
            }

            ValidateField(
                field,
                $"{path}[{index}]",
                controlTypes,
                allowedPatterns,
                customMarker,
                containerTypes,
                foundContainerTypes,
                errors);
        }

        if (fields.GetArrayLength() == 0)
            AddError(errors, $"'{path}' must contain at least one field.");
    }

    private static void ValidateField(
        JsonElement field,
        string path,
        HashSet<string> controlTypes,
        HashSet<string> allowedPatterns,
        string? customMarker,
        HashSet<string> containerTypes,
        HashSet<string> foundContainerTypes,
        List<string> errors)
    {
        if (errors.Count >= 25)
            return;

        if (field.ValueKind != JsonValueKind.Object)
        {
            AddError(errors, $"'{path}' must be an object.");
            return;
        }

        var type = GetStringProperty(field, "type");
        if (string.IsNullOrWhiteSpace(type))
        {
            AddError(errors, $"'{path}.type' is required.");
        }
        else if (!controlTypes.Contains(type))
        {
            AddError(
                errors,
                $"'{path}.type' uses unsupported value '{type}'. Use an exact control type listed in livegen.form_controls.");
        }

        RequireString(field, "name", path, errors);
        RequireString(field, "label", path, errors);

        if (TryGetProperty(field, "regexPattern", out var regexPattern))
        {
            if (regexPattern.ValueKind != JsonValueKind.String)
            {
                AddError(errors, $"'{path}.regexPattern' must be a string.");
            }
            else
            {
                var pattern = regexPattern.GetString() ?? string.Empty;
                if (!string.IsNullOrWhiteSpace(pattern) &&
                    (string.Equals(pattern, customMarker, StringComparison.Ordinal) ||
                     !allowedPatterns.Contains(pattern)))
                {
                    AddError(errors, $"'{path}.regexPattern' is not a supported livegen.validation_patterns value.");
                }
            }
        }

        var hasNestedFields = TryGetProperty(field, "fields", out var nestedFields);
        var hasChildren = TryGetProperty(field, "children", out var children);
        if (hasNestedFields || hasChildren)
        {
            if (type is null || !containerTypes.Contains(type))
                AddError(errors, $"'{path}' has nested fields but its type was not observed with nested fields in sample_forms.");
            else
                foundContainerTypes.Add(type);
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
                errors);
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
            AddError(errors, $"'{path}.{propertyName}' must be a non-empty string.");
        }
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

    private static void CollectContainerTypes(JsonElement fields, HashSet<string> containerTypes)
    {
        if (fields.ValueKind != JsonValueKind.Array)
            return;

        foreach (var field in fields.EnumerateArray())
        {
            if (field.ValueKind != JsonValueKind.Object)
            {
                continue;
            }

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
                    {
                        containerExamples[type] = CreateStructureExample(field)!;
                    }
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
            else if (property.Value.ValueKind == JsonValueKind.Object)
            {
                example[property.Name] = JsonNode.Parse(property.Value.GetRawText());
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
