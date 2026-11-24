using System.Text.Json;
using System.Text.Json.Nodes;

namespace LiveGenFormEngineServer.Services;

public static class AIFormSchemaRepair
{
    private static readonly IReadOnlyDictionary<string, string[]> ControlLabelAliases =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["multiline"] = ["text area", "multi line"]
        };

    public static JsonObject? ParseObject(string json)
    {
        using var document = JsonDocument.Parse(json);
        return ConvertToNode(document.RootElement) as JsonObject;
    }

    public static IReadOnlyList<string> NormalizeControlTypes(
        JsonObject schema,
        IEnumerable<(string Label, string Type)> databaseControls)
    {
        var controls = databaseControls.ToArray();
        var changes = new List<string>();
        NormalizeFields(schema["fields"] as JsonArray, controls, "fields", changes);
        NormalizeFields(schema["sections"] as JsonArray, controls, "sections", changes);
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

        var title = GetString(schema["formTitle"]);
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
        List<string> changes)
    {
        if (fields is null)
            return;

        for (var index = 0; index < fields.Count; index++)
        {
            if (fields[index] is not JsonObject field)
                continue;

            var fieldPath = $"{path}[{index}]";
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

            NormalizeFields(field["fields"] as JsonArray, databaseControls, $"{fieldPath}.fields", changes);
            NormalizeFields(field["children"] as JsonArray, databaseControls, $"{fieldPath}.children", changes);
        }
    }

    private static (string Label, string Value)? ResolveType(
        string generatedType,
        (string Label, string Type)[] databaseControls)
    {
        var normalizedType = Normalize(generatedType);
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

    private static string Normalize(string value)
    {
        return string.Concat(value.Where(char.IsLetterOrDigit)).ToLowerInvariant();
    }
}
