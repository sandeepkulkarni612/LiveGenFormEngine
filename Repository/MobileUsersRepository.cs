using DocumentFormat.OpenXml.Drawing.Charts;
using DocumentFormat.OpenXml.Spreadsheet;
using DocumentFormat.OpenXml.Wordprocessing;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Npgsql;
using NpgsqlTypes;
using System.Data;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using static Microsoft.ApplicationInsights.MetricDimensionNames.TelemetryContext;

namespace LiveGenFormEngineServer.Repository
{

    public interface IMobileUsersRepository
    {
        Task<List<Dictionary<string, object>>> GetAllMobileUsersRepository();
        Task<List<Dictionary<string, object>>> GetByRecordIdRepository(string RecordId);
        Task<List<Dictionary<string, object>>> InsertNewMobileUserRepository(UserRegistration userRegistration);
        Task<List<Dictionary<string, object>>> UpdateMobileUserByRecordIdRepository(UserRegistration userRegistration);
        Task<List<Dictionary<string, object>>> DeleteMobileUserByRecordIdRepository(string RecordId, string DeletingUser);

        Task<List<Dictionary<string, object>>> GetAllMobileJobRepository();
        Task<List<Dictionary<string, object>>> GetMobileJobByRecordIdRepository(string RecordId);
        Task<List<Dictionary<string, object>>> GetListOfAllMobileJobsAssignedByUserRepository(string user);
        Task<List<Dictionary<string, object>>> InsertNewMobileJobRepository(CommonPayload userRegistration);

        Task<List<Dictionary<string, object>>> UpdateMobileJobByRecordIdRepository(CommonPayload userRegistration);
        Task<List<Dictionary<string, object>>> UpdateMobileJobUserOnlyByRecordIdRepository(CommonPayload userRegistration);

        Task<List<Dictionary<string, object>>> DeleteMobileJobByRecordIdRepository(string RecordId);
        Task<List<Dictionary<string, object>>> RegisterLicensesCodeRepository(string RecordId);



        //Task<List<FormNames>> GetListOfAllFormNamesRepository();
    }

    public class MobileUsersRepository : IMobileUsersRepository
    {

        private readonly string _connectionString;
        private readonly DataConversionHelper _dataConversionHelper;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly PasswordHashService _passwordHashService;
        private readonly JwtTokenGenerationService _jwtTokenGenerationService;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        private readonly SecretsKeyGenerator _secretsKeyGenerator;
        string errorMessage = "";
        private readonly bool prodUrl = true;
        private readonly EmailRepository _emailRepository;


        public MobileUsersRepository(SqlConnectionService sqlConnectionService, PasswordHashService passwordHashService, JwtTokenGenerationService jwtTokenGenerationService,
                AngularHostedService angularHostedService, IHeaderTokenValidationService headerTokenValidationService, EmailRepository emailRepository,
                DataConversionHelper dataConversionHelper, PgSqlQueryExecutor pgSqlQueryExecutor, SecretsKeyGenerator secretsKeyGenerator)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _passwordHashService = passwordHashService;
            _jwtTokenGenerationService = jwtTokenGenerationService;
            _headerTokenValidationService = headerTokenValidationService;
            prodUrl = angularHostedService.prod;
            _dataConversionHelper = dataConversionHelper;
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _secretsKeyGenerator = secretsKeyGenerator;
            _emailRepository = emailRepository;

        }
        public async Task<List<Dictionary<string, object>>> GetAllMobileUsersRepository()
        {
            try
            {
                string sql = @" SELECT * FROM livegen.mobile_users where is_active=true ORDER BY id ASC ";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql);
                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }

        }

        public async Task<List<Dictionary<string, object>>> GetByRecordIdRepository(string RecordId)
        {
            try
            {
                string sql = @" SELECT * FROM livegen.mobile_users where record_id = @record_id ";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql);

                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }

        }

        public async Task<List<Dictionary<string, object>>> CheckUserIsExitsOrNot(string userEmail)
        {
            try
            {
                string sql = @" SELECT * FROM livegen.mobile_users where email = @userEmail and is_active= true ";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@userEmail", userEmail));

                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }

        }

        public async Task<List<Dictionary<string, object>>> InsertNewMobileUserRepository(UserRegistration userRegistration)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            string loggedInUser = _headerTokenValidationService.GetUserEmail();

            var checkUser = await CheckUserIsExitsOrNot(userRegistration.Email);

            if (checkUser.Count == 0)
            {

                string password = PasswordHashService.GeneratePassword(21);

                userRegistration.PasswordHash = _passwordHashService.PasswordConvertInHashAndSalt(password).PasswordHash;
                userRegistration.PasswordSalt = _passwordHashService.PasswordConvertInHashAndSalt(password).PasswordSalt;

                try
                {
                    string insertMobileUser = @"
                        INSERT INTO livegen.mobile_users
                        (
                            
                            client_id, client_code, form_name, form_code, user_email, is_active, is_delete, created_by,
                            first_name, last_name, email, mobile_number, password_hash, password_salt,
                            license_code,  user_active, is_registered
                        )
                        VALUES
                        (
                            @clientId, @clientCode, @formName, @formCode, @userEmail, true,  false, @createdBy,
                            @firstName,  @lastName,  @email,  @mobileNumber,  @passwordHash,  @passwordSalt,
                            @licenseCode,  @userActive, @isRegistered
                        ) RETURNING record_id;
                    ";

                    //@licenseActiveDate, @licenseRegisterDate, @licenseExpiryDate,
                    //, license_active_date, license_register_date, license_expiry_date

                    await using var conn = new NpgsqlConnection(_connectionString);
                    await conn.OpenAsync();

                    await using var cmd = new NpgsqlCommand(insertMobileUser, conn);

                    // ---------- Common Fields ----------

                    cmd.Parameters.Add("@clientId", NpgsqlDbType.Integer).Value = 1001;
                    cmd.Parameters.Add("@clientCode", NpgsqlDbType.Text).Value = "SAND";

                    cmd.Parameters.Add("@formName", NpgsqlDbType.Text).Value = "MOBILEUSER";
                    cmd.Parameters.Add("@formCode", NpgsqlDbType.Text).Value = "MBUR";

                    cmd.Parameters.Add("@userEmail", NpgsqlDbType.Text).Value = loggedInUser;

                    cmd.Parameters.Add("@createdBy", NpgsqlDbType.Text).Value = loggedInUser;

                    // ---------- Mobile User Fields ----------
                    cmd.Parameters.Add("@firstName", NpgsqlDbType.Text).Value = userRegistration.FirstName;
                    cmd.Parameters.Add("@lastName", NpgsqlDbType.Text).Value = userRegistration.LastName;
                    cmd.Parameters.Add("@email", NpgsqlDbType.Text).Value = userRegistration.Email;
                    cmd.Parameters.Add("@mobileNumber", NpgsqlDbType.Text).Value = userRegistration.MobileNumber;

                    cmd.Parameters.Add("@passwordHash", NpgsqlDbType.Text).Value = userRegistration.PasswordHash;
                    cmd.Parameters.Add("@passwordSalt", NpgsqlDbType.Text).Value = userRegistration.PasswordSalt;

                    string checkLicenseExitsOrNot;
                    string result;

                    do
                    {
                        checkLicenseExitsOrNot = _secretsKeyGenerator.GenerateSecureLicenseKeyForMobileApp();

                        result = await _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                            "MobileUsers",
                            "LicenseCode",
                            "LicenseCode",
                            checkLicenseExitsOrNot
                        );

                    }
                    while (!string.IsNullOrEmpty(result));

                    // Now this is guaranteed unique
                    string uniqueLicenseCode = checkLicenseExitsOrNot;

                    cmd.Parameters.Add("@licenseCode", NpgsqlDbType.Text).Value = uniqueLicenseCode;

                    //cmd.Parameters.Add("@licenseActiveDate", NpgsqlDbType.Timestamp).Value = licenseActiveDate ?? (object)DBNull.Value;

                    //cmd.Parameters.Add("@licenseRegisterDate", NpgsqlDbType.Timestamp).Value = licenseRegisterDate ?? (object)DBNull.Value;

                    //cmd.Parameters.Add("@licenseExpiryDate", NpgsqlDbType.Timestamp).Value = licenseExpiryDate ?? (object)DBNull.Value;

                    cmd.Parameters.Add("@userActive", NpgsqlDbType.Boolean).Value = false;

                    cmd.Parameters.Add("@isRegistered", NpgsqlDbType.Boolean).Value = false;

                    var insertedRecordId = (Guid)await cmd.ExecuteScalarAsync();

                    Dictionary<string, object> data = new Dictionary<string, object>();

                    data["clientId"] = 1001;
                    data["clientCode"] = "SAND";

                    data["FormName"] = "Create User Mobile App License Code ";
                    data["FormCode"] = "LICNCODE";

                    data["UserEmail"] = loggedInUser;

                    data["ToEmail"] = userRegistration.Email;
                    data["Subject"] = "Mobile User Registration";

                    string emailBodyMatter = LicenseCodeGeneratedEmailBody(userRegistration.Email, uniqueLicenseCode);

                    data["Body"] = emailBodyMatter;

                    data["EmailCC"] = null;
                    data["EmailBCC"] = null;
                    data["EmailType"] = "MOBILE APP LIC REGISTERED";

                    data["RecordIdForTableJoin"] = insertedRecordId;


                    await _emailRepository.InsertEmailAsync(data);

                    // ---------- RESPONSE ----------
                    dataList = new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "Result", "Success" },
                            { "ResultMessage", "User created successfully" },
                            { "ResultGuid", insertedRecordId }
                        }
                    };

                }
                catch (Exception ex)
                {

                }
            }
            else
            {
                // ---------- RESPONSE ----------
                dataList = new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "Result", "Error" },
                            { "ResultMessage", "User allready exits" },
                            { "ResultGuid", "" }
                        }
                    };
            }

            return dataList;

        }

        public async Task<List<Dictionary<string, object>>> UpdateMobileUserByRecordIdRepository(UserRegistration userRegistration)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            string loggedInUser = _headerTokenValidationService.GetUserEmail();

            var checkUser = await CheckUserIsExitsOrNot(userRegistration.Email);

            if (checkUser.Count == 0)
            {

                try
                {
                    string updateMobileUser = @"
                    UPDATE livegen.mobile_users
                    SET
                        first_name = @firstName,
                        last_name = @lastName,
                        email = @email,
                        mobile_number = @mobileNumber,                   
                        updated_by =@userEmail,
                        updated_date = NOW()
                    WHERE record_id = @record_id ;
                ";

                    //password_hash = @passwordHash,
                    // password_salt = @passwordSalt,
                    // license_code = @licenseCode,
                    // user_active = @userActive,
                    // is_registered = @isRegistered,

                    await using var conn = new NpgsqlConnection(_connectionString);
                    await conn.OpenAsync();

                    await using var cmd = new NpgsqlCommand(updateMobileUser, conn);

                    // ---------- Common Fields ----------
                    //cmd.Parameters.Add("@clientId", NpgsqlDbType.Integer).Value = 1001;
                    //cmd.Parameters.Add("@clientCode", NpgsqlDbType.Text).Value = "SAND";

                    //cmd.Parameters.Add("@formName", NpgsqlDbType.Text).Value = "MOBILEUSER";
                    //cmd.Parameters.Add("@formCode", NpgsqlDbType.Text).Value = "MBUR";

                    cmd.Parameters.Add("@userEmail", NpgsqlDbType.Text).Value = loggedInUser;
                    cmd.Parameters.Add("@record_id", NpgsqlDbType.Uuid).Value = new Guid(userRegistration.RecordId);

                    // ---------- Mobile User Fields ----------
                    cmd.Parameters.Add("@firstName", NpgsqlDbType.Text).Value = userRegistration.FirstName;
                    cmd.Parameters.Add("@lastName", NpgsqlDbType.Text).Value = userRegistration.LastName;
                    cmd.Parameters.Add("@email", NpgsqlDbType.Text).Value = userRegistration.Email;
                    cmd.Parameters.Add("@mobileNumber", NpgsqlDbType.Text).Value = userRegistration.MobileNumber;

                    //cmd.Parameters.Add("@passwordHash", NpgsqlDbType.Text).Value = userRegistration.PasswordHash;
                    //cmd.Parameters.Add("@passwordSalt", NpgsqlDbType.Text).Value = userRegistration.PasswordSalt;

                    //cmd.Parameters.Add("@licenseCode", NpgsqlDbType.Text).Value = "ABCD";

                    //cmd.Parameters.Add("@userActive", NpgsqlDbType.Boolean).Value = false;
                    //cmd.Parameters.Add("@isRegistered", NpgsqlDbType.Boolean).Value = false;

                    var insertedRecordId = await cmd.ExecuteScalarAsync();

                    // ---------- RESPONSE ----------
                    dataList = new List<Dictionary<string, object>>
                {
                    new Dictionary<string, object>
                    {
                        { "Result", "Success" },
                        { "ResultMessage", "User updated successfully" },
                        { "ResultGuid", userRegistration.RecordId }
                    }
                };
                }
                catch (Exception ex)
                {

                }
            }
            else
            {
                // ---------- RESPONSE ----------
                dataList = new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "Result", "Error" },
                            { "ResultMessage", "User allready exits" },
                            { "ResultGuid", "" }
                        }
                    };
            }

            return dataList;

        }

        public async Task<List<Dictionary<string, object>>> DeleteMobileUserByRecordIdRepository(string RecordId, string DeletingUser)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            string loggedInUser = _headerTokenValidationService.GetUserEmail();

            try
            {
                string updateMobileUser = @"
                    UPDATE livegen.mobile_users mu
                    SET
                        is_active = false,
                        is_delete = true,
                        updated_by = @userEmail,
                        updated_date = NOW()
                    WHERE mu.record_id = @record_id;
                ";


                //password_hash = @passwordHash,
                // password_salt = @passwordSalt,
                // license_code = @licenseCode,
                // user_active = @userActive,
                // is_registered = @isRegistered,

                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(updateMobileUser, conn);

                // ---------- Common Fields ----------
                //cmd.Parameters.Add("@clientId", NpgsqlDbType.Integer).Value = 1001;
                //cmd.Parameters.Add("@clientCode", NpgsqlDbType.Text).Value = "SAND";

                //cmd.Parameters.Add("@formName", NpgsqlDbType.Text).Value = "MOBILEUSER";
                //cmd.Parameters.Add("@formCode", NpgsqlDbType.Text).Value = "MBUR";

                cmd.Parameters.Add("@record_id", NpgsqlDbType.Uuid).Value = new Guid(RecordId);
                cmd.Parameters.Add("@userEmail", NpgsqlDbType.Text).Value = loggedInUser;
                //cmd.Parameters.Add("@createdBy", NpgsqlDbType.Text).Value = userRegistration.Email;

                // ---------- Mobile User Fields ----------
                //cmd.Parameters.Add("@firstName", NpgsqlDbType.Text).Value = userRegistration.FirstName;
                //cmd.Parameters.Add("@lastName", NpgsqlDbType.Text).Value = userRegistration.LastName;
                //cmd.Parameters.Add("@email", NpgsqlDbType.Text).Value = userRegistration.Email;
                //cmd.Parameters.Add("@mobileNumber", NpgsqlDbType.Text).Value = userRegistration.MobileNumber;

                //cmd.Parameters.Add("@passwordHash", NpgsqlDbType.Text).Value = userRegistration.PasswordHash;
                //cmd.Parameters.Add("@passwordSalt", NpgsqlDbType.Text).Value = userRegistration.PasswordSalt;

                //cmd.Parameters.Add("@licenseCode", NpgsqlDbType.Text).Value = "ABCD";

                //cmd.Parameters.Add("@userActive", NpgsqlDbType.Boolean).Value = false;
                //cmd.Parameters.Add("@isRegistered", NpgsqlDbType.Boolean).Value = false;

                var email = await cmd.ExecuteScalarAsync();

                updateMobileUser = @"
                    UPDATE livegen.mobile_jobs
                    SET job_assigned_user = 'Unassigned',
                        updated_by = @userEmail,
                        updated_date = NOW()
                    WHERE job_assigned_user = @deletingUser and job_status = 'New';
                ";

                await using var cmd2 = new NpgsqlCommand(updateMobileUser, conn);

                cmd2.Parameters.Add("@userEmail", NpgsqlDbType.Text).Value = loggedInUser;
                cmd2.Parameters.Add("@deletingUser", NpgsqlDbType.Text).Value = DeletingUser;

                var rowaffected = await cmd2.ExecuteScalarAsync();

                // ---------- RESPONSE ----------
                dataList = new List<Dictionary<string, object>>
                {
                    new Dictionary<string, object>
                    {
                        { "Result", "Success" },
                        { "ResultMessage", "User deleted successfully" },
                        { "ResultGuid", RecordId }
                    }
                };
            }
            catch (Exception ex)
            {

            }



            return dataList;

        }

        public async Task<List<Dictionary<string, object>>> GetAllMobileJobRepository()
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            try
            {
                string sql = @" SELECT * FROM livegen.mobile_jobs where job_status = 'New' and is_active = true ";

                List<Dictionary<string, object>> result = await _pgSqlQueryExecutor.QueryListAsync(sql);

                return result;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }

        }

        public async Task<List<Dictionary<string, object>>> GetListOfAllMobileJobsAssignedByUserRepository(string user)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            var extractToken = _jwtTokenGenerationService.ValidateTheMobileTokenForJobLoading(user);

            string username = extractToken["UserName"].ToString();

            var tokendata = extractToken;

            try
            {
                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();

                    using (NpgsqlCommand command = new NpgsqlCommand("SP_MobileUsersOperations", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;
                        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GetAllAssignedMobileJobByUser" });
                        command.Parameters.Add(new NpgsqlParameter("@JobAssignedUser", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = username });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);
                            dataList = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                        }
                    }

                    await connection.CloseAsync();
                }

            }
            catch (ArgumentException ex)
            {
                errorMessage = $"Bad Request: {ex.Message}";
            }
            catch (Exception ex)
            {
                errorMessage = $"Internal Server Error: {ex.Message}";
            }

            return dataList;

        }


        public async Task<List<Dictionary<string, object>>> GetMobileJobByRecordIdRepository(string RecordId)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            try
            {
                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();

                    using (NpgsqlCommand command = new NpgsqlCommand("SP_MobileUsersOperations", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;
                        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GetMobileJobByRecordId" });
                        command.Parameters.Add(new NpgsqlParameter("@RecordId", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = RecordId });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);
                            dataList = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                        }
                    }

                    await connection.CloseAsync();
                }

            }
            catch (ArgumentException ex)
            {
                errorMessage = $"Bad Request: {ex.Message}";
            }
            catch (Exception ex)
            {
                errorMessage = $"Internal Server Error: {ex.Message}";
            }

            return dataList;

        }

        public async Task<List<Dictionary<string, object>>> InsertNewMobileJobRepository(CommonPayload commonPayload)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            string loggedInUser = _headerTokenValidationService.GetUserEmail();

            Guid recordId = Guid.Parse(commonPayload.RecordId.ToString().ToUpper());

            string formattedFromDate = Convert.ToDateTime(commonPayload.FromDate).ToString("yyyy-MM-dd");

            string formattedToDate = Convert.ToDateTime(commonPayload.ToDate).ToString("yyyy-MM-dd");

            //  1. Prepare the values
            var tableName = commonPayload.FormName;
            var action = "GETBYRECORDID";
            var recordIdValue = recordId;
            var formCode = commonPayload.FormCode;
            var userEmail = commonPayload.CreatedBy;

            List<Dictionary<string, object>> checkJobAllReadyExits = null;

            try
            {
                string sql = @" SELECT * FROM livegen.mobile_jobs where record_id_for_table_join = @record_id and job_status = 'New' and is_active = true";

                checkJobAllReadyExits = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@record_id", recordIdValue.ToString()));

            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                throw;
            }


            if (checkJobAllReadyExits.Count == 0)
            {

                string siteUrl = "";

                if (prodUrl)
                {
                    siteUrl = "https://livegenformengine.com/api/FormOperations/ExecuteOperationByLink";
                }
                else
                {
                    siteUrl = "https://localhost:7257/api/FormOperations/ExecuteOperationByLink";
                }

                //  3. Convert to query string URL
                var apiUrl = siteUrl +
                             $"?TableName={Uri.EscapeDataString(tableName)}" +
                             $"&Action={action}" +
                             $"&RecordId={recordIdValue}" +
                             $"&JsonData=" +
                             $"&ClientCode=" +
                             $"&FormCode={Uri.EscapeDataString(formCode)}" +
                             $"&UserEmail={Uri.EscapeDataString(userEmail)}" +
                             $"&FromDate={formattedFromDate}" +
                             $"&ToDate={formattedToDate}";

                //  This is your final clickable link
                string finalLink = apiUrl;


                long insertedId = 0;

                try
                {
                    string query = @"
                    INSERT INTO livegen.mobile_jobs
                    (
                        client_id, client_code, form_name, form_code,user_email, is_active, is_delete, created_by, job_status, job_note, job_link, job_assigned_user, job_information, record_id_for_table_join,
                        job_submission_end_date
                    )
                    VALUES
                    (
                        @clientId, @clientCode, @formName, @formCode, @userEmail, true, false, @createdBy, @jobStatus, @jobNote, @jobLink, @jobAssignedUser, @jobInformation, @recordId,
                        @jobSubmissionEndDate
                    )
                     RETURNING record_id;";

                    await using var conn = new NpgsqlConnection(_connectionString);
                    await conn.OpenAsync();

                    await using var cmd = new NpgsqlCommand(query, conn);

                    cmd.Parameters.Add("@clientId", NpgsqlDbType.Integer).Value = 1001;

                    cmd.Parameters.Add("@clientCode", NpgsqlDbType.Text).Value = "SAND";

                    cmd.Parameters.Add("@formName", NpgsqlDbType.Text).Value = commonPayload.FormName;

                    cmd.Parameters.Add("@formCode", NpgsqlDbType.Text).Value = commonPayload.FormCode;

                    cmd.Parameters.Add("@userEmail", NpgsqlDbType.Text).Value = loggedInUser;

                    cmd.Parameters.Add("@createdBy", NpgsqlDbType.Text).Value = loggedInUser;

                    cmd.Parameters.Add("@jobStatus", NpgsqlDbType.Text).Value = "New";

                    cmd.Parameters.Add("@jobNote", NpgsqlDbType.Text).Value = commonPayload.JobNote;

                    cmd.Parameters.Add("@jobLink", NpgsqlDbType.Text).Value = finalLink;

                    cmd.Parameters.Add("@jobAssignedUser", NpgsqlDbType.Text).Value = commonPayload.JobAssignedUser;

                    cmd.Parameters.Add("@jobInformation", NpgsqlDbType.Text).Value = commonPayload.JobInformation;

                    cmd.Parameters.Add("@recordId", NpgsqlDbType.Uuid).Value = new Guid(commonPayload.RecordId.ToString());

                    cmd.Parameters.Add("@jobSubmissionEndDate", NpgsqlDbType.TimestampTz).Value = DateTime.UtcNow.AddDays(7);

                    var insertedRecordId = await cmd.ExecuteScalarAsync();

                    // ---------- RESPONSE ----------
                    dataList = new List<Dictionary<string, object>>
                    {
                        new Dictionary<string, object>
                        {
                            { "Result", "Success" },
                            { "ResultMessage", "Mobile job created successfully" },
                            { "ResultGuid", insertedId }
                        }
                    };
                }
                catch (Exception ex)
                {
                    throw;
                }
            }
            else
            {
                // ---------- RESPONSE ----------
                dataList = new List<Dictionary<string, object>>
                {
                    new Dictionary<string, object>
                    {
                        { "Result", "Error" },
                        { "ResultMessage", $"Mobile job is allready assigned to {checkJobAllReadyExits[0]["JobAssignedUser"].ToString()}" },
                        { "ResultGuid", $"{checkJobAllReadyExits[0]["RecordId"].ToString()}" }
                    }
                };

            }

            return dataList;
        }

        public async Task<List<Dictionary<string, object>>> UpdateMobileJobByRecordIdRepository(CommonPayload commonPayload)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            Guid recordId = Guid.Parse(commonPayload.RecordId.ToString().ToUpper());

            try
            {
                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();

                    using (NpgsqlCommand command = new NpgsqlCommand("SP_MobileUsersOperations", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;
                        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "UpdateMobileJobByRecordId" });
                        command.Parameters.Add(new NpgsqlParameter("@RecordId", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = recordId.ToString() });
                        command.Parameters.Add(new NpgsqlParameter("@JobLink", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = commonPayload.JobLink });
                        command.Parameters.Add(new NpgsqlParameter("@JobNote", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = commonPayload.JobNote });
                        command.Parameters.Add(new NpgsqlParameter("@JobInformation", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = commonPayload.JobInformation });
                        command.Parameters.Add(new NpgsqlParameter("@JobSubmitionStartDate", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = commonPayload.JobSubmitionStartDate });
                        command.Parameters.Add(new NpgsqlParameter("@JobSubmitionEndDate", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = commonPayload.JobSubmitionEndDate });
                        command.Parameters.Add(new NpgsqlParameter("@JobAssignedUser", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = commonPayload.JobAssignedUser });

                        string loggedInUser = _headerTokenValidationService.GetUserEmail();

                        command.Parameters.Add(new NpgsqlParameter("@UpdatedBy", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = loggedInUser });

                        //command.Parameters.Add(new NpgsqlParameter("@MobileNumber", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = userRegistration.MobileNumber });
                        //command.Parameters.Add(new NpgsqlParameter("@PasswordHash", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = userRegistration.PasswordHash });
                        //command.Parameters.Add(new NpgsqlParameter("@PasswordSalt", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = userRegistration.PasswordSalt });
                        //  command.Parameters.Add(new NpgsqlParameter("@LoginWithOTP", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = userRegistration.LoginWithOTP });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);
                            dataList = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                        }
                    }

                    await connection.CloseAsync();
                }

            }
            catch (ArgumentException ex)
            {
                errorMessage = $"Bad Request: {ex.Message}";
            }
            catch (Exception ex)
            {
                errorMessage = $"Internal Server Error: {ex.Message}";
            }

            return dataList;

        }

        public async Task<List<Dictionary<string, object>>> UpdateMobileJobUserOnlyByRecordIdRepository(CommonPayload commonPayload)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            Guid recordId = Guid.Parse(commonPayload.RecordId.ToString().ToUpper());

            string loggedInUser = _headerTokenValidationService.GetUserEmail();

            try
            {
                string updateMobileUser = @"
                    UPDATE livegen.mobile_jobs
                    SET
                        job_assigned_user = @jobAssignedUser,                   
                        updated_by =@userEmail,
                        updated_date = NOW()
                    WHERE record_id = @record_id ;
                ";


                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(updateMobileUser, conn);


                cmd.Parameters.Add("@userEmail", NpgsqlDbType.Text).Value = loggedInUser;
                cmd.Parameters.Add("@record_id", NpgsqlDbType.Uuid).Value = new Guid(commonPayload.RecordId.ToString());
                cmd.Parameters.Add("@jobAssignedUser", NpgsqlDbType.Text).Value = commonPayload.JobAssignedUser;


                var rowaffected = await cmd.ExecuteScalarAsync();

                // ---------- RESPONSE ----------
                dataList = new List<Dictionary<string, object>>
                {
                    new Dictionary<string, object>
                    {
                        { "Result", "Success" },
                        { "ResultMessage", $"The job has been successfully assigned to {commonPayload.JobAssignedUser}"},
                        { "ResultGuid", commonPayload.RecordId }
                    }
                };
            }
            catch (Exception ex)
            {

            }

            return dataList;

        }

        public async Task<List<Dictionary<string, object>>> DeleteMobileJobByRecordIdRepository(string RecordId)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            Guid recordId = Guid.Parse(RecordId.ToString().ToUpper());

            string loggedInUser = _headerTokenValidationService.GetUserEmail();

            try
            {
                string updateMobileUser = @"
                    UPDATE livegen.mobile_jobs
                    SET
                        is_delete = true, is_active = false,                   
                        updated_by =@userEmail,
                        updated_date = NOW()
                    WHERE record_id = @record_id ;
                ";


                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(updateMobileUser, conn);


                cmd.Parameters.Add("@userEmail", NpgsqlDbType.Text).Value = loggedInUser;
                cmd.Parameters.Add("@record_id", NpgsqlDbType.Uuid).Value = new Guid(RecordId.ToString());

                var rowaffected = await cmd.ExecuteScalarAsync();

                // ---------- RESPONSE ----------
                dataList = new List<Dictionary<string, object>>
                {
                    new Dictionary<string, object>
                    {
                        { "Result", "Success" },
                        { "ResultMessage", "Job is deleted successfully"},
                        { "ResultGuid", RecordId }
                    }
                };
            }
            catch (Exception ex)
            {

            }
            return dataList;

        }


        public async Task<List<Dictionary<string, object>>> RegisterLicensesCodeRepository(string licenseCode)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            string loggedInUser = _headerTokenValidationService.GetUserEmail();

            string token = string.Empty;
            string refreshToken = string.Empty;
            List<Dictionary<string, object>> getLicenseDetails = new();
            List<Dictionary<string, object>> registerLicenseDetails = new();

            try
            {

                try
                {
                    string checkLicenseIsValidOrNot = @" SELECT * FROM livegen.mobile_users where license_code = @licenseCode and  is_registered = false and is_active= true ";

                    getLicenseDetails = await _pgSqlQueryExecutor.QueryListAsync(checkLicenseIsValidOrNot, new NpgsqlParameter("@licenseCode", licenseCode));

                }
                catch (Exception ex)
                {
                    Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                    throw;
                }


                if (getLicenseDetails.Count > 0)
                {
                   
                    try
                    {
                        string registerLicense = @"
                                                        UPDATE livegen.mobile_users 
                                                        SET 
                                                            user_active = true, is_registered = true,
                                                            license_active_date = NOW(), 
                                                            license_register_date = NOW(), 
                                                            license_expiry_date = NOW() + INTERVAL '1 year'
                                                        WHERE 
                                                            license_code = @licenseCode 
                                                            AND is_registered = false 
                                                            AND is_active = true
                                                        RETURNING 
                                                            license_register_date, 
                                                            license_expiry_date,
                                                            email, first_name, last_name;";


                        registerLicenseDetails = await _pgSqlQueryExecutor.QueryListAsync(registerLicense, new NpgsqlParameter("@licenseCode", licenseCode));

                    }
                    catch (Exception ex)
                    {
                        Debug.WriteLine($"Error in GetUsersAsync: {ex.Message}");
                        throw;
                    }

                    //string result = dataList[0]["Result"]?.ToString() ?? string.Empty;
                    if (registerLicenseDetails.Count > 0)
                    {
                        string userEmail = registerLicenseDetails[0]["Email"]?.ToString() ?? string.Empty;

                        DateTime licenseRegisterDate;
                        DateTime licenseExpiryDate;

                        // ✅ Safely parse dates
                        DateTime.TryParse(registerLicenseDetails[0]["LicenseRegisterDate"]?.ToString(), out licenseRegisterDate);
                        DateTime.TryParse(registerLicenseDetails[0]["LicenseExpiryDate"]?.ToString(), out licenseExpiryDate);

                        // ✅ Check success before generating token

                        token = _jwtTokenGenerationService.GenerateTokenForMobileRegister(
                             licenseCode,
                             userEmail,
                             licenseRegisterDate,
                             licenseExpiryDate
                         );

                        // Optionally, handle the generated token (log it, return it, etc.)

                        refreshToken = _jwtTokenGenerationService.GenerateToken(userEmail, userEmail);

                        Dictionary<string, object> data = new Dictionary<string, object>();

                        data["clientId"] = 1001;
                        data["clientCode"] = "SAND";

                        data["FormName"] = "Create User Mobile App License Code ";
                        data["FormCode"] = "LICREGISTERED";

                        data["UserEmail"] = loggedInUser;

                        data["ToEmail"] = userEmail;
                        data["Subject"] = "Mobile User Registration";

                        string fullName = registerLicenseDetails[0]["FirstName"]?.ToString() ?? string.Empty + " " + registerLicenseDetails[0]["LastName"]?.ToString() ?? string.Empty; 

                        string emailBodyMatter = LicenseCodeRegisteredEmailBody(fullName, licenseCode, licenseRegisterDate, licenseExpiryDate); 


                        data["Body"] = emailBodyMatter;

                        data["EmailCC"] = null;
                        data["EmailBCC"] = null;
                        data["EmailType"] = "LICENSE IS REGISTRED";

                        await _emailRepository.InsertEmailAsync(data);

                    }

                    dataList.Add(new Dictionary<string, object>
                    {
                        { "Token", token },
                        { "RefreshToken", refreshToken }
                    });
                }

            }
            catch (ArgumentException ex)
            {
                errorMessage = $"Bad Request: {ex.Message}";
            }
            catch (Exception ex)
            {
                errorMessage = $"Internal Server Error: {ex.Message}";
            }

            return dataList;

        }


        public string LicenseCodeGeneratedEmailBody(string userName, string licenseCode)
        {
            string emailMatter = $@"
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset='UTF-8'>
                </head>
                <body style='font-family: Arial, sans-serif; background-color:#f4f6f8; margin:0; padding:0;'>
                    <table width='100%' cellpadding='0' cellspacing='0' style='padding:20px 0;'>
                        <tr>
                            <td align='center'>
                                <table width='600' cellpadding='0' cellspacing='0' 
                                       style='background:#ffffff; padding:30px; border-radius:8px; box-shadow:0 0 10px rgba(0,0,0,0.05);'>
                                    
                                    <tr>
                                        <td style='font-size:16px; color:#333333;'>
                                            <p>Dear <strong> {userName}</strong>,</p>

                                            <p>Thank you for registering for our Mobile Application.</p>

                                            <p>Your license has been successfully generated. Please find your license details below:</p>

                                            <div style='background:#f0f4ff; padding:15px; 
                                                        border-radius:6px; text-align:center; 
                                                        font-size:20px; font-weight:bold; 
                                                        letter-spacing:2px; color:#1a73e8;'>
                                                {licenseCode}
                                            </div>

                                            <h4 style='margin-top:25px;'>To activate your license:</h4>
                                            <ol>
                                                <li>Open the Mobile App.</li>
                                                <li>Enter the License Code.</li>
                                                <li>Click on Activate.</li>
                                            </ol>

                                            <p>Please keep this license code secure and do not share it with anyone. 
                                               This license is issued exclusively for your registered account.</p>

                                            <p>If you face any issues during activation, feel free to contact our support team.</p>

                                            <br/>

                                            <p>Thank you for choosing our application.</p>

                                            <p>
                                                Best Regards,<br/>
                                                <strong>[Your Company Name]</strong><br/>
                                                <a href='mailto:[Support Email]'>[Support Email]</a><br/>
                                                <a href='[Website URL]'>[Website URL]</a>
                                            </p>

                                        </td>
                                    </tr>

                                </table>
                            </td>
                        </tr>
                    </table>
                </body>
                </html>";

            return emailMatter;
        }


        public string LicenseCodeRegisteredEmailBody(string userName, string licenseCode, DateTime validFrom, DateTime validTo)
        {
            string emailMatter = $@"
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <meta charset='UTF-8'>
                    </head>
                    <body style='font-family: Arial, sans-serif; background-color:#f4f6f8; margin:0; padding:0;'>
                        <table width='100%' cellpadding='0' cellspacing='0' style='padding:20px 0;'>
                            <tr>
                                <td align='center'>
                                    <table width='600' cellpadding='0' cellspacing='0' 
                                           style='background:#ffffff; padding:30px; border-radius:8px; box-shadow:0 0 10px rgba(0,0,0,0.05);'>
                                        
                                        <tr>
                                            <td style='font-size:16px; color:#333333;'>

                                                <p>Dear <strong>{userName}</strong>,</p>

                                                <p>We are pleased to inform you that your Mobile Application license has been successfully registered.</p>

                                                <p><strong>License Details:</strong></p>

                                                <div style='background:#f0f4ff; padding:15px; 
                                                            border-radius:6px; 
                                                            font-size:16px; 
                                                            line-height:1.6;'>
                                                    
                                                    <strong>License Code:</strong> 
                                                    <span style='font-size:18px; font-weight:bold; letter-spacing:2px; color:#1a73e8;'>
                                                        {licenseCode}
                                                    </span>
                                                    <br/><br/>

                                                    <strong>Valid From:</strong> {validFrom:dd-MMM-yyyy} <br/>
                                                    <strong>Valid To:</strong> {validTo:dd-MMM-yyyy}
                                                </div>

                                                <h4 style='margin-top:25px;'>Activation Steps:</h4>
                                                <ol>
                                                    <li>Open the Mobile App.</li>
                                                    <li>Go to the License / Activation section.</li>
                                                    <li>Enter your License Code.</li>
                                                    <li>Click on Activate.</li>
                                                </ol>

                                                <p>Please keep this license code secure and do not share it with anyone.</p>

                                                <p>If you have any questions or require assistance, feel free to contact our support team.</p>

                                                <br/>

                                                <p>Thank you for choosing our application.</p>

                                                <p>
                                                    Best Regards,<br/>
                                                    <strong>[Your Company Name]</strong><br/>
                                                    <a href='mailto:[Support Email]'>[Support Email]</a><br/>
                                                    <a href='[Website URL]'>[Website URL]</a>
                                                </p>

                                            </td>
                                        </tr>

                                    </table>
                                </td>
                            </tr>
                        </table>
                    </body>
                    </html>";

            return emailMatter;
        }

    }
}

