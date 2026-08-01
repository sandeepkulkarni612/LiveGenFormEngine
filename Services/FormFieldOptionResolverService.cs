using LiveGenFormEngineServer.Connections;
using Npgsql;
using NpgsqlTypes;
using System.Diagnostics;
using System.Text.Json;

namespace LiveGenFormEngineServer.Services
{
    /// <summary>
    /// Resolves display text for 'select' and 'multiselect' fields by reading
    /// field option definitions from livegen.form_css.form_json.
    /// Supports both JSON-embedded options (optionItems) and API-loaded options.
    /// Reusable by PdfGenerationService and FormOperationsRepository.
    /// </summary>
    public class FormFieldOptionResolverService
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHttpClientFactory _httpClientFactory;

        // Per-request in-memory cache: formCode → parsed form_json root element
        private readonly Dictionary<string, JsonElement?> _formJsonCache =
            new(StringComparer.OrdinalIgnoreCase);

        public FormFieldOptionResolverService(
            PgSqlQueryExecutor pgSqlQueryExecutor,
            IHttpClientFactory httpClientFactory)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _httpClientFactory  = httpClientFactory;
        }

        // ─────────────────────────────────────────────────────────────────────
        // PUBLIC: Resolve single-select display text
        //   selectedValue  — the raw value stored in the form data column
        //   returns        — matching option text, or selectedValue if not found
        // ─────────────────────────────────────────────────────────────────────
        public async Task<string> ResolveSelectDisplayTextAsync(
            string formCode, string fieldName, string selectedValue)
        {
            if (string.IsNullOrWhiteSpace(selectedValue))
                return selectedValue ?? string.Empty;

            var options = await GetFieldOptionsAsync(formCode, fieldName);
            if (options == null || options.Count == 0)
                return selectedValue;

            var match = options.FirstOrDefault(o =>
                string.Equals(o.Value, selectedValue, StringComparison.OrdinalIgnoreCase));

            return !string.IsNullOrEmpty(match?.Text) ? match!.Text : selectedValue;
        }

        // ─────────────────────────────────────────────────────────────────────
        // PUBLIC: Resolve multiselect display text (single record)
        //   recordId — UUID stored in the form data column
        //   returns  — comma-separated display texts of selected options
        // ─────────────────────────────────────────────────────────────────────
        public async Task<string> ResolveMultiSelectDisplayTextAsync(
            string formCode, string fieldName, string recordId)
        {
            if (string.IsNullOrWhiteSpace(recordId) || !Guid.TryParse(recordId, out var guid))
                return recordId ?? string.Empty;

            const string sql = @"
                SELECT selected_item_id AS ""SelectedItemId""
                FROM   livegen.check_box_list_data
                WHERE  form_code                  = @formCode
                  AND  record_id_for_table_join::uuid = @recordId::uuid
                  AND  checkbox_list_column_name  = @fieldName
                  AND  is_delete = false;";

            var rows = await _pgSqlQueryExecutor.QueryListAsync(
                sql,
                new NpgsqlParameter("@formCode",  formCode),
                new NpgsqlParameter("@recordId",  guid),
                new NpgsqlParameter("@fieldName", fieldName));

            if (rows == null || rows.Count == 0)
                return string.Empty;

            var selectedIds = rows
                .Select(r => r.TryGetValue("SelectedItemId", out var v) ? v?.ToString() : null)
                .Where(v => !string.IsNullOrWhiteSpace(v))
                .ToList();

            if (selectedIds.Count == 0)
                return string.Empty;

            var options = await GetFieldOptionsAsync(formCode, fieldName);

            var displayTexts = selectedIds.Select(id =>
            {
                if (options != null)
                {
                    var match = options.FirstOrDefault(o =>
                        string.Equals(o.Value, id, StringComparison.OrdinalIgnoreCase));
                    return !string.IsNullOrEmpty(match?.Text) ? match!.Text : id;
                }
                return id;
            }).ToList();

            return string.Join(", ", displayTexts);
        }

        // ─────────────────────────────────────────────────────────────────────
        // PUBLIC: Resolve multiselect for a batch of record IDs at once
        //   Avoids N+1 queries when resolving an entire grid result set.
        //   Returns: recordId (string) → comma-separated display text
        // ─────────────────────────────────────────────────────────────────────
        public async Task<Dictionary<string, string>> ResolveMultiSelectBatchAsync(
            string formCode, string fieldName, Guid[] recordIds)
        {
            var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

            if (recordIds == null || recordIds.Length == 0)
                return result;

            const string sql = @"
                SELECT record_id_for_table_join::text AS ""RecordId"",
                       selected_item_id               AS ""SelectedItemId""
                FROM   livegen.check_box_list_data
                WHERE  form_code                 = @formCode
                  AND  record_id_for_table_join  = ANY(@recordIds)
                  AND  checkbox_list_column_name = @fieldName
                  AND  is_delete = false;";

            var rows = await _pgSqlQueryExecutor.QueryListAsync(
                sql,
                new NpgsqlParameter("@formCode",  formCode),
                new NpgsqlParameter("@recordIds",  NpgsqlDbType.Array | NpgsqlDbType.Uuid) { Value = recordIds },
                new NpgsqlParameter("@fieldName", fieldName));

            if (rows == null || rows.Count == 0)
                return result;

            var options = await GetFieldOptionsAsync(formCode, fieldName);

            var grouped = rows
                .GroupBy(r => r.TryGetValue("RecordId", out var k) ? k?.ToString() ?? string.Empty : string.Empty)
                .Where(g => !string.IsNullOrEmpty(g.Key));

            foreach (var group in grouped)
            {
                var texts = group
                    .Select(r => r.TryGetValue("SelectedItemId", out var v) ? v?.ToString() : null)
                    .Where(v => !string.IsNullOrWhiteSpace(v))
                    .Select(id =>
                    {
                        if (options != null)
                        {
                            var match = options.FirstOrDefault(o =>
                                string.Equals(o.Value, id, StringComparison.OrdinalIgnoreCase));
                            return !string.IsNullOrEmpty(match?.Text) ? match!.Text : id;
                        }
                        return id;
                    })
                    .ToList();

                result[group.Key] = string.Join(", ", texts);
            }

            return result;
        }

        // ─────────────────────────────────────────────────────────────────────
        // PUBLIC: Get all options for a field
        //   Reads form_css.form_json, locates the field, returns its options.
        //   Choice 1 – API  : optionSource == "api" → calls optionApiUrl
        //   Choice 2 – JSON : uses optionItems array embedded in form_json
        // ─────────────────────────────────────────────────────────────────────
        public async Task<List<FieldOption>?> GetFieldOptionsAsync(string formCode, string fieldName)
        {
            try
            {
                var fieldDef = await GetFieldDefinitionFromFormJsonAsync(formCode, fieldName);
                if (fieldDef == null)
                    return null;

                var field = fieldDef.Value;

                // ── Choice 1: API source ──────────────────────────────────
                if (field.TryGetProperty("optionSource", out var srcProp) &&
                    string.Equals(srcProp.GetString(), "api", StringComparison.OrdinalIgnoreCase))
                {
                    if (!field.TryGetProperty("optionApiUrl",   out var urlProp))      return null;
                    if (!field.TryGetProperty("optionTextKey",  out var textKeyProp))  return null;
                    if (!field.TryGetProperty("optionValueKey", out var valueKeyProp)) return null;

                    string apiUrl   = urlProp.GetString()   ?? string.Empty;
                    string textKey  = textKeyProp.GetString()  ?? string.Empty;
                    string valueKey = valueKeyProp.GetString() ?? string.Empty;

                    if (string.IsNullOrWhiteSpace(apiUrl))
                        return null;

                    var client   = _httpClientFactory.CreateClient();
                    var response = await client.GetStringAsync(apiUrl);

                    using var doc  = JsonDocument.Parse(response);
                    var root       = doc.RootElement;

                    // API may return either an array directly or { data: [...] }
                    var itemsEl = root.ValueKind == JsonValueKind.Array
                        ? root
                        : (root.TryGetProperty("data", out var dataProp) ? dataProp : root);

                    if (itemsEl.ValueKind != JsonValueKind.Array)
                        return null;

                    var apiOptions = new List<FieldOption>();
                    foreach (var item in itemsEl.EnumerateArray())
                    {
                        string text  = item.TryGetProperty(textKey,  out var t) ? t.ToString() : string.Empty;
                        string value = item.TryGetProperty(valueKey, out var v) ? v.ToString() : string.Empty;
                        apiOptions.Add(new FieldOption(text, value));
                    }
                    return apiOptions;
                }

                // ── Choice 2: JSON / manual optionItems ───────────────────
                if (!field.TryGetProperty("optionItems", out var optionItemsProp) ||
                    optionItemsProp.ValueKind != JsonValueKind.Array)
                    return null;

                var list = new List<FieldOption>();
                foreach (var item in optionItemsProp.EnumerateArray())
                {
                    string text  = item.TryGetProperty("text",  out var t) ? t.GetString() ?? string.Empty : string.Empty;
                    string value = item.TryGetProperty("value", out var v) ? v.ToString()  ?? string.Empty : string.Empty;
                    list.Add(new FieldOption(text, value));
                }
                return list;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"[FormFieldOptionResolverService.GetFieldOptionsAsync] {ex.Message}");
                return null;
            }
        }

        // ─────────────────────────────────────────────────────────────────────
        // PRIVATE: Load and cache form_css.form_json, then find the field by name
        // Searches recursively through 'fields' and 'children' arrays
        // ─────────────────────────────────────────────────────────────────────
        private async Task<JsonElement?> GetFieldDefinitionFromFormJsonAsync(string formCode, string fieldName)
        {
            try
            {
                if (!_formJsonCache.TryGetValue(formCode, out var cachedJson))
                {
                    const string sql = @"
                        SELECT form_json AS ""FormJson""
                        FROM   livegen.form_css
                        WHERE  form_code  = @formCode
                          AND  is_delete  = false
                        LIMIT  1;";

                    var rows = await _pgSqlQueryExecutor.QueryListAsync(
                        sql, new NpgsqlParameter("@formCode", formCode));

                    if (rows == null || rows.Count == 0 || rows[0]["FormJson"] == null)
                    {
                        _formJsonCache[formCode] = null;
                        return null;
                    }

                    string jsonStr = rows[0]["FormJson"]!.ToString()!;
                    var parsed     = JsonSerializer.Deserialize<JsonElement>(jsonStr);
                    _formJsonCache[formCode] = cachedJson = parsed;
                }

                if (cachedJson == null)
                    return null;

                return FindFieldByName(cachedJson.Value, fieldName);
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"[FormFieldOptionResolverService.GetFieldDefinitionFromFormJsonAsync] {ex.Message}");
                return null;
            }
        }

        private static JsonElement? FindFieldByName(JsonElement node, string fieldName)
        {
            // Search 'fields' array at this level
            if (node.TryGetProperty("fields", out var fieldsArr) &&
                fieldsArr.ValueKind == JsonValueKind.Array)
            {
                foreach (var field in fieldsArr.EnumerateArray())
                {
                    if (field.TryGetProperty("name", out var nameProp) &&
                        string.Equals(nameProp.GetString(), fieldName, StringComparison.OrdinalIgnoreCase))
                        return field;

                    // Recurse into nested sections / repeaters
                    var nested = FindFieldByName(field, fieldName);
                    if (nested != null)
                        return nested;
                }
            }

            // Search 'children' array
            if (node.TryGetProperty("children", out var childrenArr) &&
                childrenArr.ValueKind == JsonValueKind.Array)
            {
                foreach (var child in childrenArr.EnumerateArray())
                {
                    var found = FindFieldByName(child, fieldName);
                    if (found != null)
                        return found;
                }
            }

            return null;
        }
    }

    /// <summary>Simple value object for a single field option (text/value pair).</summary>
    public sealed record FieldOption(string Text, string Value);
}
