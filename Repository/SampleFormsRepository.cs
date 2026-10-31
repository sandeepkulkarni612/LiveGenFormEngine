using LiveGenFormEngineServer.Connections;
using Npgsql;
using NpgsqlTypes;

namespace LiveGenFormEngineServer.Repositories;

public sealed record SampleFormRecord(
    string FormCode,
    string Name,
    string Description,
    string Icon,
    string SchemaJson,
    int SortOrder);

public interface ISampleFormsRepository
{
    Task<IReadOnlyList<SampleFormRecord>> GetAllAsync(CancellationToken cancellationToken);
    Task<SampleFormRecord?> GetByCodeAsync(string formCode, CancellationToken cancellationToken);
    Task<SampleFormRecord> CreateAsync(
        string formCode,
        string name,
        string description,
        string icon,
        string schemaJson,
        CancellationToken cancellationToken);
}

public sealed class SampleFormsRepository(SqlConnectionService sqlConnectionService) : ISampleFormsRepository
{
    private readonly string _connectionString = sqlConnectionService.GetConnectionString();

    public async Task<IReadOnlyList<SampleFormRecord>> GetAllAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT form_code, name, description, icon, schema_json::text, sort_order
            FROM livegen.sample_forms
            WHERE is_active = TRUE
            ORDER BY sort_order, name;
            """;

        var forms = new List<SampleFormRecord>();
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        while (await reader.ReadAsync(cancellationToken))
        {
            forms.Add(new SampleFormRecord(
                reader.GetString(0),
                reader.GetString(1),
                reader.GetString(2),
                reader.GetString(3),
                reader.GetString(4),
                reader.GetInt32(5)));
        }

        return forms;
    }

    public async Task<SampleFormRecord?> GetByCodeAsync(
        string formCode,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT form_code, name, description, icon, schema_json::text, sort_order
            FROM livegen.sample_forms
            WHERE form_code = @form_code AND is_active = TRUE;
            """;

        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("form_code", formCode);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        return await reader.ReadAsync(cancellationToken)
            ? new SampleFormRecord(
                reader.GetString(0),
                reader.GetString(1),
                reader.GetString(2),
                reader.GetString(3),
                reader.GetString(4),
                reader.GetInt32(5))
            : null;
    }

    public async Task<SampleFormRecord> CreateAsync(
        string formCode,
        string name,
        string description,
        string icon,
        string schemaJson,
        CancellationToken cancellationToken)
    {
        const string sql = """
            INSERT INTO livegen.sample_forms
                (form_code, name, description, icon, schema_json, sort_order, is_active)
            VALUES
                (@form_code, @name, @description, @icon, @schema_json,
                 (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM livegen.sample_forms), TRUE)
            RETURNING form_code, name, description, icon, schema_json::text, sort_order;
            """;

        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("form_code", formCode);
        command.Parameters.AddWithValue("name", name);
        command.Parameters.AddWithValue("description", description);
        command.Parameters.AddWithValue("icon", icon);
        command.Parameters.Add("schema_json", NpgsqlDbType.Jsonb).Value = schemaJson;
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        await reader.ReadAsync(cancellationToken);

        return new SampleFormRecord(
            reader.GetString(0),
            reader.GetString(1),
            reader.GetString(2),
            reader.GetString(3),
            reader.GetString(4),
            reader.GetInt32(5));
    }
}
