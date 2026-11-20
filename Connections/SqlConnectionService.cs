using Microsoft.Extensions.Configuration;
using System.Configuration;

namespace LiveGenFormEngineServer.Connections
{
    public interface ISqlConnectionService
    {
        string GetConnectionString();
    }

    // Issue: The method `GetSqlConnection` returns a string, which is the connection string itself. 
    // However, the method name implies it should return an actual SqlConnection object or a connection instance.
    // This could lead to confusion or misuse of the service.

    public class SqlConnectionService : ISqlConnectionService
    {
        private readonly string _connectionString;

        public SqlConnectionService(IConfiguration configuration)
        {
            if (configuration == null)
            {
                throw new ArgumentNullException(nameof(configuration), "Configuration cannot be null.");
            }

            _connectionString = configuration.GetConnectionString("DefaultConnection")
                                ?? configuration.GetConnectionString("PostgresConnection")
                                ?? throw new InvalidOperationException("Connection string 'DefaultConnection' or 'PostgresConnection' is not configured.");
        }

        // Suggested Fix: Rename the method to `GetConnectionString` to better reflect its purpose.
        public string GetConnectionString()
        {
            return _connectionString;
        }
    }

}
