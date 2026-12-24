using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Services;

public sealed record AIFormPromptField(
    string ContainerLabel,
    string Label,
    string Type,
    string RegexPattern,
    IReadOnlyList<string> Options);

public static class AIFormPromptPlanner
{
    public static IReadOnlyList<AIFormPromptField> PlanFields(
        string instruction,
        IEnumerable<(string Label, string Type)> databaseControls,
        IEnumerable<(string Type, string Pattern)> validationPatterns)
    {
        var controls = databaseControls.ToArray();
        var patterns = validationPatterns.ToArray();
        var fields = new List<AIFormPromptField>();

        foreach (var (containerLabel, fieldLabels) in
                 AIFormSchemaValidator.FindRequestedContainerFields(instruction))
        {
            foreach (var fieldLabel in fieldLabels)
            {
                var type = ResolveControlType(fieldLabel, controls);
                var regexPattern = ResolveValidationPattern(fieldLabel, type, patterns);
                var options = type.Equals("select", StringComparison.OrdinalIgnoreCase)
                    ? AIFormSchemaValidator.FindRequestedFieldOptions(instruction, fieldLabel)
                    : Array.Empty<string>();

                fields.Add(new AIFormPromptField(
                    containerLabel,
                    fieldLabel,
                    type,
                    regexPattern,
                    options));
            }
        }

        return fields;
    }

    public static IReadOnlyList<AIFormPromptField> PlanExplicitControls(
        string instruction,
        IEnumerable<(string Label, string Type)> databaseControls,
        IEnumerable<(string Type, string Pattern)> validationPatterns)
    {
        var controls = databaseControls.ToArray();
        var patterns = validationPatterns.ToArray();
        var requestedControls =
            AIFormSchemaValidator.FindExplicitlyRequestedControlTypes(instruction, controls);
        var fields = new List<AIFormPromptField>();

        foreach (var control in requestedControls)
        {
            var label = ResolveRequestedControlLabel(instruction, control);
            var regexPattern = ResolveValidationPattern(label, control.Type, patterns);
            var options = control.Type.Equals("select", StringComparison.OrdinalIgnoreCase)
                ? ResolveOptions(instruction, label)
                : Array.Empty<string>();

            fields.Add(new AIFormPromptField(
                "Form Details",
                label,
                control.Type,
                regexPattern,
                options));
        }

        return fields;
    }

    public static JsonObject CreateField(
        AIFormPromptField plan,
        string? containerLabel = null)
    {
        var field = new JsonObject
        {
            ["type"] = plan.Type,
            ["name"] = CreateFieldName(containerLabel is null
                ? plan.Label
                : $"{containerLabel} {plan.Label}"),
            ["label"] = HumanizeFieldName(plan.Label),
            ["regexPattern"] = plan.RegexPattern
        };

        if (plan.Options.Count > 0)
        {
            field["optionItems"] = new JsonArray(
                plan.Options.Select(option => new JsonObject
                {
                    ["text"] = option,
                    ["value"] = option.ToLowerInvariant()
                }).ToArray());
        }

        return field;
    }

    private static string ResolveControlType(
        string label,
        (string Label, string Type)[] controls)
    {
        var normalized = Normalize(label);
        var availableTypes = controls
            .Select(control => control.Type)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        if (normalized.Contains("gender") && availableTypes.Contains("select"))
            return "select";
        if (normalized.Contains("email") && availableTypes.Contains("email"))
            return "email";
        if ((normalized.Contains("phone") || normalized.Contains("telephone")) &&
            availableTypes.Contains("tel"))
        {
            return "tel";
        }
        if ((normalized.Contains("dateofbirth") || normalized.Contains("birthdate")) &&
            availableTypes.Contains("date"))
        {
            return "date";
        }
        if (normalized.Contains("date") && availableTypes.Contains("date"))
            return "date";
        if (normalized.Contains("time") && availableTypes.Contains("time"))
            return "time";
        if (normalized.Contains("url") && availableTypes.Contains("url"))
            return "url";
        if ((normalized.Contains("number") || normalized.Contains("quantity")) &&
            availableTypes.Contains("number"))
        {
            return "number";
        }
        if (normalized.Contains("password") && availableTypes.Contains("password"))
            return "password";
        if (normalized.Contains("textarea") && availableTypes.Contains("textarea"))
            return "textarea";

        return availableTypes.Contains("text") ? "text" : controls[0].Type;
    }

    private static string ResolveRequestedControlLabel(
        string instruction,
        (string Label, string Type) control)
    {
        var escapedType = Regex.Escape(control.Type);
        // Restrict label captures to short phrases inside a single clause so regexes never
        // swallow preceding sections, repeaters, or connectors like "with"/"and".
        const string word = @"\b(?!with\b|and\b|or\b|for\b|the\b|including\b|repeater\b|section\b)[A-Za-z][A-Za-z0-9]*";
        const string shortPhrase = $@"{word}(?:\s+{word}){{0,2}}";

        var labelPatterns = control.Type.ToLowerInvariant() switch
        {
            "date" => new[]
            {
                $@"(?<label>{word}\s+date\s+and\s+time)\b",
                $@"(?<label>{word}\s+date)\b",
                @"(?<label>\bdate)\b"
            },
            "checkbox" => new[]
            {
                $@"(?<label>{shortPhrase})\s+checkbox\b"
            },
            "select" => new[]
            {
                $@"(?<label>{shortPhrase})\s+(?:dropdown|drop\s+down|select)\b"
            },
            "repeater" => new[]
            {
                $@"(?<label>{shortPhrase})\s+repeater\b"
            },
            "gps" => new[]
            {
                @"(?<label>GPS\s+(?:[A-Za-z]+\s+)?location)\b",
                $@"(?<label>{word}\s+location)\s+GPS\b",
                @"(?<label>GPS\s+location)\b"
            },
            "section" => new[]
            {
                $@"(?<label>{shortPhrase})\s+section\b"
            },
            "hidden" => new[]
            {
                $@"(?<label>{shortPhrase})\s+(?:hidden\s+field|hidden|\(hidden\))",
                $@"(?<label>{shortPhrase})\s*\(\s*hidden\s*\)"
            },
            "signature" => new[]
            {
                $@"(?<label>{word}\s+signature)\b",
                @"(?<label>\bsignature)\b"
            },
            "currency" => new[]
            {
                $@"(?<label>{word}\s+(?:amount|price|cost|total|fee))\b",
                @"(?<label>\bcurrency)\b"
            },
            _ => new[] { $@"(?<label>{escapedType})" }
        };

        foreach (var pattern in labelPatterns)
        {
            var match = Regex.Match(instruction, pattern, RegexOptions.IgnoreCase);
            if (match.Success)
            {
                var rawLabel = Regex.Replace(
                    match.Groups["label"].Value.Trim(),
                    @"^(?:a|an|the|with|and|or|for|in|of|including)\s+",
                    string.Empty,
                    RegexOptions.IgnoreCase);
                if (!string.IsNullOrWhiteSpace(rawLabel))
                    return HumanizeFieldName(rawLabel);
            }
        }

        return control.Label;
    }

    private static IReadOnlyList<string> ResolveOptions(
        string instruction,
        string label)
    {
        var options = AIFormSchemaValidator.FindRequestedFieldOptions(instruction, label);
        if (options.Count > 0)
            return options;

        if (Normalize(label).Contains("priority"))
            return ["Low", "Medium", "High"];

        return ["Option 1", "Option 2"];
    }

    private static string ResolveValidationPattern(
        string label,
        string type,
        (string Type, string Pattern)[] patterns)
    {
        var normalized = Normalize(label);
        var patternType = type.ToLowerInvariant() switch
        {
            "email" => "Email",
            "tel" => "Phone (intl)",
            "url" => "URL",
            "date" => "Date (YYYY-MM-DD)",
            "time" => "Time (HH:MM)",
            "password" => "Password (min 8, upper, number)",
            "number" when normalized.Contains("number") => "Numbers only",
            _ => string.Empty
        };

        return patterns.FirstOrDefault(pattern =>
                string.Equals(pattern.Type, patternType, StringComparison.OrdinalIgnoreCase))
            .Pattern ?? string.Empty;
    }

    private static string Normalize(string value) =>
        new(value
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

    private static string HumanizeFieldName(string label)
    {
        var words = Regex.Split(label, @"[^A-Za-z0-9]+")
            .Where(word => !string.IsNullOrWhiteSpace(word))
            .ToArray();
        if (words.Length == 0)
            return label;
        return string.Join(" ", words.Select(word =>
            char.ToUpperInvariant(word[0]) + word[1..].ToLowerInvariant()));
    }
}
