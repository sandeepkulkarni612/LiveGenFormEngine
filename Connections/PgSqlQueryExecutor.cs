using DocumentFormat.OpenXml.Spreadsheet;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.EntityFrameworkCore.Metadata.Internal;
using Npgsql;
using NpgsqlTypes;
using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Connections
{

    public interface IPgSqlQueryExecutor
    {
        Task<List<Dictionary<string, object>>> QueryListAsync(string sql, params NpgsqlParameter[] parameters);
        Task<List<Dictionary<string, object>>> QuerySingleAsync(string sql, params NpgsqlParameter[] parameters);
        Task<int> ExecuteAsync(string sql, params NpgsqlParameter[] parameters);
        Task<object> ScalarAsync(string sql, params NpgsqlParameter[] parameters);
        Task EnsureStickyNotesTableAsync(string schemaName);
        Task EnsureKnowledgeHubTableAsync(string schemaName);
        Task EnsureCalendarEventsTableAsync(string schemaName);
        Task EnsureWhiteboardTablesAsync(string schemaName);
        Task EnsureLiveMeetingSettingsTableAsync(string schemaName);
        Task EnsureBrainstormTablesAsync(string schemaName);
    }

    public class DbColumnInfo
    {
        public string ColumnName { get; set; } = null!;
        public string DataType { get; set; } = null!;
        public bool IsNullable { get; set; }
        public bool HasDefault { get; set; }
        public bool IsIdentity { get; set; }
    }

    public class PgSqlQueryExecutor : IPgSqlQueryExecutor
    {
        private readonly string _connectionString;
        private readonly KeyCaseConverter _keyCaseConverter;
        private readonly DataConversionHelper _dataConversionHelper;

        private readonly PasswordHashService _passwordHashService;


        public PgSqlQueryExecutor(IConfiguration configuration, SqlConnectionService sqlConnectionService,
            PasswordHashService passwordHashService, DataConversionHelper dataConversionHelper, KeyCaseConverter keyCaseConverter)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _passwordHashService = passwordHashService;
            _dataConversionHelper = dataConversionHelper;
            _keyCaseConverter = keyCaseConverter;
        }

        public static object NormalizeJsonValue(object? value)
        {
            // -------------------------------
            // JSON values (from request body)
            // -------------------------------
            if (value is JsonElement json)
            {
                if (json.ValueKind == JsonValueKind.String)
                {
                    var str = json.GetString();

                    if (string.IsNullOrWhiteSpace(str))
                        return DBNull.Value;

                    // UUID  uuid
                    if (Guid.TryParse(str, out var guid))
                        return guid;

                    // Boolean
                    if (bool.TryParse(str, out var boolVal))
                        return boolVal;

                    // Integer
                    if (long.TryParse(str, NumberStyles.Integer, CultureInfo.InvariantCulture, out var longVal))
                        return longVal;

                    // Decimal / numeric
                    if (decimal.TryParse(str, NumberStyles.Number, CultureInfo.InvariantCulture, out var decVal))
                        return decVal;

                    // Timestamp  UTC timestamptz
                    if (DateTimeOffset.TryParse(
                            str,
                            CultureInfo.InvariantCulture,
                            DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal,
                            out var dto))
                        return dto.UtcDateTime;

                    // Fallback  text
                    return str;
                }
                else if (json.ValueKind == JsonValueKind.Number)
                {
                    if (json.TryGetInt64(out var i))
                        return i;

                    if (json.TryGetDecimal(out var d))
                        return d;

                    return DBNull.Value;
                }
                else if (json.ValueKind == JsonValueKind.True)
                {
                    return true;
                }
                else if (json.ValueKind == JsonValueKind.False)
                {
                    return false;
                }
                else if (
                    json.ValueKind == JsonValueKind.Null ||
                    json.ValueKind == JsonValueKind.Undefined)
                {
                    return DBNull.Value;
                }
                else if (
                    json.ValueKind == JsonValueKind.Object ||
                    json.ValueKind == JsonValueKind.Array)
                {
                    throw new InvalidOperationException(
                        "JSON objects or arrays cannot be mapped to a single PostgreSQL column.");
                }
            }

            // -------------------------------
            // Native CLR values (non-JSON)
            // -------------------------------
            if (value == null)
                return DBNull.Value;

            if (value is Guid)
                return value;                // uuid

            if (value is bool)
                return value;                // boolean

            if (value is int || value is long || value is decimal ||
                value is double || value is float)
                return value;                // numeric types

            if (value is DateTime dt)
                return DateTime.SpecifyKind(dt, DateTimeKind.Utc); // timestamptz

            if (value is DateTimeOffset dtoVal)
                return dtoVal.UtcDateTime;   // timestamptz

            // Fallback  text / jsonb / bytea
            return value;
        }

        public string ToSnakeCase(string input)
        {
            if (string.IsNullOrWhiteSpace(input))
                return input;

            var sb = new StringBuilder(input.Length + 5);

            for (int i = 0; i < input.Length; i++)
            {
                char current = input[i];
                char? prev = i > 0 ? input[i - 1] : (char?)null;
                char? next = i < input.Length - 1 ? input[i + 1] : (char?)null;

                bool addUnderscore =
                    i > 0 &&
                    (
                        // Case change: lower/digit  upper
                        (char.IsUpper(current) && (char.IsLower(prev.Value) || char.IsDigit(prev.Value))) ||

                        // Acronym end: APIKey  api_key
                        (char.IsUpper(current) && char.IsUpper(prev.Value) && next.HasValue && char.IsLower(next.Value)) ||

                        // Letter  number
                        (char.IsDigit(current) && char.IsLetter(prev.Value))
                    );

                if (addUnderscore)
                    sb.Append('_');

                sb.Append(char.ToLowerInvariant(current));
            }

            return sb.ToString();
        }

        //public async Task ApplyClientSecret(Dictionary<string, object> data, bool isInsert)
        //{
        //    string clientSecretKey = await GenerateUniqueSchemaAsync(); ;

        //    if (isInsert)
        //    {
        //        data.TryAdd("user_schema_name", clientSecretKey);
        //    }

        //}

        // Generate Unique Schema Name and Create Schema for new user
        public async Task<string> GenerateUniqueSchemaAsync(Dictionary<string, object> data, bool isInsert)
        {
            if (data == null) throw new ArgumentNullException(nameof(data));

            const int maxAttempts = 10;
            int attempt = 0;

            while (attempt < maxAttempts)
            {
                attempt++;

                // Generate random 21-char alphanumeric key
                string randomPart = Guid.NewGuid().ToString().ToLower().Replace("-", "");
                string schemaName = $"user_{randomPart}_{DateTime.UtcNow:yyyyMMddHHmmssfff}";

                // Check if schema exists
                string checkQuery = @"
                                       SELECT 1 
                                       FROM information_schema.schemata 
                                       WHERE schema_name = @schemaName;";
                var exists = await ScalarAsync(checkQuery, new NpgsqlParameter("@schemaName", schemaName));

                if (exists == null)
                {
                    // Create schema safely
                    string createSchemaQuery = $@"CREATE SCHEMA IF NOT EXISTS ""{schemaName}"";";
                    long result = await ExecuteAsync(createSchemaQuery);

                    if (result == 0)
                    {
                        throw new Exception($"Failed to create schema '{schemaName}'.");
                    }

                    if (isInsert)
                    {
                        // Store schema name in data dictionary
                        data["user_schema_name"] = schemaName;
                        return schemaName;
                    }
                    else
                    {
                        return null;
                    }
                }

                // If exists, loop again to generate new schema
            }

            throw new Exception("Unable to generate a unique schema after multiple attempts.");
        }

        public async Task EnsureStickyNotesTableAsync(string schemaName)
        {
            if (string.IsNullOrWhiteSpace(schemaName) || !Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new ArgumentException("Invalid schema name", nameof(schemaName));

            string sql = $@"
                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""sticky_notes""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    title             TEXT NOT NULL DEFAULT '',
                    note_text_enc     TEXT NOT NULL,
                    note_color        VARCHAR(30) NULL DEFAULT '#fef08a',
                    is_pinned         BOOLEAN NOT NULL DEFAULT FALSE,
                    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
                    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
                    file_upload_guid  UUID NULL,
                    created_by        VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_by        VARCHAR(255) NULL,
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
                );

                CREATE UNIQUE INDEX IF NOT EXISTS sticky_notes_record_id_uidx
                    ON ""{schemaName}"".""sticky_notes"" (record_id);

                CREATE INDEX IF NOT EXISTS sticky_notes_updated_date_idx
                    ON ""{schemaName}"".""sticky_notes"" (updated_date DESC);

                ALTER TABLE ""{schemaName}"".""sticky_notes""
                    ADD COLUMN IF NOT EXISTS file_upload_guid UUID;
            ";

            await ExecuteAsync(sql);
        }

        public async Task EnsureKnowledgeHubTableAsync(string schemaName)
        {
            if (string.IsNullOrWhiteSpace(schemaName) || !Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new ArgumentException("Invalid schema name", nameof(schemaName));

            string sql = $@"
                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""knowledge_hub_articles""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    title             TEXT NOT NULL DEFAULT '',
                    category          VARCHAR(80) NULL,
                    content_html_enc  TEXT NOT NULL,
                    excerpt           TEXT NULL,
                    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
                    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
                    file_upload_guid  UUID NULL,
                    created_by        VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_by        VARCHAR(255) NULL,
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
                );

                CREATE UNIQUE INDEX IF NOT EXISTS knowledge_hub_articles_record_id_uidx
                    ON ""{schemaName}"".""knowledge_hub_articles"" (record_id);

                CREATE INDEX IF NOT EXISTS knowledge_hub_articles_updated_date_idx
                    ON ""{schemaName}"".""knowledge_hub_articles"" (updated_date DESC);

                ALTER TABLE ""{schemaName}"".""knowledge_hub_articles""
                    ADD COLUMN IF NOT EXISTS category VARCHAR(80) NULL;

                ALTER TABLE ""{schemaName}"".""knowledge_hub_articles""
                    ADD COLUMN IF NOT EXISTS excerpt TEXT NULL;

                ALTER TABLE ""{schemaName}"".""knowledge_hub_articles""
                    ADD COLUMN IF NOT EXISTS file_upload_guid UUID;
            ";

            await ExecuteAsync(sql);
        }

        public async Task EnsureCalendarEventsTableAsync(string schemaName)
        {
            if (string.IsNullOrWhiteSpace(schemaName) || !Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new ArgumentException("Invalid schema name", nameof(schemaName));

            string sql = $@"
                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""calendar_events""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    event_title       TEXT NOT NULL,
                    event_description TEXT NULL,
                    event_location    TEXT NULL,
                    event_email       VARCHAR(320) NULL,
                    event_mobile_number VARCHAR(50) NULL,
                    event_date        DATE NOT NULL,
                    start_time        TIME NULL,
                    end_time          TIME NULL,
                    event_color       VARCHAR(30) NULL DEFAULT '#3b82f6',
                    is_all_day        BOOLEAN NOT NULL DEFAULT FALSE,
                    is_recurring_yearly BOOLEAN NOT NULL DEFAULT FALSE,
                    recurrence_type   VARCHAR(20) NULL,
                    recurring_month   SMALLINT NULL,
                    recurring_day     SMALLINT NULL,
                    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
                    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
                    created_by        VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_by        VARCHAR(255) NULL,
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
                );

                ALTER TABLE ""{schemaName}"".""calendar_events""
                    ADD COLUMN IF NOT EXISTS is_recurring_yearly BOOLEAN NOT NULL DEFAULT FALSE;

                ALTER TABLE ""{schemaName}"".""calendar_events""
                    ADD COLUMN IF NOT EXISTS recurrence_type VARCHAR(20) NULL;

                ALTER TABLE ""{schemaName}"".""calendar_events""
                    ADD COLUMN IF NOT EXISTS recurring_month SMALLINT NULL;

                ALTER TABLE ""{schemaName}"".""calendar_events""
                    ADD COLUMN IF NOT EXISTS recurring_day SMALLINT NULL;

                ALTER TABLE ""{schemaName}"".""calendar_events""
                    ADD COLUMN IF NOT EXISTS event_email VARCHAR(320) NULL;

                ALTER TABLE ""{schemaName}"".""calendar_events""
                    ADD COLUMN IF NOT EXISTS event_mobile_number VARCHAR(50) NULL;

                CREATE UNIQUE INDEX IF NOT EXISTS calendar_events_record_id_uidx
                    ON ""{schemaName}"".""calendar_events"" (record_id);

                CREATE INDEX IF NOT EXISTS calendar_events_event_date_idx
                    ON ""{schemaName}"".""calendar_events"" (event_date ASC);

                CREATE INDEX IF NOT EXISTS calendar_events_recurring_idx
                    ON ""{schemaName}"".""calendar_events"" (is_recurring_yearly, recurring_month, recurring_day);
            ";

            await ExecuteAsync(sql);
        }

        public async Task EnsureWhiteboardTablesAsync(string schemaName)
        {
            if (string.IsNullOrWhiteSpace(schemaName) || !Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new ArgumentException("Invalid schema name", nameof(schemaName));

            string sql = $@"
                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""whiteboards""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    title             TEXT NOT NULL DEFAULT '',
                    board_data_enc    TEXT NOT NULL,
                    background_color  VARCHAR(30) NULL DEFAULT '#ffffff',
                    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
                    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
                    created_by        VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_by        VARCHAR(255) NULL,
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
                );

                CREATE UNIQUE INDEX IF NOT EXISTS whiteboards_record_id_uidx
                    ON ""{schemaName}"".""whiteboards"" (record_id);

                CREATE INDEX IF NOT EXISTS whiteboards_updated_date_idx
                    ON ""{schemaName}"".""whiteboards"" (updated_date DESC);

                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""whiteboard_comments""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    board_record_id   UUID NOT NULL,
                    comment_text_enc  TEXT NOT NULL,
                    x_axis            NUMERIC(12,3) NULL,
                    y_axis            NUMERIC(12,3) NULL,
                    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
                    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
                    created_by        VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_by        VARCHAR(255) NULL,
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    CONSTRAINT fk_whiteboard_comments_board
                        FOREIGN KEY (board_record_id)
                        REFERENCES ""{schemaName}"".""whiteboards""(record_id)
                        ON DELETE CASCADE
                );

                CREATE UNIQUE INDEX IF NOT EXISTS whiteboard_comments_record_id_uidx
                    ON ""{schemaName}"".""whiteboard_comments"" (record_id);

                CREATE INDEX IF NOT EXISTS whiteboard_comments_board_idx
                    ON ""{schemaName}"".""whiteboard_comments"" (board_record_id, created_date ASC);
            ";

            await ExecuteAsync(sql);
        }

        public async Task EnsureLiveMeetingSettingsTableAsync(string schemaName)
        {
            if (string.IsNullOrWhiteSpace(schemaName) || !Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new ArgumentException("Invalid schema name", nameof(schemaName));

            string sql = $@"
                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""live_meeting_settings""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    features_json     TEXT NOT NULL,
                    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
                    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
                    created_by        VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_by        VARCHAR(255) NULL,
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
                );

                CREATE UNIQUE INDEX IF NOT EXISTS live_meeting_settings_record_id_uidx
                    ON ""{schemaName}"".""live_meeting_settings"" (record_id);

                CREATE INDEX IF NOT EXISTS live_meeting_settings_updated_date_idx
                    ON ""{schemaName}"".""live_meeting_settings"" (updated_date DESC);
            ";

            await ExecuteAsync(sql);
        }

        public async Task EnsureBrainstormTablesAsync(string schemaName)
        {
            if (string.IsNullOrWhiteSpace(schemaName) || !Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new ArgumentException("Invalid schema name", nameof(schemaName));

            string sql = $@"
                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""brainstorm_ideas""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    board_code        VARCHAR(120) NOT NULL DEFAULT 'default_board',
                    title             TEXT NOT NULL DEFAULT '',
                    description_enc   TEXT NOT NULL,
                    note_color        VARCHAR(30) NULL DEFAULT '#fef08a',
                    category          VARCHAR(100) NULL,
                    tags_json         TEXT NULL,
                    kanban_status     VARCHAR(40) NOT NULL DEFAULT 'backlog',
                    sort_order        INT NOT NULL DEFAULT 0,
                    position_x        NUMERIC(12,3) NULL,
                    position_y        NUMERIC(12,3) NULL,
                    votes_count       INT NOT NULL DEFAULT 0,
                    comments_count    INT NOT NULL DEFAULT 0,
                    is_task           BOOLEAN NOT NULL DEFAULT FALSE,
                    file_upload_guid  UUID NULL,
                    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
                    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
                    created_by        VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_by        VARCHAR(255) NULL,
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
                );

                CREATE UNIQUE INDEX IF NOT EXISTS brainstorm_ideas_record_id_uidx
                    ON ""{schemaName}"".""brainstorm_ideas"" (record_id);

                CREATE INDEX IF NOT EXISTS brainstorm_ideas_board_idx
                    ON ""{schemaName}"".""brainstorm_ideas"" (board_code, is_delete, updated_date DESC);

                CREATE INDEX IF NOT EXISTS brainstorm_ideas_kanban_idx
                    ON ""{schemaName}"".""brainstorm_ideas"" (kanban_status, sort_order ASC);

                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""brainstorm_comments""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    idea_record_id    UUID NOT NULL,
                    comment_text_enc  TEXT NOT NULL,
                    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
                    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
                    created_by        VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_by        VARCHAR(255) NULL,
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    CONSTRAINT fk_brainstorm_comments_idea
                        FOREIGN KEY (idea_record_id)
                        REFERENCES ""{schemaName}"".""brainstorm_ideas""(record_id)
                        ON DELETE CASCADE
                );

                CREATE UNIQUE INDEX IF NOT EXISTS brainstorm_comments_record_id_uidx
                    ON ""{schemaName}"".""brainstorm_comments"" (record_id);

                CREATE INDEX IF NOT EXISTS brainstorm_comments_idea_idx
                    ON ""{schemaName}"".""brainstorm_comments"" (idea_record_id, created_date ASC);

                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""brainstorm_votes""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    idea_record_id    UUID NOT NULL,
                    voted_by          VARCHAR(255) NOT NULL,
                    vote_value        SMALLINT NOT NULL DEFAULT 1,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    CONSTRAINT fk_brainstorm_votes_idea
                        FOREIGN KEY (idea_record_id)
                        REFERENCES ""{schemaName}"".""brainstorm_ideas""(record_id)
                        ON DELETE CASCADE,
                    CONSTRAINT uq_brainstorm_votes_unique UNIQUE (idea_record_id, voted_by)
                );

                CREATE INDEX IF NOT EXISTS brainstorm_votes_idea_idx
                    ON ""{schemaName}"".""brainstorm_votes"" (idea_record_id);

                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""brainstorm_history""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    idea_record_id    UUID NOT NULL,
                    action_type       VARCHAR(40) NOT NULL,
                    snapshot_json_enc TEXT NOT NULL,
                    action_by         VARCHAR(255) NULL,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    CONSTRAINT fk_brainstorm_history_idea
                        FOREIGN KEY (idea_record_id)
                        REFERENCES ""{schemaName}"".""brainstorm_ideas""(record_id)
                        ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS brainstorm_history_idea_idx
                    ON ""{schemaName}"".""brainstorm_history"" (idea_record_id, created_date DESC);

                CREATE TABLE IF NOT EXISTS ""{schemaName}"".""brainstorm_notifications""
                (
                    id                BIGSERIAL PRIMARY KEY,
                    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
                    user_email        VARCHAR(255) NOT NULL,
                    idea_record_id    UUID NULL,
                    message_enc       TEXT NOT NULL,
                    is_read           BOOLEAN NOT NULL DEFAULT FALSE,
                    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
                    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
                );

                CREATE INDEX IF NOT EXISTS brainstorm_notifications_user_idx
                    ON ""{schemaName}"".""brainstorm_notifications"" (user_email, is_read, created_date DESC);
            ";

            await ExecuteAsync(sql);
        }

        // Apply common default values for insert/update
        public void ApplyCommonDefaults(Dictionary<string, object> data, bool isInsert)
        {

            if (isInsert)
            {
                data.TryAdd("client_id", 1001);
                data.TryAdd("client_code", "SAND");
                data.TryAdd("created_by", "System");
            }

        }

        // Apply password hashing rule
        public void ApplyPasswordRule(Dictionary<string, object> data)
        {
            if (!data.TryGetValue("Password", out var pwdRaw) || string.IsNullOrWhiteSpace(pwdRaw?.ToString()))
                data.TryGetValue("password", out pwdRaw);

            if (string.IsNullOrWhiteSpace(pwdRaw?.ToString()))
                throw new ArgumentException("Password is required");

            var pwd = _passwordHashService.PasswordConvertInHashAndSalt(pwdRaw!.ToString()!);

            data["password_hash"] = pwd.PasswordHash;
            data["salt"] = pwd.PasswordSalt;
            data.Remove("Password");
            data.Remove("password");
        }

        // Get table columns metadata
        public async Task<List<DbColumnInfo>> GetTableColumnsAsync(string schema, string table)
        {
            const string sql = @"
                                    SELECT
                                        column_name,
                                        data_type,
                                        is_nullable = 'YES' AS is_nullable,
                                        column_default IS NOT NULL AS has_default,
                                        is_identity = 'YES' AS is_identity
                                    FROM information_schema.columns
                                    WHERE table_schema = @schema
                                      AND table_name   = @table
                                    ORDER BY ordinal_position;
                                ";

            var columns = new List<DbColumnInfo>();

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();

            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@schema", schema);
            cmd.Parameters.AddWithValue("@table", table);

            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                columns.Add(new DbColumnInfo
                {
                    ColumnName = reader.GetString(0),
                    DataType = reader.GetString(1),
                    IsNullable = reader.GetBoolean(2),
                    HasDefault = reader.GetBoolean(3),
                    IsIdentity = reader.GetBoolean(4)
                });
            }

            return columns;
        }




        //public async Task<List<Dictionary<string, object>>> GetGridVisibleColumnList(string userEmail , string formCode)
        //{
        //    // Identifiers cannot be parameterized  sanitize strictly
        //    formCode = SanitizeIdentifier(ToSnakeCase(formCode));
        //    string sql = $@"
        //                       SELECT *
        //                       FROM livegen.form_grid_table_info
        //                       WHERE form_code = @param AND created_by = @userEmail
        //                         AND in_grid_view = TRUE ;
        //                   ";

        //    var result = new List<Dictionary<string, object>>();

        //    await using var conn = new NpgsqlConnection(_connectionString);

        //    await conn.OpenAsync();

        //    await using var cmd = new NpgsqlCommand(sql, conn);

        //    // ---------- PARAMETER ----------
        //    cmd.Parameters.Add(new NpgsqlParameter("@param", NpgsqlDbType.Text)
        //    {
        //        Value = formCode.Replace("_", "").ToUpper()
        //    });

        //    cmd.Parameters.Add(new NpgsqlParameter("@userEmail", NpgsqlDbType.Text)
        //    {
        //        Value = userEmail
        //    });

        //    // ---------- DATA QUERY ----------
        //    await using var reader = await cmd.ExecuteReaderAsync();

        //    while (await reader.ReadAsync())
        //    {
        //        var row = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);

        //        for (int i = 0; i < reader.FieldCount; i++)
        //        {
        //            row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
        //        }

        //        result.Add(row);
        //    }

        //    // Always return a list (never null)
        //    return result;
        //}


        //-------------------------------------------------------------- New Upgraded Method ------------------------------------------------------------------

        // Dynamic Insert
        public async Task<string> DynamicInsertAsync(string schema, string table, Dictionary<string, object> data)
        {
            try
            {
                var normalized = data.ToDictionary(
                    k => _keyCaseConverter.StringConvertToSnakeCase(k.Key),
                    v => NormalizeJsonValue(v.Value)
                );

                var columns = await GetTableColumnsAsync(schema, table);

                var insertCols = new List<string>();
                var insertVals = new List<string>();
                var parameters = new List<NpgsqlParameter>();

                foreach (var col in columns)
                {
                    if (col.IsIdentity || col.ColumnName == "id")
                        continue;

                    if (!normalized.TryGetValue(col.ColumnName, out var value))
                        continue;

                    if (value == DBNull.Value && col.HasDefault)
                        continue;

                    if (value == DBNull.Value && !col.IsNullable)
                        throw new Exception($"Column '{col.ColumnName}' cannot be NULL");

                    insertCols.Add($"\"{col.ColumnName}\"");
                    insertVals.Add($"@{col.ColumnName}");
                    parameters.Add(new NpgsqlParameter($"@{col.ColumnName}", value));
                }

                if (insertCols.Count == 0)
                    throw new Exception("No valid columns to insert");

                string sql = $@"
                               INSERT INTO ""{schema}"".""{table}""
                               ({string.Join(", ", insertCols)})
                               VALUES ({string.Join(", ", insertVals)})
                               RETURNING record_id;
                           ";

                var result = await ScalarAsync(sql, parameters.ToArray());

                return result.ToString();
            }catch(Exception ex)
            {
                throw ex;
            }
        }

        // Dynamic Update
        public async Task<int> DynamicUpdateAsync(string schema, string table, Dictionary<string, object> data, string keyColumn = "RecordId")
        {
            string keyColumnSnake = _keyCaseConverter.StringConvertToSnakeCase(keyColumn);

            if (!data.TryGetValue(keyColumn, out var keyValue))
                throw new ArgumentException($"'{keyColumn}' is required");

            keyValue = NormalizeJsonValue(keyValue);

            var normalized = data.ToDictionary(
                k => _keyCaseConverter.StringConvertToSnakeCase(k.Key),
                v => NormalizeJsonValue(v.Value)
            );

            var columns = await GetTableColumnsAsync(schema, table);

            var setClauses = new List<string>();
            var parameters = new List<NpgsqlParameter>();

            foreach (var col in columns)
            {
                //  Skip primary key & identity columns
                if (col.ColumnName == keyColumnSnake || col.IsIdentity)
                    continue;

                if (!normalized.TryGetValue(col.ColumnName, out var value))
                    continue;

                if (value == DBNull.Value && !col.IsNullable)
                    throw new Exception($"Column '{col.ColumnName}' cannot be NULL");

                setClauses.Add($"\"{col.ColumnName}\" = @{col.ColumnName}");
                parameters.Add(new NpgsqlParameter($"@{col.ColumnName}", value));
            }

            if (setClauses.Count == 0)
                throw new Exception("No valid columns to update");

            // Correct key parameter
            parameters.Add(new NpgsqlParameter($"@{keyColumnSnake}", keyValue));

            string sql = $@"
                              UPDATE ""{schema}"".""{table}""
                              SET {string.Join(", ", setClauses)}
                              WHERE ""{keyColumnSnake}"" = @{keyColumnSnake};
                          ";

            int result = await ExecuteAsync(sql, parameters.ToArray());

            return result;
        }

        // Multiple rows List Grids, reports, searches
        public async Task<List<Dictionary<string, object>>> QueryListAsync(string sql, params NpgsqlParameter[] parameters)
        {
            try
            {
                var result = new List<Dictionary<string, object>>();

                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(sql, conn);
                if (parameters?.Length > 0)
                    cmd.Parameters.AddRange(parameters);

                await using var reader = await cmd.ExecuteReaderAsync();

                result = await _dataConversionHelper.ConvertReaderToListAsync(reader);

                //while (await reader.ReadAsync())
                //{
                //    var row = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);

                //    for (int i = 0; i < reader.FieldCount; i++)
                //    {
                //        var columnName = reader.GetName(i);
                //        row[columnName] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                //    }

                //    result.Add(row);
                //}

                //result = _keyCaseConverter.ListConvertToPascalCase(result);
                await conn.CloseAsync();
                return result;
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        // Single row List  Edit / detail pages
        public async Task<List<Dictionary<string, object>>> QuerySingleAsync(string sql, params NpgsqlParameter[] parameters)
        {
            try
            {

                var result = new List<Dictionary<string, object>>();

                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(sql, conn);
                if (parameters?.Length > 0)
                    cmd.Parameters.AddRange(parameters);

                await using var reader = await cmd.ExecuteReaderAsync();

                result = await _dataConversionHelper.ConvertReaderToListAsync(reader);

                //if (!await reader.ReadAsync())
                //    return result; // return empty list (safe)

                //var row = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);

                //for (int i = 0; i < reader.FieldCount; i++)
                //{
                //    var columnName = reader.GetName(i);
                //    row[columnName] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                //}

                //result.Add(row); //  FIX

                //result = _keyCaseConverter.ListConvertToPascalCase(result);

                return result;
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        // Execute Non-Query (INSERT, UPDATE, DELETE) 
        public async Task<int> ExecuteAsync(string sql, params NpgsqlParameter[] parameters)
        {
            try
            {
                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(sql, conn);
                if (parameters?.Length > 0)
                    cmd.Parameters.AddRange(parameters);

                int affectedRows = await cmd.ExecuteNonQueryAsync();

                return affectedRows;
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        // Scalar value return (eg. COUNT, SUM, Exists, etc.)
        public async Task<object> ScalarAsync(string sql, params NpgsqlParameter[] parameters)
        {
            try
            {
                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(sql, conn);
                if (parameters?.Length > 0)
                    cmd.Parameters.AddRange(parameters);

                var result = await cmd.ExecuteScalarAsync();

                return result == DBNull.Value ? null : result;
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        public async Task<List<Dictionary<string, object>>> GetSingleRowValueAsync(string tableName, string conditionColumn, string conditionParameter)
        {
            try
            {
                // Identifiers cannot be parameterized  sanitize strictly
                tableName = _keyCaseConverter.StringConvertToSnakeCase(tableName);
                conditionColumn = _keyCaseConverter.StringConvertToSnakeCase(conditionColumn);
                string sql = string.Empty;

                if (tableName == "user_registration")
                {
                    sql = $@"
                               SELECT u.*
                               FROM livegen.user_registration u
                               LEFT JOIN livegen.client c ON c.client_code = u.client_code
                               WHERE u.email = @param AND u.is_active = TRUE;
                           ";
                }
                else
                {
                    sql = $@"
                               SELECT *
                               FROM livegen.{tableName}
                               WHERE {conditionColumn} = @param;
                           ";
                }


                var list = await QueryListAsync(sql, new NpgsqlParameter("@param", conditionParameter));

                // Always return a list (avoid null checks everywhere)
                return list ?? new List<Dictionary<string, object>>();
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        public async Task<string> GetSingleColumnValueAsync(string tableName, string outputColumnName, string conditionColumn, string conditionParameter)
        {
            try
            {
                //  Identifiers cannot be parameterized, so they must be sanitized
                string tempColumnName = outputColumnName;
                tableName = _keyCaseConverter.StringConvertToSnakeCase(tableName);
                outputColumnName = _keyCaseConverter.StringConvertToSnakeCase(outputColumnName);
                conditionColumn = _keyCaseConverter.StringConvertToSnakeCase(conditionColumn);

                string sql = $@"
                               SELECT {outputColumnName}
                               FROM livegen.{tableName}
                               WHERE {conditionColumn} = @param
                               LIMIT 1;
                           ";

                var list = await QueryListAsync(sql, new NpgsqlParameter("@param", conditionParameter));

                //list = _keyCaseConverter.ListConvertToPascalCase(list);

                if (list == null || list.Count == 0)
                {
                    return null;
                }

                return list[0][tempColumnName] == null ? null : list[0][tempColumnName].ToString();
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        public async Task<string> IdentifyJoinColumnNames(string tableName, string outputColumnName, string conditionColumn, string conditionParameter1, string conditionParameter2)
        {
            try
            {
                //  Identifiers cannot be parameterized, so they must be sanitized
                string tempColumnName = outputColumnName;
                tableName = _keyCaseConverter.StringConvertToSnakeCase(tableName);
                outputColumnName = _keyCaseConverter.StringConvertToSnakeCase(outputColumnName);
                conditionColumn = _keyCaseConverter.StringConvertToSnakeCase(conditionColumn);

                string sql = $@"
                               SELECT {outputColumnName}
                               FROM livegen.{tableName}
                               WHERE {conditionColumn} = @param AND form_code = @formCode
                               LIMIT 1;
                           ";

                var list = await QueryListAsync(sql, new NpgsqlParameter("@param", conditionParameter1),
                                                     new NpgsqlParameter("@formCode", conditionParameter2));

                if (list == null || list.Count == 0)
                {
                    return null;
                }

                return list[0][tempColumnName] == null ? null : list[0][tempColumnName].ToString();
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        public async Task<string> GetGridVisibleColumnList(string userEmail, string formCode) //                                 AND created_by = @userEmail
        {
            try
            {
                string sql = @"
                              SELECT form_field_unique_name
                              FROM livegen.form_grid_table_info
                              WHERE form_code = @formCode
                                AND in_grid_view = TRUE
                                AND LOWER(control_type) NOT IN ('section', 'repeater', 'container')
                              ORDER BY grid_position ASC;
                          ";

                var columns = new List<string>();

                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(sql, conn);

                // ---------- PARAMETERS ----------
                cmd.Parameters.Add(new NpgsqlParameter("@formCode", NpgsqlDbType.Text)
                {
                    Value = formCode.Replace("_", "").ToUpper()
                });

                //cmd.Parameters.Add(new NpgsqlParameter("@userEmail", NpgsqlDbType.Text)
                //{
                //    Value = userEmail
                //});

                // ---------- DATA QUERY ----------
                await using var reader = await cmd.ExecuteReaderAsync();

                while (await reader.ReadAsync())
                {
                    if (!reader.IsDBNull(0))
                    {
                        columns.Add(reader.GetString(0));
                    }
                }

                // ---------- RESULT ----------
                return string.Join(",", columns);
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        public async Task<string> GetTableColumnSingleValue(string tableName, string outputColumnName, string conditionColumn, object parameter)
        {
            tableName = _keyCaseConverter.StringConvertToSnakeCase(tableName);
            outputColumnName = _keyCaseConverter.StringConvertToSnakeCase(outputColumnName);
            conditionColumn = _keyCaseConverter.StringConvertToSnakeCase(conditionColumn);

            string sql = $@"
                            SELECT {outputColumnName}
                            FROM livegen.{tableName}
                            WHERE {conditionColumn} = @parameter
                              AND is_active = true
                            LIMIT 1;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();

            await using var cmd = new NpgsqlCommand(sql, conn);

            switch (parameter)
            {
                case Guid guid:
                    cmd.Parameters.Add("@parameter", NpgsqlTypes.NpgsqlDbType.Uuid).Value = guid;
                    break;

                case int intValue:
                    cmd.Parameters.Add("@parameter", NpgsqlTypes.NpgsqlDbType.Integer).Value = intValue;
                    break;

                case long longValue:
                    cmd.Parameters.Add("@parameter", NpgsqlTypes.NpgsqlDbType.Bigint).Value = longValue;
                    break;

                case bool boolValue:
                    cmd.Parameters.Add("@parameter", NpgsqlTypes.NpgsqlDbType.Boolean).Value = boolValue;
                    break;

                case DateTime dateValue:
                    cmd.Parameters.Add("@parameter", NpgsqlTypes.NpgsqlDbType.Timestamp).Value = dateValue;
                    break;

                default:
                    cmd.Parameters.Add("@parameter", NpgsqlTypes.NpgsqlDbType.Text).Value = parameter?.ToString() ?? string.Empty;
                    break;
            }

            var result = await cmd.ExecuteScalarAsync();

            return result?.ToString() ?? string.Empty;
        }

    }

}
