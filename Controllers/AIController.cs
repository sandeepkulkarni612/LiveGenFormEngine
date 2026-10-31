using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Net.Http.Headers;
using System.Text.RegularExpressions;
using System.Text;
using System.Text.Json;
using LiveGenFormEngineServer.Repository;
using LiveGenFormEngineServer.Services;

namespace LiveGenFormEngineServer.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class AIController : ControllerBase
    {
        private readonly IConfiguration _config;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<AIController> _logger;
        private readonly UserRegistrationRepository _userRepo;
        private readonly IHeaderTokenValidationService _tokenService;

        public AIController(IConfiguration config, IHttpClientFactory httpClientFactory,
            ILogger<AIController> logger, UserRegistrationRepository userRepo,
            IHeaderTokenValidationService tokenService)
        {
            _config       = config;
            _httpClientFactory = httpClientFactory;
            _logger       = logger;
            _userRepo     = userRepo;
            _tokenService = tokenService;
        }

        //    GET /api/AI/ping - diagnostic (no OpenAI call, no auth)               
        [HttpGet("ping")]
        [AllowAnonymous]
        public IActionResult Ping()
        {
            var configToken = _config["GitHubModels:Token"];
            var model       = _config["GitHubModels:Model"] ?? "gpt-4o-mini";
            var hasConfig   = !string.IsNullOrWhiteSpace(configToken) && configToken != "YOUR_GITHUB_PAT_HERE";
            return Ok(new
            {
                status        = hasConfig ? "ready" : "missing_api_key",
                model,
                keyConfigured = hasConfig,
                keyPrefix     = hasConfig ? configToken![..10] + "" : "(not set)",
                note          = "Per-user ai_token from DB overrides this config token when set."
            });
        }

        //    POST /api/AI/generate-form                                             
        [HttpPost("generate-form")]
        public async Task<IActionResult> GenerateForm([FromBody] GenerateFormRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Description))
                return BadRequest(new { error = "Description is required." });

            const string controlTypeRef = @"
Control Type Reference (use EXACTLY these values for the ""type"" field):
| type          | HTML equivalent           | When to use                                              |
|---------------|---------------------------|----------------------------------------------------------|
| text          | input[type=text]          | General single-line text                                 |
| email         | input[type=email]         | Email address                                            |
| tel           | input[type=tel]           | Phone/mobile - ALWAYS use tel, NEVER ""phone""           |
| number        | input[type=number]        | Numeric values                                           |
| password      | input[type=password]      | Password or secret input                                 |
| url           | input[type=url]           | Website or link fields                                   |
| date          | input[type=date]          | Date picker                                              |
| time          | input[type=time]          | Time picker                                              |
| datetime      | input[type=datetime-local]| Date + time combined                                     |
| textarea      | textarea                  | Multi-line text                                          |
| select        | select (single)           | Single-choice dropdown - NEVER use ""dropdown""          |
| multiselect   | select[multiple]          | Multiple-choice dropdown                                 |
| radio         | input[type=radio]         | Single choice from a small list (6 options)             |
| checkbox      | input[type=checkbox]      | Boolean yes/no or multi-check group                      |
| toggle        | custom toggle switch      | Boolean on/off setting                                   |
| range         | input[type=range]         | Numeric slider                                           |
| file          | input[type=file]          | File / document / image upload                           |
| hidden        | input[type=hidden]        | Hidden system values not shown to the user               |
| section       | grouped fieldset          | Logical sub-group of related fields INSIDE a section     |
| repeater      | dynamic row list          | Repeatable group of fields (e.g. list of items)          |
| gps           | geolocation capture       | GPS / map location capture                               |
| signature     | signature pad             | Handwritten signature capture                            |
| photowithcomment | file + comment metadata | Photo upload with associated comment                     |
| documentwithexpiration | file + date metadata | Document upload with from/to date metadata               |
| documentwithexpirationandremarknote | file + date + remark | Document upload with expiration and remark note          |

| currency      | numeric + calc fields     | Monetary input with derived pricing fields               |

| tags          | chips/tag entry           | Add one or more free-form tags                           |

| buttongroup   | grouped option buttons    | Single choice displayed as buttons                       |
| cardselect    | card-style selector       | Select one option from visual cards                      |


| statusbadge   | badge/status display      | Display status label with visual emphasis                |
| matrix        | table/matrix input        | Grid-style row/column data capture                       |

| voiceinput    | microphone capture        | Capture spoken text/input                                |
| barcodescanner| barcode scanner input     | Scan barcode/QR into a field                             |
| webcamphoto   | webcam capture            | Take photo directly from device camera                   |
| imageannotation | drawable image canvas   | Mark up or annotate an image                             |
";
/*
    | progressbar   | progress indicator        | Visual progress display                                  |
    | qrcodedisplay | QR output block           | Render QR code from field value                          |
    | heading       | static heading text       | Section title or display-only heading                    |
    | colorpicker   | input[type=color]         | Pick a color value                                       |
    | otp           | segmented numeric input   | One-time passcode entry                                  |
| duration      | hh:mm:ss input            | Duration capture (hours/minutes/seconds)                 |
| daterange     | from/to date inputs       | Capture start and end dates                              |
| rating        | star rating widget        | Collect rating score                                     |
| autocomplete  | searchable input/select   | Search and select from suggestions                       |
| cascadeselect | dependent dropdowns       | Hierarchical parent/child option selection               |
| formula       | computed expression field | Calculated value from other fields                       |
| counter       | auto-increment display    | Auto-generated serial/counter value                      |
*/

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
5. Every new field must have: id (unique string), type, name (camelCase), label, placeholder, isRequired, isEnable, isVisible, fieldLock, regexPattern, controlCss, errorMessage, optionItems.
6. For optionItems use: {{ ""label"": ""..."", ""value"": ""..."" }}

{controlTypeRef}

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

Schema shape (sections can contain nested sub-sections using type ""section""):
{{
  ""formTitle"": ""<string>"",
  ""sections"": [
    {{
      ""id"": ""<unique-string>"",
      ""type"": ""section"",
      ""label"": ""<Top-Level Section Label>"",
      ""fields"": [
        {{
          ""id"": ""<unique-string>"",
          ""type"": ""<see Control Type Reference>"",
          ""name"": ""<camelCaseFieldName>"",
          ""label"": ""<Human Readable Label>"",
          ""placeholder"": ""<optional>"",
          ""isRequired"": true,
          ""isEnable"": true,
          ""isVisible"": true,
          ""fieldLock"": false,
          ""dataType"": ""varchar"",
          ""regexPattern"": """",
          ""controlCss"": ""form-control"",
          ""errorMessage"": ""<fieldLabel> is required"",
          ""optionItems"": []
        }},
        {{
          ""id"": ""<unique-string>"",
          ""type"": ""section"",
          ""name"": ""<camelCaseSubSectionName>"",
          ""label"": ""<Sub-Section Label>"",
          ""dataType"": ""jsonb"",
          ""isEnable"": true,
          ""isVisible"": true,
          ""fieldLock"": false,
          ""isRequired"": false,
          ""controlCss"": ""form-control"",
          ""errorMessage"": """",
          ""fields"": [
            {{
              ""id"": ""<unique-string>"",
              ""type"": ""<control-type>"",
              ""name"": ""<camelCaseFieldName>"",
              ""label"": ""<Human Readable Label>"",
              ""placeholder"": ""<optional>"",
              ""isRequired"": true,
              ""isEnable"": true,
              ""isVisible"": true,
              ""fieldLock"": false,
              ""dataType"": ""varchar"",
              ""regexPattern"": """",
              ""controlCss"": ""form-control"",
              ""errorMessage"": ""<fieldLabel> is required"",
              ""optionItems"": []
            }}
          ]
        }}
      ]
    }}
  ]
}}

{controlTypeRef}

CRITICAL RULES:
- NEVER use ""phone"" - use ""tel"".
- NEVER use ""dropdown"" - use ""select"".
- NEVER use ""photowithdocexpiration"" - use ""documentwithexpiration"".
- For optionItems: {{ ""text"": ""..."", ""value"": ""..."" }}.
- Use meaningful camelCase field names (e.g. customerName, invoiceDate).
- Group related fields into top-level sections.
- When a section has sub-topics (e.g. Equipment  Maintenance Schedule, Usage Statistics), create NESTED sub-sections of type ""section"" inside that section's fields array. Nest as deeply as the description implies.
- Use type ""repeater"" for lists of repeated items (e.g. repair history entries, line items).
- Use type ""gps"" for GPS/location capture fields.
- Use type ""signature"" for signature fields.
- Every section and sub-section field must include: id, type, name, label, dataType (""jsonb"" for sections, appropriate type for fields), isEnable, isVisible, fieldLock, isRequired, controlCss, errorMessage, fields.
- Return ONLY the JSON object, nothing else.
";
                userMessage = $"Create a form for: {request.Description}";
            }

            var (content, error) = await CallOpenAI(systemPrompt, userMessage, maxTokens: 4096);
            if (error != null) return StatusCode(502, new { error });

            // Strip markdown fences the model sometimes wraps around JSON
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
                _logger.LogWarning("OpenAI returned non-JSON for generate-form: {raw}", content);
                return StatusCode(502, new { error = "AI returned invalid JSON.", raw = content });
            }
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

            var (content, error) = await CallOpenAI(systemPrompt, $"Form context:\n{contextJson}");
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
            var (content, error) = await CallOpenAI(systemPrompt,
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

            var (content, error) = await CallOpenAI(systemPrompt, userMessage);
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

            var (content, error) = await CallOpenAIWithHistory(systemPrompt, history);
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

            var (content, error) = await CallOpenAI(systemPrompt, userMessage, maxTokens: 4096);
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

            var (content, error) = await CallOpenAI(systemPrompt, userMessage, maxTokens: 4096);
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

        [HttpGet("my-credentials")]
        public async Task<IActionResult> GetMyCredentials()
        {
            var email = _tokenService.GetUserEmail();
            if (string.IsNullOrWhiteSpace(email))
                return Unauthorized(new { error = "Unable to resolve user identity." });

            var (aiAccount, aiToken) = await _userRepo.GetAiCredentialsAsync(email);
            return Ok(new
            {
                aiAccount,
                aiTokenConfigured = !string.IsNullOrWhiteSpace(aiToken),
                aiTokenPrefix     = !string.IsNullOrWhiteSpace(aiToken) ? aiToken[..Math.Min(10, aiToken.Length)] + "" : null
            });
        }

        // PUT /api/AI/my-credentials 
        [HttpPut("my-credentials")]
        public async Task<IActionResult> UpdateMyCredentials([FromBody] UpdateAiCredentialsRequest request)
        {
            var email = _tokenService.GetUserEmail();
            if (string.IsNullOrWhiteSpace(email))
                return Unauthorized(new { error = "Unable to resolve user identity." });

            bool updated = await _userRepo.UpdateAiCredentialsAsync(email, request.AiAccount, request.AiToken);
            if (!updated)
                return NotFound(new { error = "User not found." });

            return Ok(new { message = "AI credentials updated successfully." });
        }

        private Task<(string? content, string? error)> CallOpenAI(string systemPrompt, string userMessage, int maxTokens = 2048)
            => CallOpenAIWithHistory(systemPrompt,
               new List<object> { new { role = "user", content = userMessage } }, maxTokens);

        private async Task<(string? content, string? error)> CallOpenAIWithHistory(
            string systemPrompt, List<object> messages, int maxTokens = 2048)
        {
            //    1. Resolve token: DB user setting  config fallback                
            string? token   = null;
            string? account = null;
            var userEmail   = _tokenService.GetUserEmail();

            if (!string.IsNullOrWhiteSpace(userEmail))
            {
                try
                {
                    var (dbAccount, dbToken) = await _userRepo.GetAiCredentialsAsync(userEmail);
                    account = dbAccount;
                    if (!string.IsNullOrWhiteSpace(dbToken))
                        token = dbToken;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Could not load AI credentials from DB for {Email}; falling back to config.", userEmail);
                }
            }

            if (string.IsNullOrWhiteSpace(token))
                token = _config["GitHubModels:Token"];

            var model   = _config["GitHubModels:Model"] ?? "gpt-4o-mini";
            var baseUrl = _config["GitHubModels:BaseUrl"] ?? "https://models.inference.ai.azure.com";

            if (string.IsNullOrWhiteSpace(token) || token == "YOUR_GITHUB_PAT_HERE")
            {
                _logger.LogError("No AI token available for user {Email}. Configure ai_token in your profile or set GitHubModels:Token in appsettings.json.", userEmail);
                return (null, "AI token is not configured. Set your personal AI token in your profile, or ask an admin to configure the server default.");
            }

            var client = _httpClientFactory.CreateClient("GitHubModels");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

            var allMessages = new List<object> { new { role = "system", content = systemPrompt } };
            allMessages.AddRange(messages);

            var payload     = new { model, messages = allMessages, temperature = 0.3, max_tokens = maxTokens };
            var httpContent = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            try
            {
                var httpResponse = await client.PostAsync($"{baseUrl.TrimEnd('/')}/chat/completions", httpContent);
                var responseBody = await httpResponse.Content.ReadAsStringAsync();

                if (!httpResponse.IsSuccessStatusCode)
                {
                    _logger.LogError("GitHub Models API error {status}: {body}", httpResponse.StatusCode, responseBody);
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
                _logger.LogError("GitHub Models request timed out.");
                return (null, "AI request timed out. Please try again.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Exception calling GitHub Models.");
                return (null, $"Connection error: {ex.Message}");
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

    public class UpdateAiCredentialsRequest
    {
        public string? AiAccount { get; set; }
        public string? AiToken { get; set; }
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

