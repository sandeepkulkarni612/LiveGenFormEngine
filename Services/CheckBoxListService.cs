using DocumentFormat.OpenXml.Drawing.Charts;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using Newtonsoft.Json.Linq;
using Npgsql;
using System.Data;
using System.Diagnostics;


namespace LiveGenFormEngineServer.Services
{
    public interface ICheckBoxListService
    {
        Task<string> InsertCheckBoxList(CommonPayload commonPayload);

        Task<List<Dictionary<string, object>>> GenerateUniqueGuid();

        Task<List<Dictionary<string, object>>> GetSelectedCheckBoxList(CommonPayload commonPayload);

        Task<List<Dictionary<string, object>>> GetAllCheckBoxList(CommonPayload commonPayload);


    }

    public class CheckBoxListService : ICheckBoxListService
    {

        private readonly string _connectionString;
        private PgSqlQueryExecutor _pgSqlQueryExecutor;
        private IHeaderTokenValidationService _headerTokenValidationService;

        public CheckBoxListService(SqlConnectionService configuration, PgSqlQueryExecutor pgSqlQueryExecutor, IHeaderTokenValidationService headerTokenValidationService)
        {
            _connectionString = configuration.GetConnectionString();
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
        }

        public async Task<string> InsertCheckBoxList(CommonPayload commonPayload)
        {
            try
            {
                commonPayload.LoginEmail = _headerTokenValidationService.GetUserEmail();

                if (string.IsNullOrWhiteSpace(commonPayload.selectedItemList))
                    return "No checkbox items selected";

                string[] selectedList = commonPayload.selectedItemList
                    .Split(',', StringSplitOptions.RemoveEmptyEntries);

                // 1️⃣ Soft delete existing selections
                string deleteSql = @"
                    UPDATE livegen.check_box_list_data
                    SET is_delete = true,is_active = false,
                        updated_by = @updatedBy,
                        updated_date = CURRENT_TIMESTAMP
                    WHERE record_id_for_table_join = @recordId
                      AND checkbox_list_column_name = @columnName
                      AND is_delete = false;
                ";

                await _pgSqlQueryExecutor.ExecuteAsync(
                    deleteSql,
                    new NpgsqlParameter("@updatedBy", commonPayload.LoginEmail),
                    new NpgsqlParameter("@recordId", new Guid(commonPayload.RecordId.ToString())),
                    new NpgsqlParameter("@columnName", commonPayload.CheckBoxListColumnName)
                );

                // 2️⃣ Insert new selections
                string insertSql = @"
                    INSERT INTO livegen.check_box_list_data
                    (
                        client_id, client_code, form_name, form_code, form_version,
                        user_email, record_id_for_table_join, checkbox_list_column_name, selected_item_id, created_by
                    )
                    VALUES
                    (
                        @clientId, @clientCode, @formName, @formCode, @formVersion,     
                        @userEmail, @recordId, @columnName, @selectedItemId, @createdBy
                    );
                ";

                var originalTableName = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormCss", "FormName", "FormCode", commonPayload.FormCode);

                foreach (var item in selectedList)
                {
                    await _pgSqlQueryExecutor.ExecuteAsync(
                        insertSql,
                        new NpgsqlParameter("@clientId", 1001),
                        new NpgsqlParameter("@clientCode", "SAND"),
                        new NpgsqlParameter("@formName", originalTableName),
                        new NpgsqlParameter("@formCode", commonPayload.FormCode),
                        new NpgsqlParameter("@formVersion", ""),
                        new NpgsqlParameter("@userEmail", commonPayload.LoginEmail),
                        new NpgsqlParameter("@recordId", new Guid(commonPayload.RecordId.ToString())),
                        new NpgsqlParameter("@columnName", commonPayload.CheckBoxListColumnName),
                        new NpgsqlParameter("@selectedItemId", item.Trim()),
                        new NpgsqlParameter("@createdBy", commonPayload.LoginEmail)
                    );
                }

                return "Check Box Data Saved Successfully";
            }
            catch (Exception ex)
            {
                //_logger.LogError(ex, "Error while saving checkbox list data");
                throw; // let caller handle the error properly
            }
        }

        public async Task<List<Dictionary<string, object>>> GetSelectedCheckBoxList(CommonPayload commonPayload)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            try
            {
                string sql = @"SELECT * FROM livegen.check_box_list_data WHERE form_code = @formCode and record_id_for_table_join::uuid = @recordId AND is_delete = false;";

                dataList = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", commonPayload.FormCode),
                                                                         new NpgsqlParameter("@recordId", new Guid(commonPayload.RecordId.ToString())));

            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

            return dataList;
        }

        public async Task<List<Dictionary<string, object>>> GetAllCheckBoxList(CommonPayload commonPayload)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            try
            {
                string sql = @"SELECT * FROM livegen.check_box_list_data WHERE form_code = @formCode AND is_delete = false;";

                dataList = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", commonPayload.FormCode));

            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

            return dataList;
        }

        public async Task<List<Dictionary<string, object>>> GenerateUniqueGuid()
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
            {
                await connection.OpenAsync();
                using (NpgsqlCommand command = new NpgsqlCommand("SP_CheckBoxList", connection))
                {
                    command.CommandType = CommandType.StoredProcedure;

                    command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GenerateUniqueGuid" });

                    command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                    using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                    {
                        DataSet ds = new DataSet();
                        da.Fill(ds);

                        if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
                        {
                            foreach (DataRow row in ds.Tables[0].Rows)
                            {
                                Dictionary<string, object> rowDict = new Dictionary<string, object>();

                                foreach (DataColumn column in ds.Tables[0].Columns)
                                {
                                    object value = row[column];
                                    rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
                                }

                                dataList.Add(rowDict);
                            }
                        }
                    }
                    await connection.CloseAsync();

                    return dataList;

                }

            }
        }

    }

  
}
