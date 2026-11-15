using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace LiveGenFormEngineServer.Services
{
    public interface IFormAuditTrailService
    {
        Task<string?> GetRecordSnapshotAsync(FormOperation operation, string recordId, bool byLink = false);
        Task RecordSuccessfulOperationAsync(
            FormOperation operation,
            object? result,
            string source,
            string? beforeSnapshot = null,
            bool byLink = false,
            Guid? recordIdOverride = null,
            string? actionOverride = null);
        Task<FormAuditSearchResponse> SearchAsync(
            string? formCode,
            Guid? formRecordId,
            string? action,
            string? actor,
            DateTimeOffset? from,
            DateTimeOffset? to,
            int page,
            int pageSize,
            CancellationToken cancellationToken);
    }

    public sealed class FormAuditTrailService : IFormAuditTrailService
    {
        private static readonly HashSet<string> SensitiveFieldMarkers = new(StringComparer.OrdinalIgnoreCase)
        {
            "password", "secret", "token", "authorization", "apikey", "base64", "filecontent"
        };

        private readonly FormAuditTrailRepository _repository;
        private readonly FormWorkflowRepository _workflowRepository;
        private readonly FormOperationsService _formOperationsService;
        private readonly IHeaderTokenValidationService _tokenService;
        private readonly RoleService _roleService;
        private readonly ILogger<FormAuditTrailService> _logger;

        public FormAuditTrailService(
            FormAuditTrailRepository repository,
            FormWorkflowRepository workflowRepository,
            FormOperationsService formOperationsService,
            IHeaderTokenValidationService tokenService,
            RoleService roleService,
            ILogger<FormAuditTrailService> logger)
        {
            _repository = repository;
            _workflowRepository = workflowRepository;
            _formOperationsService = formOperationsService;
            _tokenService = tokenService;
            _roleService = roleService;
            _logger = logger;
        }

        public async Task<string?> GetRecordSnapshotAsync(FormOperation operation, string recordId, bool byLink = false)
        {
            if (!Guid.TryParse(recordId, out _))
                return null;

            var readOperation = new FormOperation
            {
                Action = "GETBYRECORDID",
                FormCode = operation.FormCode,
                RecordId = recordId,
                UserEmail = operation.UserEmail,
                LicenseCode = operation.LicenseCode,
                QrSecrateKey = operation.QrSecrateKey,
                SecretToken = operation.SecretToken,
                DeviceType = operation.DeviceType,
                DeviceId = operation.DeviceId,
                DeviceToken = operation.DeviceToken
            };

            var result = byLink
                ? await _formOperationsService.ExecuteOperationByLink(readOperation)
                : await _formOperationsService.ExecuteOperation(readOperation);
            return FindPropertyValue(result, "apiData") is { } apiData
                ? JsonSerializer.Serialize(apiData)
                : null;
        }

        public async Task RecordSuccessfulOperationAsync(
            FormOperation operation,
            object? result,
            string source,
            string? beforeSnapshot = null,
            bool byLink = false,
            Guid? recordIdOverride = null,
            string? actionOverride = null)
        {
            var operationAction = (actionOverride ?? operation.Action ?? string.Empty).Trim().ToLowerInvariant();
            if (operationAction is not ("insert" or "update" or "delete"))
                return;
            var auditAction = operationAction == "insert" ? "create" : operationAction;

            if (!IsSuccessful(result))
                return;
            if (operationAction == "delete"
                && long.TryParse(FindPropertyValue(result, "totalRowCount")?.ToString(), out var affectedRows)
                && affectedRows <= 0)
                return;

            var recordId = recordIdOverride ?? ResolveRecordId(operation, result, operationAction);
            if (!recordId.HasValue)
            {
                _logger.LogError("Successful {Action} on form {FormCode} returned no valid record ID; audit event was not written.",
                    auditAction, operation.FormCode);
                throw new InvalidOperationException("The record was changed, but its audit event could not be created because the record ID was unavailable.");
            }

            var formCode = operation.FormCode?.Trim();
            if (string.IsNullOrWhiteSpace(formCode) || formCode.Length > 100)
                throw new InvalidOperationException("The record was changed, but its audit event could not be created because the form code is invalid.");

            var tokenEmail = _tokenService.GetUserEmail();
            var actorEmail = !string.IsNullOrWhiteSpace(tokenEmail)
                ? tokenEmail
                : source == "mobile" && !string.IsNullOrWhiteSpace(operation.SecretToken)
                    ? operation.UserEmail
                    : null;
            var schema = await ResolveAuditSchemaAsync(formCode, tokenEmail ?? operation.UserEmail);
            string? afterSnapshot = null;
            if (operationAction is "insert" or "update")
            {
                afterSnapshot = await GetRecordSnapshotAsync(operation, recordId.Value.ToString(), byLink);
                afterSnapshot ??= operation.JsonData;
            }

            await _repository.InsertAsync(
                schema,
                formCode,
                recordId.Value,
                auditAction,
                string.IsNullOrWhiteSpace(actorEmail) ? null : actorEmail.Trim(),
                source,
                SanitizeSnapshot(operationAction is "update" or "delete" ? beforeSnapshot : null),
                SanitizeSnapshot(afterSnapshot));
        }

        public async Task<FormAuditSearchResponse> SearchAsync(
            string? formCode,
            Guid? formRecordId,
            string? action,
            string? actor,
            DateTimeOffset? from,
            DateTimeOffset? to,
            int page,
            int pageSize,
            CancellationToken cancellationToken)
        {
            if (page < 1)
                throw new ArgumentException("Page must be greater than zero.");
            if (pageSize is < 1 or > 100)
                throw new ArgumentException("Page size must be between 1 and 100.");
            if (from.HasValue && to.HasValue && from.Value >= to.Value)
                throw new ArgumentException("The end date must be later than the start date.");

            var normalizedFormCode = string.IsNullOrWhiteSpace(formCode) ? null : formCode.Trim();
            if (normalizedFormCode?.Length > 100)
                throw new ArgumentException("A valid form code is required.");

            var normalizedAction = string.IsNullOrWhiteSpace(action) ? null : action.Trim().ToLowerInvariant();
            if (normalizedAction is not null && normalizedAction is not ("create" or "update" or "delete"))
                throw new ArgumentException("Action must be create, update, or delete.");

            if (actor?.Length > 254)
                throw new ArgumentException("Actor filter cannot exceed 254 characters.");

            var email = _tokenService.GetUserEmail();
            if (string.IsNullOrWhiteSpace(email))
                throw new UnauthorizedAccessException("User email is missing from the authentication token.");
            var schema = await _workflowRepository.ResolveUserSchemaAsync(_tokenService.GetUserSchemaName(), email);
            if (string.IsNullOrWhiteSpace(schema))
                throw new UnauthorizedAccessException("User schema is missing from the authenticated account.");

            var allowedCodes = await _roleService.GetMyStaticFormCodesAsync();
            var allowedFormCodes = allowedCodes.Any(code =>
                string.Equals(code, "ALL", StringComparison.OrdinalIgnoreCase))
                ? null
                : allowedCodes.Select(code => code.Trim().ToLowerInvariant()).ToArray();

            return await _repository.SearchAsync(
                schema, normalizedFormCode, formRecordId, normalizedAction,
                string.IsNullOrWhiteSpace(actor) ? null : actor.Trim(),
                allowedFormCodes, from, to, page, pageSize, cancellationToken);
        }

        private async Task<string> ResolveAuditSchemaAsync(string formCode, string? actorEmail)
        {
            var tokenEmail = _tokenService.GetUserEmail();
            if (!string.IsNullOrWhiteSpace(tokenEmail))
            {
                var tokenSchema = await _workflowRepository.ResolveUserSchemaAsync(
                    _tokenService.GetUserSchemaName(), tokenEmail);
                if (!string.IsNullOrWhiteSpace(tokenSchema))
                    return tokenSchema;
            }

            if (!string.IsNullOrWhiteSpace(actorEmail))
            {
                var actorSchema = await _workflowRepository.ResolveUserSchemaAsync(null, actorEmail);
                if (!string.IsNullOrWhiteSpace(actorSchema))
                    return actorSchema;
            }

            var owner = await _workflowRepository.ResolveFormOwnerAsync(formCode);
            if (owner.HasValue && !string.IsNullOrWhiteSpace(owner.Value.Schema))
                return owner.Value.Schema;

            throw new InvalidOperationException("The record was changed, but its audit event could not be created because the form workspace could not be resolved.");
        }

        private static Guid? ResolveRecordId(FormOperation operation, object? result, string action)
        {
            if (action != "insert" && Guid.TryParse(operation.RecordId, out var operationRecordId))
                return operationRecordId;

            if (!IsSuccessful(result))
                return null;

            var resultGuid = FindPropertyValue(result, "ResultGuid")?.ToString();
            return Guid.TryParse(resultGuid, out var parsed) ? parsed : null;
        }

        private static bool IsSuccessful(object? result)
        {
            return string.Equals(
                FindPropertyValue(result, "Result")?.ToString(),
                "Success",
                StringComparison.OrdinalIgnoreCase);
        }

        private static object? FindPropertyValue(object? value, string propertyName)
        {
            if (value is null)
                return null;

            if (value is JsonElement jsonElement)
                return FindPropertyValue(jsonElement, propertyName);

            if (value is JsonDocument jsonDocument)
                return FindPropertyValue(jsonDocument.RootElement, propertyName);

            if (value is System.Collections.IDictionary dictionary)
            {
                foreach (System.Collections.DictionaryEntry entry in dictionary)
                {
                    if (string.Equals(entry.Key?.ToString(), propertyName, StringComparison.OrdinalIgnoreCase))
                        return entry.Value;
                    var nested = FindPropertyValue(entry.Value, propertyName);
                    if (nested is not null)
                        return nested;
                }
            }
            else if (value is System.Collections.IEnumerable sequence && value is not string)
            {
                foreach (var item in sequence)
                {
                    var nested = FindPropertyValue(item, propertyName);
                    if (nested is not null)
                        return nested;
                }
            }
            else if (value.GetType().IsClass && value is not string)
            {
                return FindPropertyValue(JsonSerializer.SerializeToElement(value), propertyName);
            }

            return null;
        }

        private static object? FindPropertyValue(JsonElement element, string propertyName)
        {
            if (element.ValueKind == JsonValueKind.Object)
            {
                foreach (var property in element.EnumerateObject())
                {
                    if (string.Equals(property.Name, propertyName, StringComparison.OrdinalIgnoreCase))
                        return property.Value;
                    var nested = FindPropertyValue(property.Value, propertyName);
                    if (nested is not null)
                        return nested;
                }
            }
            else if (element.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in element.EnumerateArray())
                {
                    var nested = FindPropertyValue(item, propertyName);
                    if (nested is not null)
                        return nested;
                }
            }

            return null;
        }

        private static string? SanitizeSnapshot(string? snapshot)
        {
            if (string.IsNullOrWhiteSpace(snapshot))
                return null;

            JsonNode? root;
            try
            {
                root = JsonNode.Parse(snapshot);
            }
            catch (JsonException ex)
            {
                throw new InvalidOperationException("The record was changed, but its audit snapshot was invalid JSON.", ex);
            }

            RedactSensitiveFields(root);
            return root?.ToJsonString();
        }

        private static void RedactSensitiveFields(JsonNode? node)
        {
            if (node is JsonObject jsonObject)
            {
                foreach (var property in jsonObject.ToList())
                {
                    if (SensitiveFieldMarkers.Any(marker => property.Key.Contains(marker, StringComparison.OrdinalIgnoreCase)))
                    {
                        jsonObject[property.Key] = "[REDACTED]";
                    }
                    else
                    {
                        RedactSensitiveFields(property.Value);
                    }
                }
            }
            else if (node is JsonArray jsonArray)
            {
                foreach (var item in jsonArray)
                    RedactSensitiveFields(item);
            }
        }
    }
}
