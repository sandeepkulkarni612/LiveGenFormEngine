using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Diagnostics;

namespace LiveGenFormEngineServer.Repository
{
    public class UserRegistrationRepository
    {

        private readonly string _connectionString;
        private readonly PasswordHashService _passwordHashService;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private Login _commonPayload;

        public UserRegistrationRepository(SqlConnectionService sqlConnectionService, PasswordHashService passwordHashService, PgSqlQueryExecutor pgSqlQueryExecutor)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _passwordHashService = passwordHashService; 
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
        }

        // SELECT
        public async Task<List<Dictionary<string, object>>> GetUsersAsync()
        {
            try
            {
                string sql = @"
                                SELECT
                                    record_id,
                                    client_id,
                                    client_code,
                                    first_name,
                                    last_name,
                                    email,
                                    mobile_number,
                                    phone_number,
                                    gender,
                                    date_of_birth,
                                    permanent_address,
                                    current_address,
                                    city,
                                    state,
                                    country,
                                    zip_code,
                                    role,
                                    status,
                                    is_email_verified,
                                    is_phone_verified,
                                    is_active,
                                    registration_date,
                                    last_login_date
                                FROM livegen.user_registration
                                WHERE is_delete = false
                                ORDER BY id DESC;";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql);
                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }
        }

        // GET BY ID
        public async Task<Dictionary<string, object>?> GetUserByIdAsync(string recordId)
        {
            try
            {
                string sql = @"
                                SELECT
                                    record_id,
                                    client_id,
                                    client_code,
                                    first_name,
                                    last_name,
                                    email,
                                    mobile_number,
                                    phone_number,
                                    gender,
                                    date_of_birth,
                                    permanent_address,
                                    current_address,
                                    city,
                                    state,
                                    country,
                                    zip_code,
                                    role,
                                    status,
                                    is_email_verified,
                                    is_phone_verified,
                                    is_active,
                                    registration_date,
                                    last_login_date
                                FROM livegen.user_registration
                                WHERE record_id = @recordId
                                  AND is_delete = false
                                LIMIT 1;";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));

                return list.FirstOrDefault();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

        }

        public async Task<Dictionary<string, object>> InsertUserAsync(Dictionary<string, object> data)
        {

            string checkAlreadyExists = @"
                                          SELECT record_id
                                          FROM livegen.user_registration
                                          WHERE email = @email
                                            AND is_delete = false
                                          ORDER BY id DESC
                                          LIMIT 1;";

            var alreadyExistsResult = await _pgSqlQueryExecutor.ScalarAsync(
                                                                checkAlreadyExists,
                                                                new NpgsqlParameter("@email", data["Email"].ToString())
                                                              );

            if (alreadyExistsResult == null)
            {
                // Safe to insert
                _pgSqlQueryExecutor.ApplyPasswordRule(data);
                _pgSqlQueryExecutor.ApplyCommonDefaults(data, true);
                string checkCreatedSchema = await _pgSqlQueryExecutor.GenerateUniqueSchemaAsync(data, true);

                string insertResult = await _pgSqlQueryExecutor.DynamicInsertAsync("livegen", "user_registration", data);

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "User created successfully" },
                    { ApiResultKeys.ResultGuid, insertResult }
                };
            }
            else
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "User already exists" },
                    { ApiResultKeys.ResultGuid, alreadyExistsResult }
                };
            }

        }

        // UPDATE
        public async Task<Dictionary<string, object>> UpdateUserAsync(Dictionary<string, object> data)
        {

            string checkAlreadyExists = @"
                                          SELECT record_id
                                          FROM livegen.user_registration
                                          WHERE email = @email
                                            AND is_delete = false
                                          ORDER BY id DESC
                                          LIMIT 1;";

            object alreadyExistsResult = await _pgSqlQueryExecutor.ScalarAsync( checkAlreadyExists,
                                                                  new NpgsqlParameter("@email", data["Email"].ToString())
                                                                );

            if (alreadyExistsResult == null)
            {
                // Safe to insert
                //_pgSqlQueryExecutor.ApplyPasswordRule(data);
                _pgSqlQueryExecutor.ApplyCommonDefaults(data, true);

                int insertResult = await _pgSqlQueryExecutor.DynamicUpdateAsync("livegen", "user_registration", data);

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "User updated successfully" },
                    { ApiResultKeys.ResultGuid, insertResult }
                };
            }
            else
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "User already exists" },
                    { ApiResultKeys.ResultGuid, alreadyExistsResult }
                };
            }
        }

        // DELETE (Soft)
        public async Task<Dictionary<string, object>> DeleteUserAsync(string recordId)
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
                               UPDATE livegen.user_registration
                               SET
                                   is_delete = true,
                                   is_active = false,
                                   updated_date = CURRENT_TIMESTAMP,
                                   updated_by = 'system'
                               WHERE record_id = @recordId;";

                int rowsAffected = await _pgSqlQueryExecutor.ExecuteAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));

                if (rowsAffected == 0)
                {
                    return new Dictionary<string, object>
                    {
                        { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                        { ApiResultKeys.ResultMessage, "User not found or already deleted" }
                    };
                }

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "User deleted successfully" },
                    { ApiResultKeys.RowsAffected, rowsAffected },
                    { ApiResultKeys.RecordId, recordId }
                };
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in InsertUserAsync: {ex.Message}");
                throw;
            }
        }
       
    }
}

//Sample insert request

//{

//    "FirstName": "sandeep",
//      "LastName": "kulkarni",
//      "Email": "sandeep.kulkarni@qubesense.com",
//      "MobileNumber": "9975263368",
//      "PhoneNumber": "9975263368",
//      "Gender": "male",
//      "DateOfBirth": "1990-05-10",
//      "PermanentAddress": "Pune",
//      "CurrentAddress": "Pune",
//      "City": "Pune",
//      "State": "Maharashtra",
//      "Country": "India",
//      "ZipCode": 411023,
//      "Role": "Admin",
//        "Password": "9975263368"
//    }


