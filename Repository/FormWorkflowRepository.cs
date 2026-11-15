using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using Npgsql;
using NpgsqlTypes;
using System.Text.Json;

namespace LiveGenFormEngineServer.Repository
{
    public sealed class FormWorkflowRepository
    {
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
        private readonly string _connectionString;

        public FormWorkflowRepository(SqlConnectionService sqlConnectionService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
        }

        public async Task<string> ResolveUserSchemaAsync(string? schema, string email)
        {
            if (!string.IsNullOrWhiteSpace(schema))
                return schema;

            const string sql = @"
                SELECT user_schema_name
                FROM livegen.user_registration
                WHERE lower(email) = lower(@email) AND is_delete = false
                ORDER BY id DESC
                LIMIT 1;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@email", email);
            var value = await command.ExecuteScalarAsync();
            return value?.ToString() ?? string.Empty;
        }

        public async Task<(string Schema, string Email)?> ResolveFormOwnerAsync(string formCode)
        {
            const string sql = @"
                SELECT u.user_schema_name, u.email
                FROM livegen.form_css f
                JOIN livegen.user_registration u
                  ON lower(trim(u.email)) = lower(trim(f.created_by))
                WHERE f.form_code = @formCode
                  AND f.is_active = true
                  AND coalesce(f.is_delete, false) = false
                  AND coalesce(u.is_delete, false) = false
                  AND coalesce(u.user_schema_name, '') <> ''
                ORDER BY u.id DESC
                LIMIT 1;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@formCode", formCode);
            await using var reader = await command.ExecuteReaderAsync();
            return await reader.ReadAsync()
                ? (reader.GetString(0), reader.GetString(1))
                : null;
        }

        public async Task<FormWorkflowConfiguration?> GetConfigurationAsync(string schema, string formCode)
        {
            const string sql = @"
                SELECT form_code, is_enabled, start_on_insert, start_on_update, start_on_delete,
                       stages, field_triggers, escalation_email
                FROM livegen.form_workflow_definitions
                WHERE lower(trim(user_schema_name)) = lower(trim(@schema))
                  AND lower(trim(form_code)) = lower(trim(@formCode))
                  AND is_delete = false
                ORDER BY updated_date DESC NULLS LAST
                LIMIT 1;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@schema", schema);
            command.Parameters.AddWithValue("@formCode", formCode);
            await using var reader = await command.ExecuteReaderAsync();
            if (!await reader.ReadAsync())
                return null;

            return new FormWorkflowConfiguration
            {
                FormCode = reader.GetString(0),
                IsEnabled = reader.GetBoolean(1),
                StartOnInsert = reader.GetBoolean(2),
                StartOnUpdate = reader.GetBoolean(3),
                StartOnDelete = reader.GetBoolean(4),
                Stages = JsonSerializer.Deserialize<List<FormWorkflowStage>>(reader.GetString(5), JsonOptions) ?? new(),
                FieldTriggers = JsonSerializer.Deserialize<List<FormWorkflowFieldTrigger>>(reader.GetString(6), JsonOptions) ?? new(),
                EscalationEmail = reader.IsDBNull(7) ? null : reader.GetString(7)
            };
        }

        public async Task SaveConfigurationAsync(string schema, string email, FormWorkflowConfiguration configuration)
        {
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var transaction = await connection.BeginTransactionAsync();

            const string formExistsSql = @"
                SELECT EXISTS (
                    SELECT 1
                    FROM livegen.form_css f
                    WHERE f.form_code = @formCode
                      AND f.is_active = true
                      AND coalesce(f.is_delete, false) = false
                      AND EXISTS (
                          SELECT 1
                          FROM livegen.user_registration u
                          WHERE lower(trim(u.email)) = lower(trim(f.created_by))
                            AND lower(trim(u.user_schema_name)) = lower(trim(@schema))
                            AND coalesce(u.is_delete, false) = false
                      )
                );";
            await using (var formCommand = new NpgsqlCommand(formExistsSql, connection, transaction))
            {
                formCommand.Parameters.AddWithValue("@formCode", configuration.FormCode);
                formCommand.Parameters.AddWithValue("@schema", schema);
                if (!Convert.ToBoolean(await formCommand.ExecuteScalarAsync()))
                    throw new ArgumentException("The selected form is not available in your account.");
            }

            var assignedEmails = configuration.Stages
                .SelectMany(stage => stage.AssigneeEmails)
                .Concat(configuration.FieldTriggers.SelectMany(trigger => trigger.NotifyEmails))
                .Append(configuration.EscalationEmail ?? string.Empty)
                .Where(value => !string.IsNullOrWhiteSpace(value))
                .Select(value => value.Trim().ToLowerInvariant())
                .Distinct()
                .ToArray();

            if (assignedEmails.Length > 0)
            {
                const string emailsExistSql = @"
                    SELECT COUNT(DISTINCT lower(u.email))
                    FROM livegen.user_registration u
                    WHERE lower(u.email) = ANY(@emails)
                      AND lower(u.user_schema_name) = lower(@schema)
                      AND coalesce(u.is_delete, false) = false;";
                await using var usersCommand = new NpgsqlCommand(emailsExistSql, connection, transaction);
                usersCommand.Parameters.AddWithValue("@emails", assignedEmails);
                usersCommand.Parameters.AddWithValue("@schema", schema);
                if (Convert.ToInt32(await usersCommand.ExecuteScalarAsync()) != assignedEmails.Length)
                    throw new ArgumentException("All assignees, notification recipients, and escalation contacts must be active users in your account.");
            }

            const string saveSql = @"
                INSERT INTO livegen.form_workflow_definitions
                    (user_schema_name, form_code, is_enabled, start_on_insert, start_on_update, start_on_delete, stages, field_triggers,
                     escalation_email, created_by, updated_by, updated_date, is_delete)
                VALUES
                    (@schema, @formCode, @enabled, @startOnInsert, @startOnUpdate, @startOnDelete, @stages::jsonb, @triggers::jsonb,
                     @escalationEmail, @email, @email, NOW(), false)
                ON CONFLICT (user_schema_name, form_code)
                DO UPDATE SET
                    is_enabled = EXCLUDED.is_enabled,
                    start_on_insert = EXCLUDED.start_on_insert,
                    start_on_update = EXCLUDED.start_on_update,
                    start_on_delete = EXCLUDED.start_on_delete,
                    stages = EXCLUDED.stages,
                    field_triggers = EXCLUDED.field_triggers,
                    escalation_email = EXCLUDED.escalation_email,
                    updated_by = EXCLUDED.updated_by,
                    updated_date = NOW(),
                    is_delete = false;";
            await using (var saveCommand = new NpgsqlCommand(saveSql, connection, transaction))
            {
                saveCommand.Parameters.AddWithValue("@schema", schema);
                saveCommand.Parameters.AddWithValue("@formCode", configuration.FormCode);
                saveCommand.Parameters.AddWithValue("@enabled", configuration.IsEnabled);
                saveCommand.Parameters.AddWithValue("@startOnInsert", configuration.StartOnInsert);
                saveCommand.Parameters.AddWithValue("@startOnUpdate", configuration.StartOnUpdate);
                saveCommand.Parameters.AddWithValue("@startOnDelete", configuration.StartOnDelete);
                saveCommand.Parameters.AddWithValue("@stages", JsonSerializer.Serialize(configuration.Stages, JsonOptions));
                saveCommand.Parameters.AddWithValue("@triggers", JsonSerializer.Serialize(configuration.FieldTriggers, JsonOptions));
                saveCommand.Parameters.AddWithValue("@escalationEmail", (object?)configuration.EscalationEmail ?? DBNull.Value);
                saveCommand.Parameters.AddWithValue("@email", email);
                await saveCommand.ExecuteNonQueryAsync();
            }

            await transaction.CommitAsync();
        }

        public async Task<bool> HasEnabledWorkflowAsync(string schema, string formCode)
        {
            const string sql = @"
                SELECT EXISTS (
                    SELECT 1 FROM livegen.form_workflow_definitions
                    WHERE lower(trim(user_schema_name)) = lower(trim(@schema))
                      AND lower(trim(form_code)) = lower(trim(@formCode))
                      AND is_enabled = true AND is_delete = false
                    LIMIT 1
                );";
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@schema", schema);
            command.Parameters.AddWithValue("@formCode", formCode);
            return Convert.ToBoolean(await command.ExecuteScalarAsync());
        }

        public async Task<long?> StartWorkflowAsync(
            string schema,
            string formCode,
            Guid formRecordId,
            string requestType,
            string starterEmail,
            IReadOnlyList<FormWorkflowStage> stages,
            string? escalationEmail,
            string? operationData = null)
        {
            const string sql = @"
                INSERT INTO livegen.form_workflow_instances
                    (user_schema_name, form_code, form_record_id, request_type, status, current_stage, stage_name,
                     current_assignees, stages_snapshot, escalation_email_snapshot, due_at, started_by, operation_data)
                VALUES
                    (@schema, @formCode, @formRecordId, @requestType, 'pending', 0, @stageName,
                     @assignees, @stages::jsonb, @escalationEmail,
                     CASE WHEN @dueHours > 0 THEN NOW() + make_interval(hours => @dueHours) END, @starterEmail,
                     @operationData::jsonb)
                ON CONFLICT (user_schema_name, form_code, form_record_id) WHERE status = 'pending'
                DO NOTHING
                RETURNING record_id, id;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var transaction = await connection.BeginTransactionAsync();
            Guid? instanceId = null;
            long? approvalNumber = null;
            await using (var command = new NpgsqlCommand(sql, connection, transaction))
            {
                command.Parameters.AddWithValue("@schema", schema);
                command.Parameters.AddWithValue("@formCode", formCode);
                command.Parameters.AddWithValue("@formRecordId", formRecordId);
                command.Parameters.AddWithValue("@requestType", requestType);
                command.Parameters.AddWithValue("@stageName", stages[0].Name);
                command.Parameters.AddWithValue("@assignees", stages[0].AssigneeEmails.ToArray());
                command.Parameters.AddWithValue("@stages", JsonSerializer.Serialize(stages, JsonOptions));
                command.Parameters.AddWithValue("@escalationEmail", (object?)escalationEmail ?? DBNull.Value);
                command.Parameters.AddWithValue("@dueHours", stages[0].DueAfterHours);
                command.Parameters.AddWithValue("@starterEmail", starterEmail);
                command.Parameters.AddWithValue("@operationData", (object?)operationData ?? DBNull.Value);
                await using var reader = await command.ExecuteReaderAsync();
                if (await reader.ReadAsync())
                {
                    instanceId = reader.GetGuid(0);
                    approvalNumber = reader.GetInt64(1);
                }
            }

            if (instanceId.HasValue)
            {
                foreach (var assignee in stages[0].AssigneeEmails.Distinct(StringComparer.OrdinalIgnoreCase))
                    await InsertNotificationAsync(connection, transaction, assignee, "workflow_approval",
                        "Approval required", $"{formCode}: {stages[0].Name} is waiting for your approval.", formCode,
                        formRecordId.ToString());
                await using var actionCommand = new NpgsqlCommand(@"
                    INSERT INTO livegen.form_workflow_actions
                        (workflow_instance_id, stage_number, actor_email, action)
                    VALUES (@instanceId, @stageNumber, @email, 'started');", connection, transaction);
                actionCommand.Parameters.AddWithValue("@instanceId", instanceId.Value);
                actionCommand.Parameters.AddWithValue("@stageNumber", 0);
                actionCommand.Parameters.AddWithValue("@email", starterEmail);
                await actionCommand.ExecuteNonQueryAsync();
            }
            else
            {
                const string existingSql = @"
                    SELECT record_id, id
                    FROM livegen.form_workflow_instances
                    WHERE user_schema_name = @schema
                      AND form_code = @formCode
                      AND form_record_id = @formRecordId
                      AND status = 'pending'
                    FOR UPDATE;";
                await using (var existingCommand = new NpgsqlCommand(existingSql, connection, transaction))
                {
                    existingCommand.Parameters.AddWithValue("@schema", schema);
                    existingCommand.Parameters.AddWithValue("@formCode", formCode);
                    existingCommand.Parameters.AddWithValue("@formRecordId", formRecordId);
                    await using var reader = await existingCommand.ExecuteReaderAsync();
                    if (await reader.ReadAsync())
                    {
                        instanceId = reader.GetGuid(0);
                        approvalNumber = reader.GetInt64(1);
                    }
                }

                if (instanceId.HasValue)
                {
                    await using var updateCommand = new NpgsqlCommand(@"
                        UPDATE livegen.form_workflow_instances
                        SET request_type = @requestType,
                            operation_data = COALESCE(@operationData::jsonb, operation_data),
                            updated_date = NOW()
                        WHERE record_id = @instanceId;", connection, transaction);
                    updateCommand.Parameters.AddWithValue("@requestType", requestType);
                    updateCommand.Parameters.AddWithValue("@operationData", (object?)operationData ?? DBNull.Value);
                    updateCommand.Parameters.AddWithValue("@instanceId", instanceId.Value);
                    await updateCommand.ExecuteNonQueryAsync();
                }
            }

            await transaction.CommitAsync();
            return approvalNumber;
        }

        public async Task<List<Dictionary<string, object?>>> GetMyApprovalsAsync(string schema, string email)
        {
            const string sql = @"
                SELECT i.record_id, i.id, i.form_code, i.form_record_id, i.request_type, i.stage_name, i.current_stage,
                       i.due_at, i.started_by, i.created_date
                FROM livegen.form_workflow_instances i
                WHERE i.user_schema_name = @schema AND i.status = 'pending'
                  AND EXISTS (
                      SELECT 1
                      FROM unnest(i.current_assignees) AS assignee(email)
                      WHERE lower(assignee.email) = lower(@email)
                  )
                ORDER BY i.due_at NULLS LAST, i.created_date;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@schema", schema);
            command.Parameters.AddWithValue("@email", email);
            await using var reader = await command.ExecuteReaderAsync();
            var rows = new List<Dictionary<string, object?>>();
            while (await reader.ReadAsync())
            {
                rows.Add(new Dictionary<string, object?>
                {
                    ["workflowRecordId"] = reader.GetGuid(0),
                    ["approvalNumber"] = reader.GetInt64(1),
                    ["formCode"] = reader.GetString(2),
                    ["formRecordId"] = reader.GetGuid(3),
                    ["requestType"] = reader.IsDBNull(4) ? null : reader.GetString(4),
                    ["stageName"] = reader.GetString(5),
                    ["stageNumber"] = reader.GetInt32(6),
                    ["dueAt"] = reader.IsDBNull(7) ? null : reader.GetDateTime(7),
                    ["startedBy"] = reader.GetString(8),
                    ["createdDate"] = reader.GetDateTime(9)
                });
            }
            return rows;
        }

        public async Task<List<Dictionary<string, object?>>> GetFormRecordStatusesAsync(
            string schema, string formCode, IReadOnlyCollection<Guid> formRecordIds)
        {
            const string sql = @"
                SELECT latest.form_record_id, latest.status, latest.stage_name,
                       attempts.total, attempts.approved, attempts.rejected
                FROM unnest(@formRecordIds::uuid[]) AS requested(form_record_id)
                CROSS JOIN LATERAL (
                    SELECT instance.form_record_id, instance.status, instance.stage_name
                    FROM livegen.form_workflow_instances instance
                    WHERE instance.user_schema_name = @schema
                      AND instance.form_code = @formCode
                      AND instance.form_record_id = requested.form_record_id
                    ORDER BY instance.created_date DESC
                    LIMIT 1
                ) latest
                CROSS JOIN LATERAL (
                    SELECT COUNT(*) AS total,
                           COUNT(*) FILTER (WHERE instance.status = 'approved') AS approved,
                           COUNT(*) FILTER (WHERE instance.status = 'rejected') AS rejected
                    FROM livegen.form_workflow_instances instance
                    WHERE instance.user_schema_name = @schema
                      AND instance.form_code = @formCode
                      AND instance.form_record_id = requested.form_record_id
                ) attempts;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@schema", schema);
            command.Parameters.AddWithValue("@formCode", formCode);
            command.Parameters.Add("@formRecordIds", NpgsqlDbType.Array | NpgsqlDbType.Uuid)
                .Value = formRecordIds.ToArray();

            await using var reader = await command.ExecuteReaderAsync();
            var rows = new List<Dictionary<string, object?>>();
            while (await reader.ReadAsync())
            {
                rows.Add(new Dictionary<string, object?>
                {
                    ["formRecordId"] = reader.GetGuid(0),
                    ["status"] = reader.GetString(1),
                    ["stageName"] = reader.GetString(2),
                    ["attemptCount"] = reader.GetInt64(3),
                    ["approvedCount"] = reader.GetInt64(4),
                    ["rejectedCount"] = reader.GetInt64(5)
                });
            }

            return rows;
        }

        public async Task<List<Dictionary<string, object?>>> GetFormRecordWorkflowHistoryAsync(
            string schema, string formCode, Guid formRecordId)
        {
            const string sql = @"
                SELECT i.record_id, i.status, i.stage_name, i.created_date,
                       a.stage_number, a.action, a.actor_email, a.comments, a.created_date
                FROM livegen.form_workflow_instances i
                LEFT JOIN livegen.form_workflow_actions a
                  ON a.workflow_instance_id = i.record_id
                WHERE i.user_schema_name = @schema
                  AND i.form_code = @formCode
                  AND i.form_record_id = @formRecordId
                ORDER BY i.created_date, a.created_date NULLS FIRST, a.id;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@schema", schema);
            command.Parameters.AddWithValue("@formCode", formCode);
            command.Parameters.AddWithValue("@formRecordId", formRecordId);

            await using var reader = await command.ExecuteReaderAsync();
            var rows = new List<Dictionary<string, object?>>();
            while (await reader.ReadAsync())
            {
                rows.Add(new Dictionary<string, object?>
                {
                    ["workflowRecordId"] = reader.GetGuid(0),
                    ["status"] = reader.GetString(1),
                    ["stageName"] = reader.GetString(2),
                    ["startedAt"] = reader.GetDateTime(3),
                    ["stageNumber"] = reader.IsDBNull(4) ? null : reader.GetInt32(4),
                    ["action"] = reader.IsDBNull(5) ? null : reader.GetString(5),
                    ["actorEmail"] = reader.IsDBNull(6) ? null : reader.GetString(6),
                    ["comments"] = reader.IsDBNull(7) ? null : reader.GetString(7),
                    ["actionAt"] = reader.IsDBNull(8) ? null : reader.GetDateTime(8)
                });
            }

            return rows;
        }

        public async Task<(string FormCode, Guid FormRecordId, string? RequestType, string? OperationData)?> GetAssignedApprovalAsync(
            string schema,
            string email,
            Guid workflowRecordId)
        {
            const string sql = @"
                SELECT i.form_code, i.form_record_id, i.request_type, i.operation_data::text
                FROM livegen.form_workflow_instances i
                WHERE i.record_id = @recordId
                  AND i.user_schema_name = @schema
                  AND i.status = 'pending'
                  AND EXISTS (
                      SELECT 1
                      FROM unnest(i.current_assignees) AS assignee(email)
                      WHERE lower(assignee.email) = lower(@email)
                  );";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@recordId", workflowRecordId);
            command.Parameters.AddWithValue("@schema", schema);
            command.Parameters.AddWithValue("@email", email);
            await using var reader = await command.ExecuteReaderAsync();
            return await reader.ReadAsync()
                ? (reader.GetString(0), reader.GetGuid(1),
                    reader.IsDBNull(2) ? null : reader.GetString(2),
                    reader.IsDBNull(3) ? null : reader.GetString(3))
                : null;
        }

        public async Task<FormOperation?> ClaimPendingOperationForFinalApprovalAsync(
            string schema, string email, Guid workflowRecordId)
        {
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var transaction = await connection.BeginTransactionAsync();

            string? operationData;
            bool operationInProgress;
            int currentStage;
            string[] assignees;
            List<FormWorkflowStage> stages;
            const string selectSql = @"
                SELECT i.operation_data::text, i.operation_in_progress, i.current_stage,
                       i.current_assignees, i.stages_snapshot
                FROM livegen.form_workflow_instances i
                WHERE i.record_id = @recordId AND i.user_schema_name = @schema AND i.status = 'pending'
                FOR UPDATE OF i;";
            await using (var command = new NpgsqlCommand(selectSql, connection, transaction))
            {
                command.Parameters.AddWithValue("@recordId", workflowRecordId);
                command.Parameters.AddWithValue("@schema", schema);
                await using var reader = await command.ExecuteReaderAsync();
                if (!await reader.ReadAsync())
                    throw new ArgumentException("This approval is no longer pending.");
                operationData = reader.IsDBNull(0) ? null : reader.GetString(0);
                operationInProgress = reader.GetBoolean(1);
                currentStage = reader.GetInt32(2);
                assignees = reader.GetFieldValue<string[]>(3);
                stages = JsonSerializer.Deserialize<List<FormWorkflowStage>>(reader.GetString(4), JsonOptions) ?? new();
            }

            if (!assignees.Contains(email, StringComparer.OrdinalIgnoreCase))
                throw new UnauthorizedAccessException("You are not assigned to this approval.");
            if (string.IsNullOrWhiteSpace(operationData) || currentStage + 1 < stages.Count)
            {
                await transaction.CommitAsync();
                return null;
            }
            if (operationInProgress)
                throw new InvalidOperationException("This approved operation is already being applied.");

            await using (var updateCommand = new NpgsqlCommand(@"
                UPDATE livegen.form_workflow_instances
                SET operation_in_progress = true, updated_date = NOW()
                WHERE record_id = @recordId;", connection, transaction))
            {
                updateCommand.Parameters.AddWithValue("@recordId", workflowRecordId);
                await updateCommand.ExecuteNonQueryAsync();
            }

            await transaction.CommitAsync();
            return JsonSerializer.Deserialize<FormOperation>(operationData, JsonOptions)
                ?? throw new InvalidOperationException("The pending form operation could not be read.");
        }

        public async Task DecideAsync(
            string schema, string email, FormWorkflowDecision decision, bool operationApplied = false)
        {
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var transaction = await connection.BeginTransactionAsync();

            const string lockSql = @"
                SELECT i.form_code, i.form_record_id, i.current_stage, i.current_assignees,
                       i.stages_snapshot, i.operation_in_progress
                FROM livegen.form_workflow_instances i
                WHERE i.record_id = @recordId AND i.user_schema_name = @schema AND i.status = 'pending'
                FOR UPDATE OF i;";
            string formCode;
            Guid formRecordId;
            int stageNumber;
            string[] assignees;
            List<FormWorkflowStage> stages;
            bool operationInProgress;
            await using (var command = new NpgsqlCommand(lockSql, connection, transaction))
            {
                command.Parameters.AddWithValue("@recordId", decision.WorkflowRecordId);
                command.Parameters.AddWithValue("@schema", schema);
                await using var reader = await command.ExecuteReaderAsync();
                if (!await reader.ReadAsync())
                    throw new ArgumentException("This approval is no longer pending.");
                formCode = reader.GetString(0);
                formRecordId = reader.GetGuid(1);
                stageNumber = reader.GetInt32(2);
                assignees = reader.GetFieldValue<string[]>(3);
                stages = JsonSerializer.Deserialize<List<FormWorkflowStage>>(reader.GetString(4), JsonOptions) ?? new();
                operationInProgress = reader.GetBoolean(5);
            }

            if (!assignees.Contains(email, StringComparer.OrdinalIgnoreCase))
                throw new UnauthorizedAccessException("You are not assigned to this approval.");
            if (operationInProgress != operationApplied)
                throw new InvalidOperationException("The pending operation state changed. Refresh the request and try again.");

            var requestedDecision = decision.Decision.Trim().ToLowerInvariant();
            if (requestedDecision is not ("approve" or "reject"))
                throw new ArgumentException("Decision must be approve or reject.");

            var nextStageNumber = stageNumber + 1;
            var hasNextStage = requestedDecision == "approve" && nextStageNumber < stages.Count;
            var finalStatus = requestedDecision switch
            {
                "approve" => "approved",
                "reject" => "rejected",
                _ => throw new ArgumentException("Decision must be approve or reject.")
            };

            const string updateSql = @"
                UPDATE livegen.form_workflow_instances
                SET status = @status,
                    current_stage = CASE WHEN @hasNext THEN @nextStage ELSE current_stage END,
                    stage_name = CASE WHEN @hasNext THEN @nextName ELSE stage_name END,
                    current_assignees = CASE WHEN @hasNext THEN @nextAssignees ELSE current_assignees END,
                    due_at = CASE WHEN @hasNext AND @dueHours > 0 THEN NOW() + make_interval(hours => @dueHours)
                                  WHEN @hasNext THEN NULL ELSE due_at END,
                    escalated_at = CASE WHEN @hasNext THEN NULL ELSE escalated_at END,
                    operation_in_progress = false,
                    updated_date = NOW()
                WHERE record_id = @recordId;";
            await using (var updateCommand = new NpgsqlCommand(updateSql, connection, transaction))
            {
                updateCommand.Parameters.AddWithValue("@status", hasNextStage ? "pending" : finalStatus);
                updateCommand.Parameters.AddWithValue("@hasNext", hasNextStage);
                updateCommand.Parameters.AddWithValue("@nextStage", nextStageNumber);
                updateCommand.Parameters.AddWithValue("@nextName", hasNextStage ? stages[nextStageNumber].Name : string.Empty);
                updateCommand.Parameters.AddWithValue("@nextAssignees", hasNextStage ? stages[nextStageNumber].AssigneeEmails.ToArray() : Array.Empty<string>());
                updateCommand.Parameters.AddWithValue("@dueHours", hasNextStage ? stages[nextStageNumber].DueAfterHours : 0);
                updateCommand.Parameters.AddWithValue("@recordId", decision.WorkflowRecordId);
                await updateCommand.ExecuteNonQueryAsync();
            }

            await using (var actionCommand = new NpgsqlCommand(@"
                INSERT INTO livegen.form_workflow_actions
                    (workflow_instance_id, stage_number, actor_email, action, comments)
                VALUES (@recordId, @stageNumber, @email, @action, @comments);", connection, transaction))
            {
                actionCommand.Parameters.AddWithValue("@recordId", decision.WorkflowRecordId);
                actionCommand.Parameters.AddWithValue("@stageNumber", stageNumber);
                actionCommand.Parameters.AddWithValue("@email", email);
                actionCommand.Parameters.AddWithValue("@action", requestedDecision == "approve" ? "approved" : "rejected");
                actionCommand.Parameters.AddWithValue("@comments", (object?)decision.Comments ?? DBNull.Value);
                await actionCommand.ExecuteNonQueryAsync();
            }

            if (hasNextStage)
            {
                foreach (var assignee in stages[nextStageNumber].AssigneeEmails.Distinct(StringComparer.OrdinalIgnoreCase))
                    await InsertNotificationAsync(connection, transaction, assignee, "workflow_approval",
                        "Approval required", $"{formCode}: {stages[nextStageNumber].Name} is waiting for your approval.",
                        formCode, formRecordId.ToString());
            }

            await transaction.CommitAsync();
        }

        public async Task ReleasePendingOperationClaimAsync(Guid workflowRecordId)
        {
            const string sql = @"
                UPDATE livegen.form_workflow_instances
                SET operation_in_progress = false, updated_date = NOW()
                WHERE record_id = @recordId AND status = 'pending';";
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@recordId", workflowRecordId);
            await command.ExecuteNonQueryAsync();
        }

        public async Task ProcessEscalationsAsync()
        {
            const string sql = @"
                WITH overdue AS (
                    UPDATE livegen.form_workflow_instances i
                    SET escalated_at = NOW(), updated_date = NOW()
                    WHERE i.status = 'pending'
                      AND i.due_at IS NOT NULL
                      AND i.due_at <= NOW()
                      AND i.escalated_at IS NULL
                      AND nullif(trim(i.escalation_email_snapshot), '') IS NOT NULL
                    RETURNING i.record_id, i.current_stage, i.form_code, i.form_record_id,
                              i.stage_name, i.escalation_email_snapshot AS escalation_email
                ),
                escalation_actions AS (
                    INSERT INTO livegen.form_workflow_actions
                        (workflow_instance_id, stage_number, actor_email, action)
                    SELECT record_id, current_stage, escalation_email, 'escalated'
                    FROM overdue
                    RETURNING workflow_instance_id
                )
                INSERT INTO livegen.notifications
                    (notification_type, notification_title, notification_message, notification_status,
                     notification_sent_to, notification_sent_at, reference_table_record_id, form_code,
                     email_notification_user_for_filter)
                SELECT 'workflow_escalation', 'Approval overdue',
                       overdue.form_code || ': ' || overdue.stage_name || ' is overdue for record ' ||
                           overdue.form_record_id::text,
                       'sent', overdue.escalation_email, NOW(), overdue.form_record_id::text,
                       overdue.form_code, overdue.escalation_email
                FROM overdue
                CROSS JOIN (SELECT COUNT(*) FROM escalation_actions) audit;";
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            await command.ExecuteNonQueryAsync();
        }

        public async Task InsertFieldNotificationAsync(string email, string formCode, Guid recordId, string message)
        {
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await InsertNotificationAsync(connection, null, email, "workflow_automation",
                "Form automation", message, formCode, recordId.ToString());
        }

        private static async Task InsertNotificationAsync(
            NpgsqlConnection connection,
            NpgsqlTransaction? transaction,
            string email,
            string type,
            string title,
            string message,
            string formCode,
            string recordId)
        {
            const string sql = @"
                INSERT INTO livegen.notifications
                    (notification_type, notification_title, notification_message, notification_status,
                     notification_sent_to, notification_sent_at, reference_table_record_id, form_code,
                     email_notification_user_for_filter)
                VALUES (@type, @title, @message, 'sent', @email, NOW(), @recordId, @formCode, @email);";
            await using var command = new NpgsqlCommand(sql, connection, transaction);
            command.Parameters.AddWithValue("@type", type);
            command.Parameters.AddWithValue("@title", title);
            command.Parameters.AddWithValue("@message", message);
            command.Parameters.AddWithValue("@email", email);
            command.Parameters.AddWithValue("@recordId", recordId);
            command.Parameters.AddWithValue("@formCode", formCode);
            await command.ExecuteNonQueryAsync();
        }
    }
}
