using LiveGenFormEngineServer.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

using LiveGenFormEngineServer.Services;
using System.Text.Json;



namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class FormOperationsController : ControllerBase
    {
        private readonly FormOperationsService _formOperationsService;
        private readonly RoleService _roleService;
        private readonly IFormWorkflowService _formWorkflowService;
        private readonly IFormAuditTrailService _auditTrailService;
        private readonly IHeaderTokenValidationService _tokenService;
        private readonly ILogger<FormOperationsController> _logger;

        public FormOperationsController(
            FormOperationsService formOperationsService,
            RoleService roleService,
            IFormWorkflowService formWorkflowService,
            IFormAuditTrailService auditTrailService,
            IHeaderTokenValidationService tokenService,
            ILogger<FormOperationsController> logger)
        {
            _formOperationsService = formOperationsService;
            _roleService = roleService;
            _formWorkflowService = formWorkflowService;
            _auditTrailService = auditTrailService;
            _tokenService = tokenService;
            _logger = logger;
        }

        /// <summary>
        /// Public endpoint for mobile form fill  no authentication required.
        /// Only INSERT, UPDATE and GETBYRECORDID actions are permitted.
        /// </summary>
        [AllowAnonymous]
        [Route("MobileExecuteOperation")]
        [HttpPost]
        public async Task<ActionResult> MobileExecuteOperation(FormOperation formOperation)
        {
            var allowedActions = new[] { "INSERT", "UPDATE", "GETBYRECORDID" };
            var action = (formOperation.Action ?? "").Trim().ToUpperInvariant();
            if (!Array.Exists(allowedActions, a => a == action))
                return BadRequest("Action not permitted on the public mobile endpoint.");

            try
            {
                var operationAction = (formOperation.Action ?? string.Empty).Trim();
                var beforeJson = operationAction.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                    && Guid.TryParse(formOperation.RecordId, out _)
                    ? await _auditTrailService.GetRecordSnapshotAsync(formOperation, formOperation.RecordId!)
                    : null;
                var hasWorkflow = !string.IsNullOrWhiteSpace(formOperation.FormCode)
                    && (operationAction.Equals("INSERT", StringComparison.OrdinalIgnoreCase)
                        || operationAction.Equals("UPDATE", StringComparison.OrdinalIgnoreCase))
                    && await _formWorkflowService.HasEnabledWorkflowForFormOwnerAsync(formOperation.FormCode);
                var previousJson = hasWorkflow && operationAction.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                    ? beforeJson
                    : null;

                if (operationAction.Equals("UPDATE", StringComparison.OrdinalIgnoreCase))
                {
                    var approvalNumber = await _formWorkflowService.QueueDeferredOperationForFormOwnerAsync(
                        formOperation, beforeJson);
                    if (approvalNumber.HasValue)
                    {
                        return Ok(CreatePendingApprovalResult(
                            operationAction, Guid.Parse(formOperation.RecordId!), approvalNumber.Value));
                    }
                }

                var result = await _formOperationsService.ExecuteOperation(formOperation);
                await _auditTrailService.RecordSuccessfulOperationAsync(
                    formOperation, result, "mobile", beforeJson);
                if (hasWorkflow)
                {
                    var recordId = operationAction.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                        ? formOperation.RecordId
                        : GetResultGuid(result);
                    if (Guid.TryParse(recordId, out var recordGuid))
                    {
                        await _formWorkflowService.ProcessFormSaveForFormOwnerAsync(
                            formOperation.FormCode!,
                            recordGuid,
                            operationAction,
                            previousJson,
                            formOperation.JsonData);
                    }
                }
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [Route("ExecuteOperation")]
        [HttpPost]
        public async Task<ActionResult> ExecuteOperation(FormOperation formOperation)        
        {
            try
            {
                if (!await _roleService.CanCurrentUserPerformAsync(formOperation.FormCode, formOperation.Action))
                    return Forbid();

                formOperation.UserEmail = _tokenService.GetUserEmail();
                var action = (formOperation.Action ?? string.Empty).Trim();
                string? beforeJson = null;
                if ((action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                    || action.Equals("DELETE", StringComparison.OrdinalIgnoreCase))
                    && Guid.TryParse(formOperation.RecordId, out _))
                {
                    beforeJson = await _auditTrailService.GetRecordSnapshotAsync(formOperation, formOperation.RecordId!);
                }
                var hasWorkflow = !string.IsNullOrWhiteSpace(formOperation.FormCode)
                    && (action.Equals("INSERT", StringComparison.OrdinalIgnoreCase)
                        || action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase))
                    && await _formWorkflowService.HasEnabledWorkflowAsync(formOperation.FormCode);
                var previousJson = hasWorkflow && action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                    ? beforeJson
                    : null;

                if (action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                    || action.Equals("DELETE", StringComparison.OrdinalIgnoreCase))
                {
                    var approvalNumber = await _formWorkflowService.QueueDeferredOperationAsync(
                        formOperation, beforeJson);
                    if (approvalNumber.HasValue)
                    {
                        return Ok(CreatePendingApprovalResult(
                            action, Guid.Parse(formOperation.RecordId!), approvalNumber.Value));
                    }
                }

                var result = await _formOperationsService.ExecuteOperation(formOperation);
                if (action.Equals("DELETE", StringComparison.OrdinalIgnoreCase))
                {
                    await TryRecordDeleteAuditAsync(formOperation, result, beforeJson);
                }
                else
                {
                    await TryRecordAuditAsync(formOperation, result, "web", beforeJson);
                }
                if (hasWorkflow)
                {
                    var recordId = action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                        ? formOperation.RecordId
                        : GetResultGuid(result);
                    if (Guid.TryParse(recordId, out var recordGuid))
                    {
                        var approvalNumber = await _formWorkflowService.ProcessFormSaveAsync(
                            formOperation.FormCode!,
                            recordGuid,
                            action,
                            previousJson,
                            formOperation.JsonData);
                        AddApprovalNumber(result, approvalNumber);
                    }
                }
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized();
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        private static string? GetResultGuid(List<Dictionary<string, object>> result)
        {
            if (result.Count == 0
                || !result[0].TryGetValue("apiData", out var apiData)
                || apiData is not Dictionary<string, object> data
                || !data.TryGetValue("Result", out var status)
                || !string.Equals(status?.ToString(), "Success", StringComparison.OrdinalIgnoreCase)
                || !data.TryGetValue("ResultGuid", out var resultGuid))
                return null;
            return resultGuid?.ToString();
        }

        private static IReadOnlyList<Guid> GetDeletedRecordIds(object result)
        {
            if (result is not List<Dictionary<string, object>> rows
                || rows.Count == 0
                || !rows[0].TryGetValue("deletedRecordIds", out var value)
                || value is not System.Collections.IEnumerable ids)
                return Array.Empty<Guid>();

            var parsedIds = new List<Guid>();
            foreach (var id in ids)
            {
                if (Guid.TryParse(id?.ToString(), out var parsed))
                    parsedIds.Add(parsed);
            }

            return parsedIds;
        }

        private static string? GetResultGuidFromLinkResult(object? result)
        {
            if (result is null)
                return null;
            var root = JsonSerializer.SerializeToElement(result);
            if (!TryGetPropertyIgnoreCase(root, "OriginalData", out var originalData)
                || originalData.ValueKind != JsonValueKind.Array
                || originalData.GetArrayLength() == 0
                || !TryGetPropertyIgnoreCase(originalData[0], "apiData", out var apiData)
                || !TryGetPropertyIgnoreCase(apiData, "Result", out var status)
                || !string.Equals(status.ToString(), "Success", StringComparison.OrdinalIgnoreCase)
                || !TryGetPropertyIgnoreCase(apiData, "ResultGuid", out var resultGuid))
                return null;
            return resultGuid.ToString();
        }

        private static bool TryGetPropertyIgnoreCase(JsonElement element, string propertyName, out JsonElement value)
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

        [Route("UpdateFieldData")]
        [HttpPost]
        public async Task<ActionResult> UpdateFieldData(FormOperation formOperation)
        {
            try
            {
                var result = await _formOperationsService.UpdateFieldData(formOperation);
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [Route("LoadDropDownValues")]
        [HttpPost]
        public async Task<IActionResult> LoadDropDownValues(LoadDropdown loadDropdown)
        {
            try
            {
                var result = await _formOperationsService.LoadDropDownValues(loadDropdown);
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }



        [Route("LoadDropDownValuesForMobile")]
        [HttpPost]
        public async Task<IActionResult> LoadDropDownValuesForMobile(LoadDropdown loadDropdown)
        {
            try
            {
                var result = await _formOperationsService.LoadDropDownValuesForMobile(loadDropdown);
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [Route("GetTableColumnsNameForMobileOnEditList/{tableName}")]
        [HttpGet]
        public async Task<IActionResult> GetTableColumnsNameForMobileOnEditList(string tableName)
        {
            try
            {
                var result = await _formOperationsService.GetTableColumnsNameForMobileOnEditList(tableName);
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }


        [Route("ListOFAllFormsForMobile")]
        [HttpGet]
        public async Task<ActionResult<List<FormNames>>> ListOFAllFormsForMobile()
        {
            try
            {
                var result = await _formOperationsService.ListOFAllFormsForMobile();
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }


        [Route("GetReportData")]
        [HttpPost]
        public async Task<ActionResult<List<Dictionary<string, object>>>> GetReportData(FormOperation formOperation)
        {
            try
            {
                var result = await _formOperationsService.GetReportData(formOperation);
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [AllowAnonymous]
        [Route("ExecuteOperationByLink")]
        [HttpPost]
        public async Task<IActionResult> ExecuteOperationByLink([FromBody] FormOperation formOperation)
        {
            try
            {
                var action = (formOperation.Action ?? string.Empty).Trim();
                var beforeJson = (action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                    || action.Equals("DELETE", StringComparison.OrdinalIgnoreCase))
                    && Guid.TryParse(formOperation.RecordId, out _)
                    ? await _auditTrailService.GetRecordSnapshotAsync(formOperation, formOperation.RecordId!, byLink: true)
                    : null;
                var hasWorkflow = !string.IsNullOrWhiteSpace(formOperation.FormCode)
                    && (action.Equals("INSERT", StringComparison.OrdinalIgnoreCase)
                        || action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase))
                    && await _formWorkflowService.HasEnabledWorkflowForFormOwnerAsync(formOperation.FormCode);
                var previousJson = hasWorkflow && action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                    ? beforeJson
                    : null;

                if (action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                    || action.Equals("DELETE", StringComparison.OrdinalIgnoreCase))
                {
                    var approvalNumber = await _formWorkflowService.QueueDeferredOperationForFormOwnerAsync(
                        formOperation, beforeJson);
                    if (approvalNumber.HasValue)
                    {
                        return Ok(CreatePendingApprovalResult(
                            action, Guid.Parse(formOperation.RecordId!), approvalNumber.Value));
                    }
                }

                var result = await _formOperationsService.ExecuteOperationByLink(formOperation);
                await _auditTrailService.RecordSuccessfulOperationAsync(
                    formOperation, result, "public-link", beforeJson, byLink: true);
                if (hasWorkflow)
                {
                    var recordId = action.Equals("UPDATE", StringComparison.OrdinalIgnoreCase)
                        ? formOperation.RecordId
                        : GetResultGuidFromLinkResult(result);
                    if (Guid.TryParse(recordId, out var recordGuid))
                    {
                        await _formWorkflowService.ProcessFormSaveForFormOwnerAsync(
                            formOperation.FormCode!,
                            recordGuid,
                            action,
                            previousJson,
                            formOperation.JsonData);
                    }
                }
                return Ok(result);

            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        [Route("DeleteMultipleRecords")]
        [HttpPost]
        public async Task<IActionResult> DeleteMultipleRecords([FromBody] FormOperation formOperation)
        {
            try
            {
                if (!await _roleService.CanCurrentUserPerformAsync(formOperation.FormCode, "DELETE"))
                    return Forbid();

                formOperation.UserEmail = _tokenService.GetUserEmail();
                var action = (formOperation.Action ?? string.Empty).Trim();
                var beforeSnapshots = new Dictionary<Guid, string?>();
                var recordIds = (formOperation.RecordId ?? string.Empty)
                    .Split(',', StringSplitOptions.RemoveEmptyEntries)
                    .Select(value => Guid.TryParse(value.Trim(), out var parsed) ? parsed : Guid.Empty)
                    .Where(id => id != Guid.Empty)
                    .Distinct()
                    .ToList();
                var approvalNumbers = new List<long>();
                foreach (var id in recordIds)
                {
                    beforeSnapshots[id] = await _auditTrailService.GetRecordSnapshotAsync(formOperation, id.ToString());
                    var operation = new FormOperation
                    {
                        TableName = formOperation.TableName,
                        Action = action,
                        RecordId = id.ToString(),
                        FormCode = formOperation.FormCode,
                        UserEmail = formOperation.UserEmail
                    };
                    var approvalNumber = await _formWorkflowService.QueueDeferredOperationAsync(
                        operation, beforeSnapshots[id]);
                    if (approvalNumber.HasValue)
                        approvalNumbers.Add(approvalNumber.Value);
                }

                if (approvalNumbers.Count == recordIds.Count && approvalNumbers.Count > 0)
                {
                    return Ok(new List<Dictionary<string, object>>
                    {
                        new()
                        {
                            ["totalRowCount"] = recordIds.Count,
                            ["apiData"] = new Dictionary<string, object>
                            {
                                ["Result"] = "Success",
                                ["ResultMessage"] = $"{recordIds.Count} deletion request(s) submitted for approval.",
                                ["ApprovalPending"] = true
                            }
                        }
                    });
                }

                if (approvalNumbers.Count > 0)
                {
                    return Conflict(new
                    {
                        message = "Only some selected records were submitted for approval. Refresh the grid and review the pending requests before retrying."
                    });
                }

                var result = await _formOperationsService.DeleteMultipleRecords(formOperation);
                var deletedIds = GetDeletedRecordIds(result);
                foreach (var id in deletedIds)
                {
                    beforeSnapshots.TryGetValue(id, out var beforeSnapshot);
                    await TryRecordDeleteAuditAsync(
                        formOperation, result, beforeSnapshot, recordIdOverride: id);
                }
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        private async Task TryRecordDeleteAuditAsync(
            FormOperation operation,
            object? result,
            string? beforeSnapshot,
            Guid? recordIdOverride = null)
        {
            try
            {
                await _auditTrailService.RecordSuccessfulOperationAsync(
                    operation, result, "web", beforeSnapshot,
                    recordIdOverride: recordIdOverride, actionOverride: "delete");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Record deletion succeeded but its audit event could not be saved for form {FormCode}, record {RecordId}.",
                    operation.FormCode, recordIdOverride?.ToString() ?? operation.RecordId);
            }
        }

        private async Task TryRecordAuditAsync(
            FormOperation operation,
            object? result,
            string source,
            string? beforeSnapshot)
        {
            try
            {
                await _auditTrailService.RecordSuccessfulOperationAsync(
                    operation, result, source, beforeSnapshot);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Form operation {Action} succeeded but its audit event could not be saved for form {FormCode}, record {RecordId}.",
                    operation.Action, operation.FormCode, operation.RecordId);
            }
        }

        private static void AddApprovalNumber(
            List<Dictionary<string, object>> result,
            long? approvalNumber)
        {
            if (!approvalNumber.HasValue
                || result.Count == 0
                || !result[0].TryGetValue("apiData", out var apiData)
                || apiData is not Dictionary<string, object> data)
                return;

            data["ApprovalNumber"] = approvalNumber.Value;
        }

        private static List<Dictionary<string, object>> CreatePendingApprovalResult(
            string action, Guid formRecordId, long approvalNumber)
        {
            var requestType = action.Equals("DELETE", StringComparison.OrdinalIgnoreCase)
                ? "deletion"
                : "update";
            return new List<Dictionary<string, object>>
            {
                new()
                {
                    ["totalRowCount"] = 1,
                    ["apiData"] = new Dictionary<string, object>
                    {
                        ["Result"] = "Success",
                        ["ResultMessage"] = $"Record {requestType} request submitted for approval.",
                        ["ResultGuid"] = formRecordId,
                        ["ApprovalNumber"] = approvalNumber,
                        ["ApprovalPending"] = true
                    }
                }
            };
        }
    }
}

//  DataColumn demo
//{
//  "tableName": "Employees",
//  "action": "Update",
//  "recordId": "1002",
//  "formOperation": "Update",  // Added formOperation field
//  "jsonData": "{\"name\": \"Dnyanada\", \"age\": 5, \"department\": \"CEO\"}"  // jsonData as a string
//}
