using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Utilities;
using Npgsql;
using NpgsqlTypes;

namespace LiveGenFormEngineServer.UtilityHelper
{
    public class ClientHelperUitilityService
    {
        string _connectionString = "";
        DataConversionHelper _dataConversionHelper;
        SqlConnectionService _sqlConnectionService;
        KeyCaseConverter _keyCaseConverter;
        public ClientHelperUitilityService(SqlConnectionService sqlConnectionService, DataConversionHelper dataConversionHelper, KeyCaseConverter keyCaseConverter  )
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _dataConversionHelper = dataConversionHelper;
            _keyCaseConverter = keyCaseConverter;
        }

        public async Task<List<Dictionary<string, object>>> GetClientDetails(string clientCode)
        {
            string sql = $@" SELECT * FROM livegen.client WHERE client_code = @param LIMIT 1 ";

            var result = new List<Dictionary<string, object>>();

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, connection);

            // ---------- PARAMETERS ----------
            cmd.Parameters.AddRange(new[]
            {
                        new NpgsqlParameter("@param", NpgsqlDbType.Text)
                        {
                            Value = clientCode
                        }
            });
            // ---------- DATA QUERY ----------
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                var row = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);

                for (int i = 0; i < reader.FieldCount; i++)
                {
                    row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                }

                result.Add(row);
            }

            result = _keyCaseConverter.ListConvertToPascalCase(result);

            return result;
        }
    }
}
