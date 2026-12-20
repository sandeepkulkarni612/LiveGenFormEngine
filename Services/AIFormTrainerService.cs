using System.Text.Json;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using Npgsql;
using NpgsqlTypes;

namespace LiveGenFormEngineServer.Services;

public interface IAIFormTrainerService
{
    Task<AIFormTrainerStateResponse> GetStateAsync(CancellationToken cancellationToken);
    Task SaveProgressAsync(int currentIndex, CancellationToken cancellationToken);
    Task<AIFormTrainerReviewedPairResponse> SaveReviewedPairAsync(
        string promptId,
        SaveAIFormTrainerReviewedPairRequest request,
        CancellationToken cancellationToken);
    Task SaveReviewedPairForCallerAsync(
        string promptId,
        SaveAIFormTrainerReviewedPairRequest request,
        string userSchemaName,
        string userEmail,
        CancellationToken cancellationToken);
}

public sealed class AIFormTrainerService(
    SqlConnectionService connectionService,
    IHeaderTokenValidationService tokenService) : IAIFormTrainerService
{
    private const int PromptCount = 100;
    private const int MaximumSchemaCharacters = 2_000_000;

    private const string CreateTablesSql = """
        CREATE SCHEMA IF NOT EXISTS livegen;
        CREATE TABLE IF NOT EXISTS livegen.ai_form_trainer_progress
        (
            user_schema_name TEXT NOT NULL,
            user_email TEXT NOT NULL,
            current_prompt_index INTEGER NOT NULL DEFAULT 0
                CHECK (current_prompt_index >= 0 AND current_prompt_index < 100),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_schema_name, user_email)
        );
        CREATE TABLE IF NOT EXISTS livegen.ai_form_trainer_examples
        (
            user_schema_name TEXT NOT NULL,
            user_email TEXT NOT NULL,
            prompt_id VARCHAR(100) NOT NULL,
            prompt_text TEXT NOT NULL,
            schema_json JSONB NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_schema_name, user_email, prompt_id)
        );
        """;

    private static readonly SemaphoreSlim TableInitializationLock = new(1, 1);
    private static bool _tablesInitialized;
    private readonly string _connectionString = connectionService.GetConnectionString();

    public async Task<AIFormTrainerStateResponse> GetStateAsync(CancellationToken cancellationToken)
    {
        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);

        const string progressSql = """
            SELECT current_prompt_index
            FROM livegen.ai_form_trainer_progress
            WHERE user_schema_name = @schema AND user_email = @email;
            """;
        await using var progressCommand = new NpgsqlCommand(progressSql, connection);
        AddCallerParameters(progressCommand, caller);
        var progressValue = await progressCommand.ExecuteScalarAsync(cancellationToken);
        var currentIndex = progressValue is int savedIndex ? savedIndex : 0;

        const string examplesSql = """
            SELECT prompt_id, prompt_text, schema_json::text
            FROM livegen.ai_form_trainer_examples
            WHERE user_schema_name = @schema AND user_email = @email
            ORDER BY prompt_id;
            """;
        await using var examplesCommand = new NpgsqlCommand(examplesSql, connection);
        AddCallerParameters(examplesCommand, caller);
        await using var reader = await examplesCommand.ExecuteReaderAsync(cancellationToken);
        var pairs = new List<AIFormTrainerReviewedPairResponse>();
        while (await reader.ReadAsync(cancellationToken))
        {
            using var schemaDocument = JsonDocument.Parse(reader.GetString(2));
            pairs.Add(new AIFormTrainerReviewedPairResponse(
                reader.GetString(0),
                reader.GetString(1),
                schemaDocument.RootElement.Clone()));
        }

        return new AIFormTrainerStateResponse(currentIndex, pairs);
    }

    public async Task SaveProgressAsync(int currentIndex, CancellationToken cancellationToken)
    {
        ValidateCurrentIndex(currentIndex);
        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        await UpsertProgressAsync(connection, null, caller, currentIndex, cancellationToken);
    }

    public async Task<AIFormTrainerReviewedPairResponse> SaveReviewedPairAsync(
        string promptId,
        SaveAIFormTrainerReviewedPairRequest request,
        CancellationToken cancellationToken)
    {
        ValidatePromptId(promptId);
        ValidateCurrentIndex(request.CurrentIndex);
        var schemaJson = ValidateSchema(request.Schema);

        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string saveExampleSql = """
            INSERT INTO livegen.ai_form_trainer_examples
                (user_schema_name, user_email, prompt_id, prompt_text, schema_json)
            VALUES
                (@schema, @email, @promptId, @prompt, @schemaJson)
            ON CONFLICT (user_schema_name, user_email, prompt_id)
            DO UPDATE SET
                prompt_text = EXCLUDED.prompt_text,
                schema_json = EXCLUDED.schema_json,
                updated_at = CURRENT_TIMESTAMP;
            """;
        await using (var command = new NpgsqlCommand(saveExampleSql, connection, transaction))
        {
            AddCallerParameters(command, caller);
            command.Parameters.AddWithValue("@promptId", promptId);
            command.Parameters.AddWithValue("@prompt", request.Prompt.Trim());
            command.Parameters.Add(new NpgsqlParameter("@schemaJson", NpgsqlDbType.Jsonb)
            {
                Value = schemaJson
            });
            await command.ExecuteNonQueryAsync(cancellationToken);
        }

        await UpsertProgressAsync(connection, transaction, caller, request.CurrentIndex, cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return new AIFormTrainerReviewedPairResponse(promptId, request.Prompt.Trim(), request.Schema.Clone());
    }

    public async Task SaveReviewedPairForCallerAsync(
        string promptId,
        SaveAIFormTrainerReviewedPairRequest request,
        string userSchemaName,
        string userEmail,
        CancellationToken cancellationToken)
    {
        ValidatePromptId(promptId);
        ValidateCurrentIndex(request.CurrentIndex);
        var schemaJson = ValidateSchema(request.Schema);

        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await ResolveCallerAsync(
            connection,
            userSchemaName,
            userEmail,
            cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string saveExampleSql = """
            INSERT INTO livegen.ai_form_trainer_examples
                (user_schema_name, user_email, prompt_id, prompt_text, schema_json)
            VALUES
                (@schema, @email, @promptId, @prompt, @schemaJson)
            ON CONFLICT (user_schema_name, user_email, prompt_id)
            DO UPDATE SET
                prompt_text = EXCLUDED.prompt_text,
                schema_json = EXCLUDED.schema_json,
                updated_at = CURRENT_TIMESTAMP;
            """;
        await using (var command = new NpgsqlCommand(saveExampleSql, connection, transaction))
        {
            AddCallerParameters(command, caller);
            command.Parameters.AddWithValue("@promptId", promptId);
            command.Parameters.AddWithValue("@prompt", request.Prompt.Trim());
            command.Parameters.Add(new NpgsqlParameter("@schemaJson", NpgsqlDbType.Jsonb)
            {
                Value = schemaJson
            });
            await command.ExecuteNonQueryAsync(cancellationToken);
        }

        await UpsertProgressAsync(
            connection,
            transaction,
            caller,
            request.CurrentIndex,
            cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private async Task<NpgsqlConnection> OpenConnectionAsync(CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        var connection = new NpgsqlConnection(_connectionString);
        try
        {
            await connection.OpenAsync(cancellationToken);
            return connection;
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }

    private async Task EnsureTablesAsync(CancellationToken cancellationToken)
    {
        if (_tablesInitialized)
            return;

        await TableInitializationLock.WaitAsync(cancellationToken);
        try
        {
            if (_tablesInitialized)
                return;

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);
            await using var command = new NpgsqlCommand(CreateTablesSql, connection);
            await command.ExecuteNonQueryAsync(cancellationToken);
            _tablesInitialized = true;
        }
        finally
        {
            TableInitializationLock.Release();
        }
    }

    private async Task<CallerContext> GetCallerAsync(
        NpgsqlConnection connection,
        CancellationToken cancellationToken)
    {
        var email = tokenService.GetUserEmail()?.Trim();
        var schema = tokenService.GetUserSchemaName()?.Trim();
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(schema))
            throw new UnauthorizedAccessException("Authenticated user identity is unavailable.");

        return await ResolveCallerAsync(connection, schema, email, cancellationToken);
    }

    private static async Task<CallerContext> ResolveCallerAsync(
        NpgsqlConnection connection,
        string schema,
        string email,
        CancellationToken cancellationToken)
    {
        schema = schema.Trim();
        email = email.Trim();
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(schema))
            throw new UnauthorizedAccessException("Authenticated user identity is unavailable.");

        const string sql = """
            SELECT email
            FROM livegen.user_registration
            WHERE user_schema_name = @schema
              AND LOWER(TRIM(email)) = LOWER(TRIM(@email))
              AND is_active = TRUE
              AND is_delete = FALSE
            ORDER BY id DESC
            LIMIT 1;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", schema);
        command.Parameters.AddWithValue("@email", email);
        var canonicalEmail = await command.ExecuteScalarAsync(cancellationToken) as string;
        if (string.IsNullOrWhiteSpace(canonicalEmail))
            throw new UnauthorizedAccessException("The authenticated user is inactive or unavailable.");
        return new CallerContext(schema, canonicalEmail.Trim().ToLowerInvariant());
    }

    private static async Task UpsertProgressAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction? transaction,
        CallerContext caller,
        int currentIndex,
        CancellationToken cancellationToken)
    {
        const string sql = """
            INSERT INTO livegen.ai_form_trainer_progress
                (user_schema_name, user_email, current_prompt_index)
            VALUES (@schema, @email, @currentIndex)
            ON CONFLICT (user_schema_name, user_email)
            DO UPDATE SET
                current_prompt_index = EXCLUDED.current_prompt_index,
                updated_at = CURRENT_TIMESTAMP;
            """;
        await using var command = new NpgsqlCommand(sql, connection, transaction);
        AddCallerParameters(command, caller);
        command.Parameters.AddWithValue("@currentIndex", currentIndex);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private static void AddCallerParameters(NpgsqlCommand command, CallerContext caller)
    {
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@email", caller.Email);
    }

    private static void ValidateCurrentIndex(int currentIndex)
    {
        if (currentIndex < 0 || currentIndex >= PromptCount)
            throw new ArgumentException($"Current prompt index must be between 0 and {PromptCount - 1}.");
    }

    private static void ValidatePromptId(string promptId)
    {
        if (string.IsNullOrWhiteSpace(promptId) ||
            promptId.Length > 100 ||
            promptId.Any(character => !char.IsAsciiLetterOrDigit(character) && character != '-' && character != '_'))
        {
            throw new ArgumentException("Prompt ID must contain only letters, numbers, hyphens, or underscores.");
        }
    }

    private static string ValidateSchema(JsonElement schema)
    {
        if (schema.ValueKind != JsonValueKind.Object)
            throw new ArgumentException("Reviewed schema must be a JSON object.");

        var hasFields = schema.TryGetProperty("fields", out var fields) && fields.ValueKind == JsonValueKind.Array;
        var hasSections = schema.TryGetProperty("sections", out var sections) && sections.ValueKind == JsonValueKind.Array;
        if ((!hasFields || fields.GetArrayLength() == 0) &&
            (!hasSections || sections.GetArrayLength() == 0))
        {
            throw new ArgumentException("Reviewed schema must contain a non-empty fields or sections array.");
        }

        var schemaJson = schema.GetRawText();
        if (schemaJson.Length > MaximumSchemaCharacters)
            throw new ArgumentException("Reviewed schema exceeds the 2 MB storage limit.");
        return schemaJson;
    }

    private sealed record CallerContext(string Schema, string Email);
}
