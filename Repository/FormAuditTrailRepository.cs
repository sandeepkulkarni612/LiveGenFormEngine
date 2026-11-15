using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using Npgsql;
using NpgsqlTypes;
using System.Text.Json;

namespace LiveGenFormEngineServer.Repository
{
    public sealed class FormAuditTrailRepository
    {
        private readonly string _connectionString;

        public FormAuditTrailRepository(SqlConnectionService sqlConnectionService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
        }

        public async Task InsertAsync(
            string schema,
            string formCode,
            Guid formRecordId,
            string action,
            string? actorEmail,
            string source,
            string? beforeSnapshot,
            string? afterSnapshot)
        {
            const string sql = @"
                INSERT INTO livegen.form_audit_events
                    (user_schema_name, form_code, form_record_id, action, actor_email, source,
                     before_snapshot, after_snapshot)
                VALUES
                    (@schema, @formCode, @recordId, @action, @actorEmail, @source,
                     @beforeSnapshot, @afterSnapshot);";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@schema", schema);
            command.Parameters.AddWithValue("@formCode", formCode);
            command.Parameters.AddWithValue("@recordId", formRecordId);
            command.Parameters.AddWithValue("@action", action);
            command.Parameters.AddWithValue("@actorEmail", NpgsqlDbType.Text, (object?)actorEmail ?? DBNull.Value);
            command.Parameters.AddWithValue("@source", source);
            command.Parameters.AddWithValue("@beforeSnapshot", NpgsqlDbType.Jsonb,
                (object?)beforeSnapshot ?? DBNull.Value);
            command.Parameters.AddWithValue("@afterSnapshot", NpgsqlDbType.Jsonb,
                (object?)afterSnapshot ?? DBNull.Value);
            await command.ExecuteNonQueryAsync();
        }

        public async Task<FormAuditSearchResponse> SearchAsync(
            string schema,
            string? formCode,
            Guid? formRecordId,
            string? action,
            string? actor,
            string[]? allowedFormCodes,
            DateTimeOffset? from,
            DateTimeOffset? to,
            int page,
            int pageSize,
            CancellationToken cancellationToken)
        {
            const string whereSql = @"
                user_schema_name = @schema
                AND (@formCode IS NULL OR lower(form_code) = lower(@formCode))
                AND (@recordId IS NULL OR form_record_id = @recordId)
                AND (@action IS NULL OR action = @action)
                AND (@actor IS NULL OR actor_email ILIKE @actor)
                AND (@allowedFormCodes IS NULL OR lower(form_code) = ANY(@allowedFormCodes))
                AND (@from IS NULL OR occurred_at >= @from)
                AND (@to IS NULL OR occurred_at < @to)";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);

            await using var countCommand = new NpgsqlCommand(
                $"SELECT COUNT(*) FROM livegen.form_audit_events WHERE {whereSql};", connection);
            AddSearchParameters(countCommand, schema, formCode, formRecordId, action, actor, allowedFormCodes, from, to);
            var totalCount = Convert.ToInt64(await countCommand.ExecuteScalarAsync(cancellationToken));

            const string selectSql = @"
                SELECT event_id, form_code, form_record_id, action, actor_email, source, occurred_at,
                       before_snapshot::text, after_snapshot::text
                FROM livegen.form_audit_events
                WHERE user_schema_name = @schema
                  AND (@formCode IS NULL OR lower(form_code) = lower(@formCode))
                  AND (@recordId IS NULL OR form_record_id = @recordId)
                  AND (@action IS NULL OR action = @action)
                  AND (@actor IS NULL OR actor_email ILIKE @actor)
                  AND (@allowedFormCodes IS NULL OR lower(form_code) = ANY(@allowedFormCodes))
                  AND (@from IS NULL OR occurred_at >= @from)
                  AND (@to IS NULL OR occurred_at < @to)
                ORDER BY occurred_at DESC, id DESC
                LIMIT @limit OFFSET @offset;";
            await using var selectCommand = new NpgsqlCommand(selectSql, connection);
            AddSearchParameters(selectCommand, schema, formCode, formRecordId, action, actor, allowedFormCodes, from, to);
            selectCommand.Parameters.AddWithValue("@limit", pageSize);
            selectCommand.Parameters.AddWithValue("@offset", (long)(page - 1) * pageSize);

            var items = new List<FormAuditEventResponse>();
            await using var reader = await selectCommand.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                items.Add(new FormAuditEventResponse(
                    reader.GetGuid(0),
                    reader.GetString(1),
                    reader.GetGuid(2),
                    reader.GetString(3),
                    reader.IsDBNull(4) ? null : reader.GetString(4),
                    reader.GetString(5),
                    reader.GetFieldValue<DateTimeOffset>(6),
                    ReadSnapshot(reader, 7),
                    ReadSnapshot(reader, 8)));
            }

            return new FormAuditSearchResponse(items, totalCount, page, pageSize);
        }

        private static void AddSearchParameters(
            NpgsqlCommand command,
            string schema,
            string? formCode,
            Guid? formRecordId,
            string? action,
            string? actor,
            string[]? allowedFormCodes,
            DateTimeOffset? from,
            DateTimeOffset? to)
        {
            command.Parameters.AddWithValue("@schema", schema);
            command.Parameters.AddWithValue("@formCode", NpgsqlDbType.Text, (object?)formCode ?? DBNull.Value);
            command.Parameters.AddWithValue("@recordId", NpgsqlDbType.Uuid, (object?)formRecordId ?? DBNull.Value);
            command.Parameters.AddWithValue("@action", NpgsqlDbType.Text, (object?)action ?? DBNull.Value);
            command.Parameters.AddWithValue("@actor", NpgsqlDbType.Text,
                actor is null ? DBNull.Value : $"%{actor}%");
            command.Parameters.AddWithValue("@allowedFormCodes", NpgsqlDbType.Array | NpgsqlDbType.Text,
                (object?)allowedFormCodes ?? DBNull.Value);
            command.Parameters.AddWithValue("@from", NpgsqlDbType.TimestampTz, (object?)from ?? DBNull.Value);
            command.Parameters.AddWithValue("@to", NpgsqlDbType.TimestampTz, (object?)to ?? DBNull.Value);
        }

        private static JsonElement? ReadSnapshot(NpgsqlDataReader reader, int ordinal)
        {
            if (reader.IsDBNull(ordinal))
                return null;

            using var document = JsonDocument.Parse(reader.GetString(ordinal));
            return document.RootElement.Clone();
        }
    }
}
