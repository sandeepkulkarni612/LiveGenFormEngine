using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using LiveGenFormEngineServer.Repository;
using LiveGenFormEngineServer.Repositories;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using System.Net.Http.Headers;
using System.Text.RegularExpressions;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace LiveGenFormEngineServer.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class AIController : ControllerBase
    {
        private readonly AppSettingUtilityService _appSettings;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<AIController> _logger;
        private readonly IDatabaseRepository _databaseRepository;
        private readonly ISampleFormsRepository _sampleFormsRepository;

        public AIController(AppSettingUtilityService appSettings, IHttpClientFactory httpClientFactory,
            ILogger<AIController> logger,
            IDatabaseRepository databaseRepository,
            ISampleFormsRepository sampleFormsRepository)
        {
            _appSettings = appSettings;
            _httpClientFactory = httpClientFactory;
            _logger       = logger;
            _databaseRepository = databaseRepository;
            _sampleFormsRepository = sampleFormsRepository;
        }

        // GET /api/AI/ping - reports local model configuration without contacting the model.
        [HttpGet("ping")]
        [AllowAnonymous]
        public IActionResult Ping()
        {
            var settings = _appSettings.GetLiveGenAISettings();
            if (settings is null)
            {
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new
                {
                    status = "not_configured",
                    error = "LiveGenAI settings are missing from the database."
                });
            }

            return Ok(new
            {
                status = "configured",
                model = settings.Model,
                provider = "LiveGenAI"
            });
        }

        //    POST /api/AI/generate-form                                             
        [HttpPost("generate-form")]
        public async Task<IActionResult> GenerateForm(
            [FromBody] GenerateFormRequest request,
            CancellationToken cancellationToken)
        {
            if (string.IsNullOrWhiteSpace(request.Description))
                return BadRequest(new { error = "Description is required." });

            var controlRows = await _databaseRepository.GetAllFormControlsForValidationAsync();
            var validationRows = await _databaseRepository.GetAllValidationPatternsAsync();
            var sampleForms = await _sampleFormsRepository.GetAllAsync(cancellationToken);

            var databaseControlReferences = controlRows
                .Select(row => (
                    Label: ReadDatabaseValue(row, "control_type"),
                    Type: ReadDatabaseValue(row, "control_value")))
                .Where(control =>
                    !string.IsNullOrWhiteSpace(control.Label) &&
                    !string.IsNullOrWhiteSpace(control.Type))
                .Select(control => (Label: control.Label!, Type: control.Type!))
                .DistinctBy(control => control.Type, StringComparer.OrdinalIgnoreCase)
                .ToArray();
            var supportedControlTypes = databaseControlReferences
                .Select(control => control.Type)
                .ToArray();
            var validationPatterns = validationRows
                .Select(row => (
                    Type: ReadDatabaseValue(row, "pattern_type"),
                    Pattern: ReadDatabaseValue(row, "pattern")))
                .Where(item => !string.IsNullOrWhiteSpace(item.Pattern))
                .Select(item => (Type: item.Type ?? string.Empty, Pattern: item.Pattern!))
                .ToArray();
            var sampleSchemas = sampleForms.Select(form => form.SchemaJson).ToArray();
            var sampleContainerTypes = AIFormSchemaValidator.GetSampleContainerTypes(sampleSchemas);
            var containerControls = databaseControlReferences
                .Where(control =>
                    IsDatabaseContainerControl(control.Label) &&
                    sampleContainerTypes.Contains(control.Type))
                .ToArray();
            var requiredContainerTypes = containerControls
                .Where(control => IsRequestedContainer(control.Label, request.Description))
                .Select(control => control.Type)
                .ToArray();
            var sectionContainerType = containerControls
                .FirstOrDefault(control =>
                    Regex.Matches(control.Label, "[A-Za-z]+")
                        .Any(term => string.Equals(term.Value, "section", StringComparison.OrdinalIgnoreCase)))
                .Type;

            var missingReferenceData = new List<string>();
            if (supportedControlTypes.Length == 0)
                missingReferenceData.Add("livegen.form_controls");
            if (validationPatterns.Length == 0)
                missingReferenceData.Add("livegen.validation_patterns");
            if (sampleSchemas.Length == 0)
                missingReferenceData.Add("active livegen.sample_forms");

            if (missingReferenceData.Count > 0)
            {
                _logger.LogError(
                    "AI form generation reference data is missing from {MissingReferences}. Loaded {ControlTypeCount} control types, {ValidationPatternCount} validation patterns, and {SampleFormCount} active sample forms.",
                    missingReferenceData,
                    supportedControlTypes.Length,
                    validationPatterns.Length,
                    sampleSchemas.Length);
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new
                {
                    error = "Form generation reference data is unavailable.",
                    details = missingReferenceData
                });
            }

            var controlTypeRef =
                "Supported control labels and exact type values from livegen.form_controls: " +
                JsonSerializer.Serialize(databaseControlReferences.Select(control => new
                {
                    control.Label,
                    type = control.Type
                }));
            var validationPatternRef =
                "Available validation patterns from livegen.validation_patterns (use exact pattern values; " +
                "leave regexPattern empty when no pattern applies; do not use the Custom selector placeholder): " +
                JsonSerializer.Serialize(validationPatterns.Select(item => new
                {
                    patternType = item.Type,
                    pattern = item.Pattern
                }));
            var sampleStructureRef = AIFormSchemaValidator.DescribeSampleStructure(
                sampleSchemas,
                containerControls.Select(control => control.Type));
            var containerControlRef = string.Join(
                Environment.NewLine,
                new[]
                {
                    "Nested controls available from the database:",
                    string.Join(
                        Environment.NewLine,
                        containerControls.Select(control =>
                            $"- Use type \"{control.Type}\" ({control.Label}) with a nested \"fields\" array when that group/list is requested.")),
                    "- Do not flatten a requested group or repeated list into ordinary fields."
                });

            string systemPrompt;
            string userMessage;

            if (request.ExistingSchema.HasValue)
            {
                //    MODIFY MODE: apply incremental changes to an existing schema  
                systemPrompt = $@"
You are an expert form designer AI for the LiveGen Form Engine.
You will receive an EXISTING form schema (JSON) and a user instruction describing CHANGES to make.

Your task: Apply ONLY the requested changes. Follow these rules strictly:
1. KEEP every field and section that is not mentioned in the instruction.
2. ADD new fields to the most relevant existing section. If none fits, append a new section.
3. REMOVE only explicitly named fields.
4. RENAME or EDIT only the targeted field properties.
5. Give every new field a unique name and include properties observed in the sample form structures.
6. Match optionItems object properties to those in the database sample forms.

{controlTypeRef}
{validationPatternRef}
{sampleStructureRef}
{containerControlRef}

Return ONLY the complete modified schema as valid JSON - no markdown, no explanation.
The output must contain ALL sections and ALL fields (preserved + modified + new).
";
                userMessage = $"Existing schema:\n{request.ExistingSchema.Value}\n\nInstruction: {request.Description}";
            }
            else
            {
                //    CREATE MODE: build a new form from a plain-English description  
                systemPrompt = $@"
You are an expert form designer AI for the LiveGen Form Engine.
Given a plain-English description, generate a JSON form schema.

Return ONLY valid JSON - no markdown fences, no explanation.

Use this top-level schema shape, matching the database sample forms:
{{
  ""formTitle"": ""<string>"",
  ""fields"": [
    {{
      ""type"": ""<database control value>"",
      ""name"": ""<camelCase field name>"",
      ""label"": ""<human-readable label>"",
      ""regexPattern"": """"
    }}
  ]
}}

{controlTypeRef}
{validationPatternRef}
{sampleStructureRef}
{containerControlRef}

CRITICAL RULES:
- Use only control type and validation pattern values supplied from the database.
- Match optionItems object properties to those in the database sample forms.
- Use meaningful camelCase field names (e.g. customerName, invoiceDate).
- Follow the nested fields structure shown by the database sample forms.
- Include regexPattern as an empty string when no database pattern applies.
- Return ONLY the JSON object, nothing else.
";
                userMessage = $"Create a form for: {request.Description}";
            }

            for (var attempt = 0; attempt < 2; attempt++)
            {
                var (content, error) = await CallLiveGenAI(systemPrompt, userMessage);
                if (error != null)
                    return StatusCode(502, new { error });

                var json = StripJsonCodeFence(content!);
                JsonObject? generatedSchema;
                try
                {
                    generatedSchema = AIFormSchemaRepair.ParseObject(json);
                }
                catch (JsonException exception)
                {
                    _logger.LogWarning(exception, "LiveGenAI returned invalid JSON for generate-form.");
                    if (attempt == 0)
                    {
                        systemPrompt += "\nThe previous attempt was not valid JSON. Regenerate the complete schema as one valid JSON object, with no markdown or explanation.";
                        continue;
                    }

                    return StatusCode(502, new
                    {
                        error = "AI returned invalid JSON after retrying. Please try again."
                    });
                }

                if (generatedSchema is null)
                {
                    const string rootError = "The generated JSON must be a form schema object.";
                    if (attempt == 0)
                    {
                        systemPrompt += $"\nThe previous response failed: {rootError} Regenerate a complete JSON object.";
                        continue;
                    }

                    return StatusCode(502, new { error = rootError });
                }

                var repairs = AIFormSchemaRepair.NormalizeControlTypes(
                    generatedSchema,
                    databaseControlReferences);
                if (!string.IsNullOrWhiteSpace(sectionContainerType) &&
                    requiredContainerTypes.Contains(sectionContainerType, StringComparer.OrdinalIgnoreCase) &&
                    AIFormSchemaRepair.AddRequestedSection(
                        generatedSchema,
                        sectionContainerType,
                        sampleSchemas))
                {
                    repairs = repairs.Append(
                        $"Added a requested '{sectionContainerType}' section using the database sample structure.").ToArray();
                }

                if (repairs.Count > 0)
                    _logger.LogInformation("AI form schema helper applied repairs: {Repairs}", repairs);

                using (var document = JsonDocument.Parse(generatedSchema.ToJsonString()))
                {
                    var validationErrors = AIFormSchemaValidator.Validate(
                        document.RootElement,
                        supportedControlTypes,
                        validationPatterns,
                        sampleSchemas,
                        requiredContainerTypes);
                    if (validationErrors.Count == 0)
                        return Ok(document.RootElement.Clone());

                    _logger.LogWarning(
                        "AI generated a form schema that failed database reference validation: {Errors}",
                        validationErrors);
                    if (attempt == 0)
                    {
                        systemPrompt +=
                            "\nThe previous attempt failed these schema checks: " +
                            string.Join("; ", validationErrors) +
                            ". Regenerate the complete schema, correct every listed issue, and preserve the requested groups and repeated lists.";
                        continue;
                    }

                    return StatusCode(502, new
                    {
                        error = "AI could not create a compatible form schema. See details and update the prompt.",
                        details = validationErrors
                    });
                }
            }

            return StatusCode(502, new { error = "AI could not generate a compatible form schema." });
        }

        private static string StripJsonCodeFence(string content)
        {
            var json = content.Trim();
            if (!json.StartsWith("```", StringComparison.Ordinal))
                return json;

            var start = json.IndexOf('\n') + 1;
            var end = json.LastIndexOf("```", StringComparison.Ordinal);
            return end > start ? json[start..end].Trim() : json;
        }

        private static bool IsRequestedContainer(string controlLabel, string description)
        {
            return Regex.Matches(controlLabel, "[A-Za-z]{4,}")
                .Select(match => match.Value)
                .Any(term => description.Contains(term, StringComparison.OrdinalIgnoreCase));
        }

        private static bool IsDatabaseContainerControl(string controlLabel)
        {
            return Regex.Matches(controlLabel, "[A-Za-z]+")
                .Select(match => match.Value)
                .Any(term =>
                    string.Equals(term, "section", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(term, "repeater", StringComparison.OrdinalIgnoreCase));
        }

        private static string? ReadDatabaseValue(Dictionary<string, object> row, string key)
        {
            var normalizedKey = NormalizeDatabaseColumnName(key);
            foreach (var entry in row)
            {
                if (string.Equals(
                    NormalizeDatabaseColumnName(entry.Key),
                    normalizedKey,
                    StringComparison.OrdinalIgnoreCase))
                {
                    return entry.Value?.ToString();
                }
            }

            return null;
        }

        private static string NormalizeDatabaseColumnName(string name)
        {
            return string.Concat(name.Where(char.IsLetterOrDigit));
        }

        //    POST /api/AI/suggest-values                                            
        [HttpPost("suggest-values")]
        public async Task<IActionResult> SuggestValues([FromBody] SuggestValuesRequest request)
        {
            if (request.Fields == null || request.Fields.Count == 0)
                return BadRequest(new { error = "Fields list is required." });

            var systemPrompt = @"
You are a smart form-filling assistant.
Given partial form data (already filled fields) and a list of remaining empty fields,
suggest the most likely values for each empty field based on context.
Return ONLY valid JSON - an object where keys are field names and values are the suggested values.
Example: { ""city"": ""Mumbai"", ""country"": ""India"" }
Use null for fields you cannot reasonably suggest.
Return ONLY the JSON object, no explanation.
";
            var contextJson = JsonSerializer.Serialize(new
            {
                filledData  = request.FilledData,
                emptyFields = request.Fields.Select(f => new { f.Name, f.Label, f.Type, f.OptionItems })
            });

            var (content, error) = await CallLiveGenAI(systemPrompt, $"Form context:\n{contextJson}");
            if (error != null) return StatusCode(502, new { error });

            try
            {
                using var doc = JsonDocument.Parse(content!);
                return Ok(doc.RootElement.Clone());
            }
            catch
            {
                return StatusCode(502, new { error = "AI returned invalid JSON.", raw = content });
            }
        }

        //    POST /api/AI/validate-form                                             
        [HttpPost("validate-form")]
        public async Task<IActionResult> ValidateForm([FromBody] ValidateFormRequest request)
        {
            if (request.FormData == null)
                return BadRequest(new { error = "Form data is required." });

            var systemPrompt = @"
You are a smart form validation assistant.
Review the submitted form data and identify any logical errors, inconsistencies or missing context.
Return a JSON object:
{
  ""isValid"": true,
  ""issues"": [
    { ""field"": ""fieldName"", ""message"": ""human-readable issue description"" }
  ],
  ""suggestions"": ""<optional overall suggestion string>""
}
Return ONLY the JSON object, no explanation.
";
            var (content, error) = await CallLiveGenAI(systemPrompt,
                $"Validate this form submission:\n{JsonSerializer.Serialize(request.FormData)}");
            if (error != null) return StatusCode(502, new { error });

            try
            {
                using var doc = JsonDocument.Parse(content!);
                return Ok(doc.RootElement.Clone());
            }
            catch
            {
                return StatusCode(502, new { error = "AI returned invalid JSON.", raw = content });
            }
        }

        //    POST /api/AI/grid-command                                              
        [HttpPost("grid-command")]
        public async Task<IActionResult> GridCommand([FromBody] GridCommandRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Command))
                return BadRequest(new { error = "Command is required." });

            // Limit rows to avoid token overflow
            var limitedData = request.Data?.Take(50).ToList() ?? new List<Dictionary<string, object?>>();
            var schemaJson  = JsonSerializer.Serialize(request.Schema ?? new List<GridSchemaField>());
            var dataJson    = JsonSerializer.Serialize(limitedData);

            var systemPrompt = @"
You are an AI data-operations assistant embedded in a form data grid.
The user gives a natural-language command to perform an operation on the grid data.

Return ONLY a single JSON object with this exact structure (no markdown, no explanation):
{
  ""intent"": ""insert"" | ""edit"" | ""delete"" | ""showDocuments"" | ""search"" | ""unknown"",
  ""message"": ""<human-readable summary of what will happen>"",
  ""fieldValues"": { ""<fieldName>"": ""<value>"" },
  ""matchCriteria"": { ""<fieldName>"": ""<value>"" },
  ""matchedRecordId"": ""<id of the matching row found in data, or empty>"",
  ""fieldName"": ""<column name for showDocuments, or empty>"",
  ""searchQuery"": ""<search string for search intent, or empty>""
}

Intent rules:
- insert: add a new record - extract field values from the command into fieldValues
- edit: open a record for editing - use matchCriteria to identify it, set matchedRecordId if found in data
- delete: delete a record - use matchCriteria, set matchedRecordId if found
- showDocuments: show uploaded files - set matchedRecordId and fieldName (the document column)
- search: filter/find records - put the search term in searchQuery
- unknown: command cannot be understood

When searching data rows, match matchCriteria values case-insensitively.
Set matchedRecordId to the record's RecordId / recordId field value when found.
";
            var userMessage = $@"Form title: {request.FormTitle}

Schema (array of {{fieldName, label, type}}):
{schemaJson}

Current data rows (up to 50):
{dataJson}

User command: {request.Command}";

            var (content, error) = await CallLiveGenAI(systemPrompt, userMessage);
            if (error != null) return StatusCode(502, new { error });

            // Strip markdown fences if present
            var json = content!.Trim();
            if (json.StartsWith("```"))
            {
                var start = json.IndexOf('\n') + 1;
                var end   = json.LastIndexOf("```");
                if (end > start) json = json[start..end].Trim();
            }

            try
            {
                using var doc = JsonDocument.Parse(json);
                return Ok(doc.RootElement.Clone());
            }
            catch
            {
                return StatusCode(502, new { error = "AI returned invalid JSON.", raw = content });
            }
        }

        //    POST /api/AI/chat                                                      
        [HttpPost("chat")]
        public async Task<IActionResult> Chat([FromBody] ChatRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.UserMessage))
                return BadRequest(new { error = "User message is required." });

            var systemPrompt = @"
You are a friendly, concise AI assistant embedded inside a form.
Help the user understand what to enter in each field and answer their questions.
Keep responses under 3 sentences.
";
            var history = new List<object>();
            if (request.History != null)
                foreach (var msg in request.History)
                    history.Add(new { role = msg.Role, content = msg.Content });
            history.Add(new { role = "user", content = request.UserMessage });

            var (content, error) = await CallLiveGenAIWithHistory(systemPrompt, history);
            if (error != null) return StatusCode(502, new { error });

            return Ok(new { reply = content });
        }

        //    POST /api/AI/generate-document                                      
        [HttpPost("generate-document")]
        public async Task<IActionResult> GenerateDocument([FromBody] GenerateDocumentRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Prompt))
                return BadRequest(new { error = "Prompt is required." });

            var documentType = string.IsNullOrWhiteSpace(request.DocumentType) ? "general" : request.DocumentType.Trim();
            var tone = string.IsNullOrWhiteSpace(request.Tone) ? "professional" : request.Tone.Trim();
            var format = string.IsNullOrWhiteSpace(request.OutputFormat) ? "txt" : request.OutputFormat.Trim().ToLowerInvariant();
            if (format != "txt" && format != "md" && format != "pdf" && format != "docx") format = "txt";

            var maxWords = request.MaxWords <= 0 ? 500 : Math.Min(request.MaxWords, 2500);

            var systemPrompt = @"
You are a professional AI document writer for business users.
Based on the request, produce a complete document.

Return ONLY valid JSON with this exact structure:
{
  ""title"": ""<short descriptive title>"",
  ""fileName"": ""<safe filename without extension>"",
  ""content"": ""<full document content>""
}

Rules:
- The document must be polished and ready to share.
- Keep the length within the requested max words.
- Respect the requested tone and document type.
- Use markdown-friendly formatting only when outputFormat is ""md"".
- For outputFormat ""pdf"" and ""docx"", still return clean text content for client-side export.
- Do not include code fences.
- Do not return any text outside the JSON object.
";

            var userMessage = $@"Document request:
Prompt: {request.Prompt}
Document type: {documentType}
Tone: {tone}
Include section headings: {(request.IncludeHeadings ? "yes" : "no")}
Max words: {maxWords}
Output format: {format}
";

            var (content, error) = await CallLiveGenAI(systemPrompt, userMessage);
            if (error != null) return StatusCode(502, new { error });

            var json = content!.Trim();
            if (json.StartsWith("```"))
            {
                var start = json.IndexOf('\n') + 1;
                var end = json.LastIndexOf("```");
                if (end > start) json = json[start..end].Trim();
            }

            try
            {
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;

                var title = root.TryGetProperty("title", out var titleProp)
                    ? (titleProp.GetString() ?? "AI Document").Trim()
                    : "AI Document";

                var fileNameBase = root.TryGetProperty("fileName", out var fileNameProp)
                    ? (fileNameProp.GetString() ?? title).Trim()
                    : title;

                var generatedContent = root.TryGetProperty("content", out var contentProp)
                    ? (contentProp.GetString() ?? string.Empty).Trim()
                    : string.Empty;

                if (string.IsNullOrWhiteSpace(generatedContent))
                    return StatusCode(502, new { error = "AI returned empty document content." });

                var safeName = SanitizeFileName(fileNameBase);
                if (string.IsNullOrWhiteSpace(safeName)) safeName = "ai-document";

                return Ok(new
                {
                    title,
                    fileName = $"{safeName}.{format}",
                    content = generatedContent,
                    outputFormat = format
                });
            }
            catch
            {
                _logger.LogWarning("OpenAI returned non-JSON for generate-document: {raw}", content);
                return StatusCode(502, new { error = "AI returned invalid JSON.", raw = content });
            }
        }

        //    POST /api/AI/edit-document                                          
        [HttpPost("edit-document")]
        public async Task<IActionResult> EditDocument([FromBody] EditDocumentRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Content))
                return BadRequest(new { error = "Document content is required." });

            if (string.IsNullOrWhiteSpace(request.Instruction))
                return BadRequest(new { error = "Edit instruction is required." });

            var tone = string.IsNullOrWhiteSpace(request.Tone) ? "professional" : request.Tone.Trim();
            var format = string.IsNullOrWhiteSpace(request.OutputFormat) ? "txt" : request.OutputFormat.Trim().ToLowerInvariant();
            if (format != "txt" && format != "md" && format != "pdf" && format != "docx") format = "txt";

            var maxWords = request.MaxWords <= 0 ? 500 : Math.Min(request.MaxWords, 2500);

            var systemPrompt = @"
You are an expert document editor.
You receive an existing document and a user instruction to modify it.

Return ONLY valid JSON with this exact structure:
{
  ""title"": ""<updated title>"",
  ""fileName"": ""<safe filename without extension>"",
  ""content"": ""<updated document content>""
}

Rules:
- Apply the requested edits faithfully.
- Preserve useful structure and clarity.
- Keep final output within requested max words.
- Use markdown-friendly formatting only when outputFormat is ""md"".
- For outputFormat ""pdf"" and ""docx"", still return clean text content for client-side export.
- Do not include code fences.
- Do not return any text outside the JSON object.
";

            var userMessage = $@"Edit instruction: {request.Instruction}
Tone: {tone}
Max words: {maxWords}
Output format: {format}

Current document content:
{request.Content}";

            var (content, error) = await CallLiveGenAI(systemPrompt, userMessage);
            if (error != null) return StatusCode(502, new { error });

            var json = content!.Trim();
            if (json.StartsWith("```"))
            {
                var start = json.IndexOf('\n') + 1;
                var end = json.LastIndexOf("```");
                if (end > start) json = json[start..end].Trim();
            }

            try
            {
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;

                var title = root.TryGetProperty("title", out var titleProp)
                    ? (titleProp.GetString() ?? "AI Edited Document").Trim()
                    : "AI Edited Document";

                var fileNameBase = root.TryGetProperty("fileName", out var fileNameProp)
                    ? (fileNameProp.GetString() ?? "ai-edited-document").Trim()
                    : "ai-edited-document";

                var editedContent = root.TryGetProperty("content", out var contentProp)
                    ? (contentProp.GetString() ?? string.Empty).Trim()
                    : string.Empty;

                if (string.IsNullOrWhiteSpace(editedContent))
                    return StatusCode(502, new { error = "AI returned empty edited content." });

                var safeName = SanitizeFileName(fileNameBase);
                if (string.IsNullOrWhiteSpace(safeName)) safeName = "ai-edited-document";

                return Ok(new
                {
                    title,
                    fileName = $"{safeName}.{format}",
                    content = editedContent,
                    outputFormat = format
                });
            }
            catch
            {
                _logger.LogWarning("OpenAI returned non-JSON for edit-document: {raw}", content);
                return StatusCode(502, new { error = "AI returned invalid JSON.", raw = content });
            }
        }

        private Task<(string? content, string? error)> CallLiveGenAI(string systemPrompt, string userMessage)
            => CallLiveGenAIWithHistory(systemPrompt,
               new List<object> { new { role = "user", content = userMessage } });

        private async Task<(string? content, string? error)> CallLiveGenAIWithHistory(
            string systemPrompt, List<object> messages)
        {
            var settings = _appSettings.GetLiveGenAISettings();
            if (settings is null)
            {
                _logger.LogError("LiveGenAI settings are missing from the database.");
                return (null, "LiveGenAI is not configured in the database.");
            }

            var model = settings.Model;
            var baseUrl = settings.BaseUrl.TrimEnd('/');
            var apiKey = settings.ApiKey;
            if (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var endpoint)
                || (endpoint.Scheme != Uri.UriSchemeHttp && endpoint.Scheme != Uri.UriSchemeHttps))
            {
                _logger.LogError("The LiveGenAI database BaseUrl must be an absolute HTTP or HTTPS URL.");
                return (null, "The LiveGenAI server URL is not configured correctly.");
            }

            var allMessages = new List<object> { new { role = "system", content = systemPrompt } };
            allMessages.AddRange(messages);

            var payload = new
            {
                model,
                messages = allMessages,
                temperature = settings.Temperature,
                max_tokens = settings.MaxTokens
            };
            var httpContent = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/chat/completions")
            {
                Content = httpContent
            };
            if (!string.IsNullOrWhiteSpace(apiKey))
                httpRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

            try
            {
                var client = _httpClientFactory.CreateClient("LiveGenAI");
                using var httpResponse = await client.SendAsync(httpRequest);
                var responseBody = await httpResponse.Content.ReadAsStringAsync();

                if (!httpResponse.IsSuccessStatusCode)
                {
                    _logger.LogError("LiveGenAI API error {status}: {body}", httpResponse.StatusCode, responseBody);
                    try
                    {
                        using var errDoc = JsonDocument.Parse(responseBody);
                        var oaiMsg = errDoc.RootElement
                            .GetProperty("error").GetProperty("message").GetString();
                        return (null, $"AI error ({(int)httpResponse.StatusCode}): {oaiMsg}");
                    }
                    catch
                    {
                        return (null, $"AI error ({(int)httpResponse.StatusCode}): {responseBody}");
                    }
                }

                using var doc = JsonDocument.Parse(responseBody);
                var content   = doc.RootElement
                    .GetProperty("choices")[0]
                    .GetProperty("message")
                    .GetProperty("content")
                    .GetString();

                return (content?.Trim(), null);
            }
            catch (TaskCanceledException)
            {
                _logger.LogError("LiveGenAI request timed out.");
                return (null, "LiveGenAI request timed out. Please try again.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Exception calling LiveGenAI.");
                return (null, $"LiveGenAI connection error: {ex.Message}");
            }
        }

        private static string SanitizeFileName(string raw)
        {
            var safe = raw.Trim().ToLowerInvariant();
            safe = Regex.Replace(safe, "[^a-z0-9\\- _]", "");
            safe = Regex.Replace(safe, "\\s+", "-");
            safe = safe.Trim('-', '.', ' ');
            if (safe.Length > 80) safe = safe[..80].Trim('-', '.', ' ');
            return safe;
        }
    }

    //    Request DTOs                                                              

    public record GenerateFormRequest
    {
        public string Description { get; init; } = "";
        public System.Text.Json.JsonElement? ExistingSchema { get; init; }
    }

    public class SuggestValuesRequest
    {
        public Dictionary<string, object?> FilledData { get; set; } = new();
        public List<SuggestFieldInfo> Fields { get; set; } = new();
    }

    public class SuggestFieldInfo
    {
        public string Name { get; set; } = "";
        public string Label { get; set; } = "";
        public string Type { get; set; } = "";
        public List<object>? OptionItems { get; set; }
    }

    public class ValidateFormRequest
    {
        public Dictionary<string, object?> FormData { get; set; } = new();
        public string? FormTitle { get; set; }
    }

    public class ChatRequest
    {
        public string UserMessage { get; set; } = "";
        public List<ChatMessage>? History { get; set; }
    }

    public class ChatMessage
    {
        public string Role { get; set; } = "user";
        public string Content { get; set; } = "";
    }

    public class GenerateDocumentRequest
    {
        public string Prompt { get; set; } = "";
        public string? DocumentType { get; set; }
        public string? Tone { get; set; }
        public bool IncludeHeadings { get; set; } = true;
        public int MaxWords { get; set; } = 500;
        public string? OutputFormat { get; set; } = "txt";
    }

    public class EditDocumentRequest
    {
        public string Content { get; set; } = "";
        public string Instruction { get; set; } = "";
        public string? Tone { get; set; }
        public int MaxWords { get; set; } = 500;
        public string? OutputFormat { get; set; } = "txt";
    }

    public class GridCommandRequest
    {
        public string Command { get; set; } = "";
        public string FormTitle { get; set; } = "";
        public List<GridSchemaField> Schema { get; set; } = new();
        public List<Dictionary<string, object?>> Data { get; set; } = new();
    }

    public class GridSchemaField
    {
        public string FieldName { get; set; } = "";
        public string Label { get; set; } = "";
        public string Type { get; set; } = "";
    }
}

