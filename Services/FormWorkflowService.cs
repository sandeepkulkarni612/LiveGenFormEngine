using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Services
{
    public interface IFormWorkflowService
    {
        Task<FormWorkflowConfiguration?> GetConfigurationAsync(string formCode);
        Task SaveConfigurationAsync(FormWorkflowConfiguration configuration);
        Task<List<Dictionary<string, object?>>> GetMyApprovalsAsync();
        Task<List<Dictionary<string, object?>>> GetFormRecordStatusesAsync(string formCode, IReadOnlyCollection<Guid> formRecordIds);
        Task<List<Dictionary<string, object?>>> GetFormRecordWorkflowHistoryAsync(string formCode, Guid formRecordId);
        Task<Dictionary<string, object?>?> GetApprovalRecordAsync(Guid workflowRecordId);
        Task DecideAsync(FormWorkflowDecision decision);
        Task<bool> HasEnabledWorkflowAsync(string formCode);
        Task<bool> HasEnabledWorkflowForFormOwnerAsync(string formCode);
        Task<long?> QueueDeferredOperationAsync(FormOperation formOperation, string? previousJson);
        Task<long?> QueueDeferredOperationForFormOwnerAsync(FormOperation formOperation, string? previousJson);
        Task<long?> ProcessFormSaveAsync(string formCode, Guid formRecordId, string action, string? previousJson, string? changedJson);
        Task ProcessFormSaveForFormOwnerAsync(string formCode, Guid formRecordId, string action, string? previousJson, string? changedJson);
        Task ProcessEscalationsAsync();
    }

    public sealed class FormWorkflowService : IFormWorkflowService
    {
        private const int MaxDecisionCommentLength = 10000;
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
        private static readonly Regex FieldNamePattern = new("^[A-Za-z][A-Za-z0-9_]*$", RegexOptions.Compiled);
        private readonly FormWorkflowRepository _repository;
        private readonly IHeaderTokenValidationService _tokenService;
        private readonly FormOperationsService _formOperationsService;
        private readonly ICheckBoxListService _checkBoxListService;
        private readonly IFormAuditTrailService _auditTrailService;
        private readonly ILogger<FormWorkflowService> _logger;

        public FormWorkflowService(
            FormWorkflowRepository repository,
            IHeaderTokenValidationService tokenService,
            FormOperationsService formOperationsService,
            ICheckBoxListService checkBoxListService,
            IFormAuditTrailService auditTrailService,
            ILogger<FormWorkflowService> logger)
        {
            _repository = repository;
            _tokenService = tokenService;
            _formOperationsService = formOperationsService;
            _checkBoxListService = checkBoxListService;
            _auditTrailService = auditTrailService;
            _logger = logger;
        }

        public async Task<FormWorkflowConfiguration?> GetConfigurationAsync(string formCode)
        {
            var (schema, _) = await GetCurrentUserAsync();
            ValidateFormCode(formCode);
            return await _repository.GetConfigurationAsync(schema, formCode);
        }

        public async Task SaveConfigurationAsync(FormWorkflowConfiguration configuration)
        {
            ArgumentNullException.ThrowIfNull(configuration);
            var (schema, email) = await GetCurrentUserAsync();
            configuration = ValidateConfiguration(configuration);
            await _repository.SaveConfigurationAsync(schema, email, configuration);
        }

        public async Task<List<Dictionary<string, object?>>> GetMyApprovalsAsync()
        {
            var (schema, email) = await GetCurrentUserAsync();
            return await _repository.GetMyApprovalsAsync(schema, email);
        }

        public async Task<List<Dictionary<string, object?>>> GetFormRecordStatusesAsync(
            string formCode, IReadOnlyCollection<Guid> formRecordIds)
        {
            var (schema, _) = await GetCurrentUserAsync();
            ValidateFormCode(formCode);

            if (formRecordIds.Count > 1000)
                throw new ArgumentException("A maximum of 1000 record IDs can be requested at once.");
            if (formRecordIds.Any(id => id == Guid.Empty))
                throw new ArgumentException("All record IDs must be valid.");
            if (formRecordIds.Count == 0)
                return new List<Dictionary<string, object?>>();

            return await _repository.GetFormRecordStatusesAsync(schema, formCode, formRecordIds);
        }

        public async Task<List<Dictionary<string, object?>>> GetFormRecordWorkflowHistoryAsync(
            string formCode, Guid formRecordId)
        {
            var (schema, _) = await GetCurrentUserAsync();
            ValidateFormCode(formCode);
            if (formRecordId == Guid.Empty)
                throw new ArgumentException("A valid form record ID is required.");

            return await _repository.GetFormRecordWorkflowHistoryAsync(schema, formCode, formRecordId);
        }

        public async Task<Dictionary<string, object?>?> GetApprovalRecordAsync(Guid workflowRecordId)
        {
            if (workflowRecordId == Guid.Empty)
                throw new ArgumentException("A valid workflow record ID is required.");

            var (schema, email) = await GetCurrentUserAsync();
            var approval = await _repository.GetAssignedApprovalAsync(schema, email, workflowRecordId);
            if (!approval.HasValue)
                return null;

            if (string.Equals(approval.Value.RequestType, "update", StringComparison.OrdinalIgnoreCase)
                && !string.IsNullOrWhiteSpace(approval.Value.OperationData))
            {
                var operation = JsonSerializer.Deserialize<FormOperation>(approval.Value.OperationData, JsonOptions);
                var reviewData = operation?.WorkflowReviewData ?? operation?.FullJsonData;
                if (!string.IsNullOrWhiteSpace(reviewData))
                {
                    using var document = JsonDocument.Parse(reviewData);
                    return new Dictionary<string, object?>
                    {
                        ["formCode"] = approval.Value.FormCode,
                        ["formRecordId"] = approval.Value.FormRecordId,
                        ["requestType"] = approval.Value.RequestType,
                        ["isDeferred"] = true,
                        ["fields"] = document.RootElement.Clone()
                    };
                }
            }

            var record = await _formOperationsService.ExecuteOperation(new FormOperation
            {
                Action = "GETBYRECORDID",
                FormCode = approval.Value.FormCode,
                RecordId = approval.Value.FormRecordId.ToString(),
                UserEmail = email
            });

            if (record.Count == 0 || !record[0].TryGetValue("apiData", out var fields))
                return null;

            return new Dictionary<string, object?>
            {
                ["formCode"] = approval.Value.FormCode,
                ["formRecordId"] = approval.Value.FormRecordId,
                ["requestType"] = approval.Value.RequestType,
                ["isDeferred"] = !string.IsNullOrWhiteSpace(approval.Value.OperationData),
                ["fields"] = fields
            };
        }

        public async Task DecideAsync(FormWorkflowDecision decision)
        {
            ArgumentNullException.ThrowIfNull(decision);
            var (schema, email) = await GetCurrentUserAsync();
            if (decision.WorkflowRecordId == Guid.Empty)
                throw new ArgumentException("A valid workflow record ID is required.");
            if (decision.Comments?.Length > MaxDecisionCommentLength)
                throw new ArgumentException($"Comments cannot exceed {MaxDecisionCommentLength} characters.");
            decision = decision with { Decision = decision.Decision.Trim().ToLowerInvariant() };

            FormOperation? pendingOperation = null;
            if (decision.Decision == "approve")
                pendingOperation = await _repository.ClaimPendingOperationForFinalApprovalAsync(
                    schema, email, decision.WorkflowRecordId);

            if (pendingOperation is not null)
            {
                List<Dictionary<string, object>> result;
                string? beforeSnapshot;
                try
                {
                    beforeSnapshot = await _auditTrailService.GetRecordSnapshotAsync(
                        pendingOperation, pendingOperation.RecordId ?? string.Empty);
                    pendingOperation.UserEmail = email;
                    result = await _formOperationsService.ExecuteOperation(pendingOperation);
                    if (!OperationSucceeded(result))
                        throw new InvalidOperationException(GetOperationError(result));
                    if (pendingOperation.WorkflowMultiselectValues is not null)
                    {
                        foreach (var (columnName, selectedValues) in pendingOperation.WorkflowMultiselectValues)
                        {
                            await _checkBoxListService.InsertCheckBoxList(new CommonPayload
                            {
                                RecordId = Guid.Parse(pendingOperation.RecordId!),
                                FormCode = pendingOperation.FormCode,
                                CheckBoxListColumnName = columnName,
                                selectedItemList = string.Join(',', selectedValues)
                            });
                        }
                    }
                }
                catch
                {
                    await _repository.ReleasePendingOperationClaimAsync(decision.WorkflowRecordId);
                    throw;
                }

                try
                {
                    await _auditTrailService.RecordSuccessfulOperationAsync(
                        pendingOperation, result, "approval", beforeSnapshot,
                        actionOverride: pendingOperation.Action?.Equals("DELETE", StringComparison.OrdinalIgnoreCase) == true
                            ? "delete"
                            : null);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex,
                        "Approved form operation was applied but its audit event could not be saved for form {FormCode}, record {RecordId}.",
                        pendingOperation.FormCode, pendingOperation.RecordId);
                }
            }

            await _repository.DecideAsync(
                schema, email, decision, operationApplied: pendingOperation is not null);
        }

        public async Task<bool> HasEnabledWorkflowAsync(string formCode)
        {
            var (schema, _) = await GetCurrentUserAsync();
            return await _repository.HasEnabledWorkflowAsync(schema, formCode);
        }

        public async Task<bool> HasEnabledWorkflowForFormOwnerAsync(string formCode)
        {
            var owner = await _repository.ResolveFormOwnerAsync(formCode);
            return owner.HasValue && await _repository.HasEnabledWorkflowAsync(owner.Value.Schema, formCode);
        }

        public async Task<long?> QueueDeferredOperationAsync(FormOperation formOperation, string? previousJson)
        {
            ArgumentNullException.ThrowIfNull(formOperation);
            var (schema, email) = await GetCurrentUserAsync();
            formOperation.UserEmail = email;
            return await QueueDeferredOperationAsync(schema, email, email, formOperation, previousJson);
        }

        public async Task<long?> QueueDeferredOperationForFormOwnerAsync(
            FormOperation formOperation, string? previousJson)
        {
            ArgumentNullException.ThrowIfNull(formOperation);
            if (string.IsNullOrWhiteSpace(formOperation.FormCode))
                throw new ArgumentException("A valid form code is required.");
            var owner = await _repository.ResolveFormOwnerAsync(formOperation.FormCode);
            if (!owner.HasValue)
                return null;

            var starterEmail = string.IsNullOrWhiteSpace(formOperation.UserEmail)
                ? "External form submission"
                : formOperation.UserEmail;
            var originalUserEmail = formOperation.UserEmail;
            formOperation.UserEmail = owner.Value.Email;
            try
            {
                return await QueueDeferredOperationAsync(
                    owner.Value.Schema, owner.Value.Email, starterEmail, formOperation, previousJson);
            }
            finally
            {
                formOperation.UserEmail = originalUserEmail;
            }
        }

        private async Task<long?> QueueDeferredOperationAsync(
            string schema, string email, string starterEmail,
            FormOperation formOperation, string? previousJson)
        {
            var action = formOperation.Action?.Trim().ToUpperInvariant();
            if (action is not ("UPDATE" or "DELETE"))
                return null;

            if (string.IsNullOrWhiteSpace(formOperation.FormCode)
                || !Guid.TryParse(formOperation.RecordId, out var formRecordId))
                throw new ArgumentException("A valid form and record are required for an approval request.");

            var configuration = await _repository.GetConfigurationAsync(schema, formOperation.FormCode);
            if (configuration is null || !configuration.IsEnabled)
                return null;

            var startApproval = action == "UPDATE" && configuration.StartOnUpdate
                || action == "DELETE" && configuration.StartOnDelete;

            if (action == "UPDATE")
            {
                var oldValues = ReadFormValues(previousJson);
                var newValues = ReadFormValues(formOperation.JsonData);
                foreach (var trigger in configuration.FieldTriggers)
                {
                    oldValues.TryGetValue(trigger.FieldName, out var previousValue);
                    if (trigger.Action == "start_approval"
                        && newValues.TryGetValue(trigger.FieldName, out var currentValue)
                        && string.Equals(currentValue, trigger.WhenValue, StringComparison.Ordinal)
                        && !string.Equals(previousValue, currentValue, StringComparison.Ordinal))
                    {
                        startApproval = true;
                        break;
                    }
                }
            }

            if (!startApproval)
                return null;
            if (configuration.Stages.Count == 0)
                throw new InvalidOperationException($"Workflow for {formOperation.FormCode} is enabled but has no approval stages.");

            formOperation.FormCode = configuration.FormCode;
            formOperation.Action = action;
            if (action == "UPDATE")
            {
                if (!string.IsNullOrWhiteSpace(formOperation.FullJsonData))
                {
                    formOperation.WorkflowReviewData = formOperation.FullJsonData;
                }
                else
                {
                    var reviewValues = ReadFormValues(previousJson);
                    foreach (var (fieldName, value) in ReadFormValues(formOperation.JsonData))
                        reviewValues[fieldName] = value;
                    reviewValues.Remove("json_data");
                    reviewValues.Remove("full_json_data");
                    formOperation.WorkflowReviewData = JsonSerializer.Serialize(reviewValues, JsonOptions);
                }
            }
            return await _repository.StartWorkflowAsync(
                schema,
                formOperation.FormCode,
                formRecordId,
                action.ToLowerInvariant(),
                starterEmail,
                configuration.Stages,
                configuration.EscalationEmail,
                JsonSerializer.Serialize(formOperation, JsonOptions));
        }

        public async Task<long?> ProcessFormSaveAsync(
            string formCode,
            Guid formRecordId,
            string action,
            string? previousJson,
            string? changedJson)
        {
            var (schema, email) = await GetCurrentUserAsync();
            return await ProcessFormSaveAsync(schema, email, formCode, formRecordId, action, previousJson, changedJson);
        }

        public async Task ProcessFormSaveForFormOwnerAsync(
            string formCode,
            Guid formRecordId,
            string action,
            string? previousJson,
            string? changedJson)
        {
            var owner = await _repository.ResolveFormOwnerAsync(formCode);
            if (!owner.HasValue)
                return;
            await ProcessFormSaveAsync(
                owner.Value.Schema, "External form submission", formCode, formRecordId, action, previousJson, changedJson);
        }

        private async Task<long?> ProcessFormSaveAsync(
            string schema,
            string email,
            string formCode,
            Guid formRecordId,
            string action,
            string? previousJson,
            string? changedJson)
        {
            ValidateFormCode(formCode);
            var configuration = await _repository.GetConfigurationAsync(schema, formCode);
            if (configuration is null || !configuration.IsEnabled)
                return null;

            var oldValues = ReadFormValues(previousJson);
            var newValues = ReadFormValues(changedJson);
            var startApproval = (action.Equals("INSERT", StringComparison.OrdinalIgnoreCase) && configuration.StartOnInsert)
                || (action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase) && configuration.StartOnUpdate);
            startApproval |= action.Equals("DELETE", StringComparison.OrdinalIgnoreCase) && configuration.StartOnDelete;
            foreach (var trigger in configuration.FieldTriggers)
            {
                oldValues.TryGetValue(trigger.FieldName, out var previousValue);
                if (!newValues.TryGetValue(trigger.FieldName, out var currentValue)
                    || !string.Equals(currentValue, trigger.WhenValue, StringComparison.Ordinal)
                    || string.Equals(previousValue, currentValue, StringComparison.Ordinal))
                    continue;

                if (trigger.Action == "start_approval")
                    startApproval = true;
                else
                {
                    foreach (var recipient in trigger.NotifyEmails.Distinct(StringComparer.OrdinalIgnoreCase))
                    {
                        await _repository.InsertFieldNotificationAsync(recipient, formCode, formRecordId,
                            $"{formCode} record {formRecordId} matched the {trigger.FieldName} field rule.");
                    }
                }
            }

            if (startApproval)
            {
                if (configuration.Stages.Count == 0)
                    throw new InvalidOperationException($"Workflow for {formCode} is enabled but has no approval stages.");
                return await _repository.StartWorkflowAsync(
                    schema, formCode, formRecordId,
                    action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase) ? "update" : "create",
                    email, configuration.Stages, configuration.EscalationEmail);
            }
            return null;
        }

        public Task ProcessEscalationsAsync() => _repository.ProcessEscalationsAsync();

        private async Task<(string Schema, string Email)> GetCurrentUserAsync()
        {
            var email = _tokenService.GetUserEmail();
            if (string.IsNullOrWhiteSpace(email))
                throw new UnauthorizedAccessException("User email is missing from the authentication token.");
            var schema = await _repository.ResolveUserSchemaAsync(_tokenService.GetUserSchemaName(), email);
            if (string.IsNullOrWhiteSpace(schema))
                throw new UnauthorizedAccessException("User schema is missing from the authenticated account.");
            return (schema, email);
        }

        private static Dictionary<string, string?> ReadFormValues(string? json)
        {
            var values = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);
            if (string.IsNullOrWhiteSpace(json))
                return values;
            using var document = JsonDocument.Parse(json);
            if (document.RootElement.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in document.RootElement.EnumerateArray())
                {
                    if (item.ValueKind != JsonValueKind.Object)
                        continue;
                    if (item.TryGetProperty("key", out var key)
                        && item.TryGetProperty("value", out var value))
                    {
                        values[key.GetString() ?? string.Empty] = ValueAsString(value);
                        continue;
                    }
                    foreach (var property in item.EnumerateObject())
                        values[property.Name] = ValueAsString(property.Value);
                }
            }
            else if (document.RootElement.ValueKind == JsonValueKind.Object)
            {
                foreach (var property in document.RootElement.EnumerateObject())
                    values[property.Name] = ValueAsString(property.Value);
            }
            return values;
        }

        private static string? ValueAsString(JsonElement value) => value.ValueKind switch
        {
            JsonValueKind.Null or JsonValueKind.Undefined => null,
            JsonValueKind.String => value.GetString(),
            _ => value.ToString()
        };

        private static bool OperationSucceeded(List<Dictionary<string, object>> result)
        {
            return result.Count > 0
                && result[0].TryGetValue("apiData", out var apiData)
                && apiData is Dictionary<string, object> data
                && data.TryGetValue("Result", out var status)
                && string.Equals(status?.ToString(), "Success", StringComparison.OrdinalIgnoreCase);
        }

        private static string GetOperationError(List<Dictionary<string, object>> result)
        {
            return result.Count > 0
                && result[0].TryGetValue("apiData", out var apiData)
                && apiData is Dictionary<string, object> data
                && data.TryGetValue("ResultMessage", out var message)
                && !string.IsNullOrWhiteSpace(message?.ToString())
                    ? message.ToString()!
                    : "The approved form operation could not be applied.";
        }

        private static FormWorkflowConfiguration ValidateConfiguration(FormWorkflowConfiguration configuration)
        {
            ValidateFormCode(configuration.FormCode);
            var stages = configuration.Stages ?? new();
            var triggers = configuration.FieldTriggers ?? new();
            var escalationEmail = NormalizeEmail(configuration.EscalationEmail);
            var startsApproval = configuration.IsEnabled
                && (configuration.StartOnInsert
                    || configuration.StartOnUpdate
                    || configuration.StartOnDelete
                    || triggers.Any(trigger => trigger?.Action == "start_approval"));

            if (stages.Count > 20)
                throw new ArgumentException("A workflow can contain at most 20 stages.");
            if (startsApproval && stages.Count == 0)
                throw new ArgumentException("Add at least one approval step before turning on approvals.");

            var normalizedStages = new List<FormWorkflowStage>();
            foreach (var stage in stages)
            {
                if (stage is null)
                    throw new ArgumentException("Approval stage entries cannot be empty.");
                var name = stage.Name?.Trim() ?? string.Empty;
                if (name.Length is 0 or > 100)
                    throw new ArgumentException("Stage names must be between 1 and 100 characters.");
                if (stage.DueAfterHours is < 0 or > 8760)
                    throw new ArgumentException("Stage due time must be between 0 and 8760 hours.");
                var assigneeEmails = NormalizeEmails(stage.AssigneeEmails);
                if (startsApproval && assigneeEmails.Count == 0)
                    throw new ArgumentException($"Stage '{name}' needs at least one assignee.");
                normalizedStages.Add(stage with { Name = name, AssigneeEmails = assigneeEmails });
            }

            var normalizedTriggers = new List<FormWorkflowFieldTrigger>();
            foreach (var trigger in triggers)
            {
                if (trigger is null)
                    throw new ArgumentException("Field trigger entries cannot be empty.");
                var fieldName = trigger.FieldName?.Trim() ?? string.Empty;
                if (!FieldNamePattern.IsMatch(fieldName))
                    throw new ArgumentException("Field trigger names may only contain letters, numbers, and underscores.");
                if ((trigger.WhenValue?.Length ?? 0) > 500)
                    throw new ArgumentException("Field trigger values cannot exceed 500 characters.");
                var action = trigger.Action?.Trim().ToLowerInvariant() ?? string.Empty;
                if (action is not ("start_approval" or "notify"))
                    throw new ArgumentException("Field trigger action must be start_approval or notify.");
                var notifyEmails = NormalizeEmails(trigger.NotifyEmails);
                if (action == "notify" && notifyEmails.Count == 0)
                    throw new ArgumentException("Add at least one notification recipient for each notify rule.");
                normalizedTriggers.Add(trigger with
                {
                    FieldName = fieldName,
                    Action = action,
                    NotifyEmails = notifyEmails
                });
            }

            return configuration with
            {
                FormCode = configuration.FormCode.Trim(),
                Stages = normalizedStages,
                FieldTriggers = normalizedTriggers,
                EscalationEmail = escalationEmail
            };
        }

        private static List<string> NormalizeEmails(IEnumerable<string>? emails)
        {
            return (emails ?? Array.Empty<string>())
                .Select(NormalizeEmail)
                .Where(email => email is not null)
                .Select(email => email!)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
        }

        private static string? NormalizeEmail(string? email)
        {
            if (string.IsNullOrWhiteSpace(email))
                return null;
            var value = email.Trim();
            if (value.Length > 254 || !System.Net.Mail.MailAddress.TryCreate(value, out var parsed)
                || !string.Equals(parsed.Address, value, StringComparison.OrdinalIgnoreCase))
                throw new ArgumentException($"'{value}' is not a valid email address.");
            return value;
        }

        private static void ValidateFormCode(string formCode)
        {
            if (string.IsNullOrWhiteSpace(formCode) || formCode.Length > 100)
                throw new ArgumentException("A valid form code is required.");
        }
    }
}
