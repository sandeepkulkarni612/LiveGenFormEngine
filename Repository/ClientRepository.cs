using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Diagnostics;

namespace LiveGenFormEngineServer.Repository
{
    public class ClientRepository
    {

        private readonly PgSqlQueryExecutor _repo;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;

        public ClientRepository(PgSqlQueryExecutor repo, IHeaderTokenValidationService headerTokenValidationService)
        {
            _repo = repo;
            _headerTokenValidationService = headerTokenValidationService;
        }

        // SELECT
        public async Task<List<Dictionary<string, object>>> GetClientsAsync()
        {
            string userEmail = _headerTokenValidationService.GetUserEmail();
            string sql = @"
                            SELECT
                                record_id,
                                client_id,
                                client_code,
                                form_name,
                                form_code,
                                form_version,
                                email,
                                mobile,
                                is_active,
                                is_delete,
                                created_date
                            FROM livegen.client
                            WHERE is_delete = false
                              AND email = @userEmail
                            ORDER BY id DESC;";

            return await _repo.QueryListAsync(sql, new NpgsqlParameter("@userEmail", userEmail));
        }

        // GET BY ID
        public async Task<Dictionary<string, object>?> GetClientByIdAsync(string recordId)
        {
            try
            {
                string sql = @"
                                SELECT
                                    record_id,
                                    client_id,
                                    client_code,
                                    form_name,
                                    form_code,
                                    form_version,
                                    email,
                                    mobile,
                                    is_active,
                                    is_delete,
                                    created_date
                                FROM livegen.client
                                WHERE record_id = @recordId
                                  AND is_delete = false
                                LIMIT 1;";

                var list = await _repo.QueryListAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));

                return list.FirstOrDefault();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }


        }

        // INSERT 
        public async Task<Dictionary<string, object>> InsertClientAsync(Dictionary<string, object> data)
        {
            string checkAlreadyExists = @"
                                          SELECT record_id
                                          FROM livegen.client
                                          WHERE email = @email
                                            AND is_delete = false
                                          ORDER BY id DESC
                                          LIMIT 1;";

            var alreadyExistsResult = await _repo.ScalarAsync(
                                                                checkAlreadyExists,
                                                                new NpgsqlParameter("@client_code", data["ClientCode"].ToString()),
                                                                new NpgsqlParameter("@email", data["Email"].ToString())
                                                              );

            if (alreadyExistsResult == null)
            {
                // Safe to insert
                _repo.ApplyPasswordRule(data);
                _repo.ApplyCommonDefaults(data, true);

                string insertResult = await _repo.DynamicInsertAsync("livegen", "client", data);

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "Client created successfully" },
                    { ApiResultKeys.ResultGuid, insertResult }
                };
            }
            else
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Client already exists" },
                    { ApiResultKeys.ResultGuid, alreadyExistsResult }
                };
            }
        }


        // UPDATE
        public async Task<Dictionary<string, object>> UpdateClientAsync(Dictionary<string, object> data)
        {
            string checkAlreadyExists = @"
                                          SELECT record_id
                                          FROM livegen.client
                                          WHERE client_code = @client_code
                                            AND email = @email
                                            AND is_delete = false
                                          ORDER BY id DESC
                                          LIMIT 1;";

            object alreadyExistsResult = await _repo.ScalarAsync(
                checkAlreadyExists,
                new NpgsqlParameter("@client_code", data["ClientCode"].ToString()),
                new NpgsqlParameter("@email", data["Email"].ToString())
            );

            if (alreadyExistsResult == null)
            {
                // Safe to insert
                //_repo.ApplyPasswordRule(data);
                //_repo.ApplyCommonDefaults(data, true);

                int insertResult = await _repo.DynamicUpdateAsync("livegen", "client", data);

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "Client created successfully" },
                    { ApiResultKeys.ResultGuid, insertResult }
                };
            }
            else
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Client already exists" },
                    { ApiResultKeys.ResultGuid, alreadyExistsResult }
                };
            }
        }

        // DELETE (Soft)
        public async Task<Dictionary<string, object>> DeleteClientAsync(string recordId)
        {
            try
            {
                if (!Guid.TryParse(recordId, out Guid clientGuid))
                {
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "Invalid RecordId format" }
                    };
                }

                string sql = @"
                                UPDATE livegen.client
                                SET
                                    is_delete = true,
                                    is_active = false,
                                    updated_date = CURRENT_TIMESTAMP
                                WHERE record_id = @recordId
                                  AND is_delete = false;";

                int rowsAffected = await _repo.ExecuteAsync(sql, new NpgsqlParameter("@recordId", clientGuid));

                if (rowsAffected == 0)
                {
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "Client not found or already deleted" }
                    };
                }

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "Client deleted successfully" },
                    { ApiResultKeys.RowsAffected, rowsAffected },
                    { ApiResultKeys.RecordId, recordId }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in DeleteClientAsync: {ex}");
                throw;
            }
        }


    }
}
