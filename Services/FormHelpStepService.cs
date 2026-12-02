using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using Npgsql;

namespace LiveGenFormEngineServer.Services;

public interface IFormHelpStepService
{
    Task<IReadOnlyList<FormHelpStepResponse>> GetByFormAsync(
        string formCode,
        CancellationToken cancellationToken);
    Task<FormHelpStepResponse?> GetByIdAsync(Guid recordId, CancellationToken cancellationToken);
    Task<FormHelpStepResponse> CreateAsync(
        CreateFormHelpStepRequest request,
        CancellationToken cancellationToken);
    Task<FormHelpStepResponse?> UpdateAsync(
        Guid recordId,
        UpdateFormHelpStepRequest request,
        CancellationToken cancellationToken);
    Task<bool> DeleteAsync(Guid recordId, CancellationToken cancellationToken);
}

public sealed class FormHelpStepService(
    SqlConnectionService connectionService,
    IHeaderTokenValidationService tokenService) : IFormHelpStepService
{
    private const string CreateTableSql = """
        CREATE SCHEMA IF NOT EXISTS livegen;
        CREATE TABLE IF NOT EXISTS livegen.form_help_steps
        (
            record_id UUID PRIMARY KEY,
            user_schema_name TEXT NOT NULL,
            form_code TEXT NOT NULL,
            step_order INTEGER NOT NULL CHECK (step_order > 0),
            title VARCHAR(200) NOT NULL,
            content_html TEXT NOT NULL,
            tips TEXT NOT NULL DEFAULT '',
            created_by TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_by TEXT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        ALTER TABLE livegen.form_help_steps
            ADD COLUMN IF NOT EXISTS tips TEXT NOT NULL DEFAULT '';
        CREATE INDEX IF NOT EXISTS ix_form_help_steps_tenant_form_order
            ON livegen.form_help_steps (user_schema_name, form_code, step_order, created_at);
        """;

    private static readonly SemaphoreSlim TableInitializationLock = new(1, 1);
    private static bool _tableInitialized;
    private readonly string _connectionString = connectionService.GetConnectionString();

    public async Task<IReadOnlyList<FormHelpStepResponse>> GetByFormAsync(
        string formCode,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(formCode))
            throw new ArgumentException("A form code is required.", nameof(formCode));

        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        await EnsureFormExistsAsync(connection, caller.Schema, formCode, cancellationToken);

        const string sql = """
            SELECT record_id, form_code, step_order, title, content_html, tips, created_at, updated_at
            FROM livegen.form_help_steps
            WHERE user_schema_name = @schema
              AND form_code = @formCode
            ORDER BY step_order, created_at, record_id;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@formCode", formCode.Trim());
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        var steps = new List<FormHelpStepResponse>();
        while (await reader.ReadAsync(cancellationToken))
            steps.Add(ReadStep(reader));
        return steps;
    }

    public async Task<FormHelpStepResponse?> GetByIdAsync(
        Guid recordId,
        CancellationToken cancellationToken)
    {
        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);

        const string sql = """
            SELECT record_id, form_code, step_order, title, content_html, tips, created_at, updated_at
            FROM livegen.form_help_steps
            WHERE user_schema_name = @schema
              AND record_id = @recordId
            LIMIT 1;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@recordId", recordId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        return await reader.ReadAsync(cancellationToken) ? ReadStep(reader) : null;
    }

    public async Task<FormHelpStepResponse> CreateAsync(
        CreateFormHelpStepRequest request,
        CancellationToken cancellationToken)
    {
        var contentHtml = request.ContentHtml?.Trim() ?? string.Empty;
        var tips = request.Tips?.Trim() ?? string.Empty;
        ValidateStep(request.Title, contentHtml, tips);
        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        await EnsureFormExistsAsync(connection, caller.Schema, request.FormCode, cancellationToken);

        const string sql = """
            INSERT INTO livegen.form_help_steps
                (record_id, user_schema_name, form_code, step_order, title, content_html, tips,
                 created_by, updated_by)
            VALUES
                (@recordId, @schema, @formCode, @stepOrder, @title, @contentHtml, @tips,
                 @email, @email)
            RETURNING record_id, form_code, step_order, title, content_html, tips, created_at, updated_at;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        var recordId = Guid.NewGuid();
        command.Parameters.AddWithValue("@recordId", recordId);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@formCode", request.FormCode.Trim());
        command.Parameters.AddWithValue("@stepOrder", request.StepOrder);
        command.Parameters.AddWithValue("@title", request.Title.Trim());
        command.Parameters.AddWithValue("@contentHtml", contentHtml);
        command.Parameters.AddWithValue("@tips", tips);
        command.Parameters.AddWithValue("@email", caller.Email);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("The help step was not created.");
        return ReadStep(reader);
    }

    public async Task<FormHelpStepResponse?> UpdateAsync(
        Guid recordId,
        UpdateFormHelpStepRequest request,
        CancellationToken cancellationToken)
    {
        var contentHtml = request.ContentHtml?.Trim() ?? string.Empty;
        var tips = request.Tips?.Trim() ?? string.Empty;
        ValidateStep(request.Title, contentHtml, tips);
        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);

        const string sql = """
            UPDATE livegen.form_help_steps
            SET step_order = @stepOrder,
                title = @title,
                content_html = @contentHtml,
            tips = @tips,
                updated_by = @email,
                updated_at = CURRENT_TIMESTAMP
            WHERE user_schema_name = @schema
              AND record_id = @recordId
            RETURNING record_id, form_code, step_order, title, content_html, tips, created_at, updated_at;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@recordId", recordId);
        command.Parameters.AddWithValue("@stepOrder", request.StepOrder);
        command.Parameters.AddWithValue("@title", request.Title.Trim());
        command.Parameters.AddWithValue("@contentHtml", contentHtml);
        command.Parameters.AddWithValue("@tips", tips);
        command.Parameters.AddWithValue("@email", caller.Email);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        return await reader.ReadAsync(cancellationToken) ? ReadStep(reader) : null;
    }

    public async Task<bool> DeleteAsync(Guid recordId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenConnectionAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);

        const string sql = """
            DELETE FROM livegen.form_help_steps
            WHERE user_schema_name = @schema
              AND record_id = @recordId;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@recordId", recordId);
        return await command.ExecuteNonQueryAsync(cancellationToken) > 0;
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
        if (_tableInitialized)
            return;

        await TableInitializationLock.WaitAsync(cancellationToken);
        try
        {
            if (_tableInitialized)
                return;

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);
            await using var command = new NpgsqlCommand(CreateTableSql, connection);
            await command.ExecuteNonQueryAsync(cancellationToken);
            _tableInitialized = true;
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
        return new CallerContext(canonicalEmail, schema);
    }

    private static async Task EnsureFormExistsAsync(
        NpgsqlConnection connection,
        string schema,
        string formCode,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT EXISTS
            (
                SELECT 1
                FROM livegen.form_css f
                WHERE f.form_code = @formCode
                  AND f.is_active = TRUE
                  AND COALESCE(f.is_delete, FALSE) = FALSE
                  AND EXISTS
                  (
                      SELECT 1
                      FROM livegen.user_registration ur
                      WHERE ur.user_schema_name = @schema
                        AND LOWER(TRIM(COALESCE(ur.email, ''))) =
                            LOWER(TRIM(COALESCE(f.created_by, '')))
                        AND ur.is_delete = FALSE
                  )
            );
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", schema);
        command.Parameters.AddWithValue("@formCode", formCode.Trim());
        var exists = (bool)(await command.ExecuteScalarAsync(cancellationToken) ?? false);
        if (!exists)
            throw new KeyNotFoundException("The selected form was not found or is not available in this tenant.");
    }

    private static void ValidateStep(string title, string? contentHtml, string? tips)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("A step title is required.", nameof(title));
        if (title.Trim().Length > 200)
            throw new ArgumentException("Step title cannot exceed 200 characters.", nameof(title));
        if (contentHtml?.Length > 200000)
            throw new ArgumentException("Step content cannot exceed 200,000 characters.", nameof(contentHtml));
        if (tips?.Length > 20000)
            throw new ArgumentException("Step tips cannot exceed 20,000 characters.", nameof(tips));
    }

    private static FormHelpStepResponse ReadStep(NpgsqlDataReader reader) =>
        new(
            reader.GetGuid(0),
            reader.GetString(1),
            reader.GetInt32(2),
            reader.GetString(3),
            reader.GetString(4),
            reader.GetString(5),
            reader.GetFieldValue<DateTimeOffset>(6),
            reader.GetFieldValue<DateTimeOffset>(7));

    private sealed record CallerContext(string Email, string Schema);
}
