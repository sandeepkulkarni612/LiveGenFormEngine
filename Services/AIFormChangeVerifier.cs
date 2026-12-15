using System.Text.Json;

namespace LiveGenFormEngineServer.Services;

public sealed record AIFormChangeVerification(
    bool IsSatisfied,
    IReadOnlyList<string> MissingChanges);

public static class AIFormChangeVerifier
{
    public static AIFormChangeVerification Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        if (root.ValueKind != JsonValueKind.Object)
            throw new JsonException("The change verification result must be a JSON object.");

        var properties = new Dictionary<string, JsonElement>(StringComparer.OrdinalIgnoreCase);
        foreach (var property in root.EnumerateObject())
        {
            if (!properties.TryAdd(property.Name, property.Value))
                throw new JsonException($"The change verification result repeats '{property.Name}'.");
        }

        if ((!properties.TryGetValue("isSatisfied", out var satisfied) &&
             !properties.TryGetValue("satisfied", out satisfied)) ||
            satisfied.ValueKind is not JsonValueKind.True and not JsonValueKind.False)
        {
            throw new JsonException("The change verification result must contain a boolean isSatisfied property.");
        }

        var missing = new List<string>();
        if (properties.TryGetValue("missingChanges", out var missingChanges) ||
            properties.TryGetValue("missingRequirements", out missingChanges) ||
            properties.TryGetValue("unmetRequirements", out missingChanges))
        {
            if (missingChanges.ValueKind != JsonValueKind.Array)
                throw new JsonException("The change verification result's missing changes must be an array.");

            foreach (var change in missingChanges.EnumerateArray())
            {
                if (change.ValueKind != JsonValueKind.String ||
                    string.IsNullOrWhiteSpace(change.GetString()))
                {
                    throw new JsonException("Every missing change entry must be a non-empty string.");
                }

                missing.Add(change.GetString()!);
            }
        }

        var isSatisfied = satisfied.GetBoolean();
        if (isSatisfied && missing.Count > 0)
            isSatisfied = false;
        if (!isSatisfied && missing.Count == 0)
        {
            var explanation = GetStringProperty(properties, "reason") ??
                              GetStringProperty(properties, "message");
            missing.Add(string.IsNullOrWhiteSpace(explanation)
                ? "The change verifier reported that the requested changes are incomplete."
                : explanation);
        }

        return new AIFormChangeVerification(isSatisfied, missing);
    }

    private static string? GetStringProperty(
        IReadOnlyDictionary<string, JsonElement> properties,
        string propertyName)
    {
        return properties.TryGetValue(propertyName, out var value) &&
               value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }
}
