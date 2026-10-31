//using LiveGenFormEngineServer.Connections;
//using LiveGenFormEngineServer.Models;
//using LiveGenFormEngineServer.Services;
//using LiveGenFormEngineServer.Utilities;
//using Npgsql;
//using System.Data;

//namespace LiveGenFormEngineServer.Repository
//{
//    public class NotificationsRepository
//    {
//        private readonly string _connectionString;
//        private readonly DataConversionHelper _dataConversionHelper ;
//        private List<Dictionary<string, object>> dataList;
//        private readonly IHeaderTokenValidationService _headerTokenValidationService;

//        public NotificationsRepository(SqlConnectionService sqlConnectionService,IHeaderTokenValidationService headerTokenValidationService, DataConversionHelper dataConversionHelper)
//        {
//            _connectionString = sqlConnectionService.GetConnectionString();
//            _headerTokenValidationService = headerTokenValidationService;
//            _dataConversionHelper = dataConversionHelper;
//        }

//        public async Task<object> GetAllAsync()
//        {
//            try
//            {
//                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();
//                    using (NpgsqlCommand command = new NpgsqlCommand("SP_Notifications", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;
//                        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Text) { Value = "GetAll" });

//                        string userEmail = _headerTokenValidationService.GetUserEmail();
//                        command.Parameters.Add(new NpgsqlParameter("@CreatedBy", NpgsqlTypes.NpgsqlDbType.Text) { Value = userEmail });

//                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
//                        {
//                            DataSet ds = new DataSet();
//                            da.Fill(ds);
//                            var dataList = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
//                            return new { apiData = dataList };
//                        }
//                    }
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                return ex.Message;
//            }
//            catch (Exception ex)
//            {
//                return $"Internal server error: {ex.Message}";
//            }
//        }

//        public async Task<object> InsertAsync(Notifications notification)
//        {
//            try
//            {
//                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();
//                    using (NpgsqlCommand command = new NpgsqlCommand("SP_Notifications", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;
//                        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Text) { Value = "Insert" });
//                        AddCommonParameters(command, notification);
//                        await command.ExecuteNonQueryAsync();
//                        return new { apiData = "Inserted" };
//                    }
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                return ex.Message;
//            }
//            catch (Exception ex)
//            {
//                return $"Internal server error: {ex.Message}";
//            }
//        }

//        public async Task<object> UpdateAsync(Notifications notification)
//        {
//            try
//            {
//                if (notification.Id == null)
//                {
//                    return "Id is required";
//                }
//                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();
//                    using (NpgsqlCommand command = new NpgsqlCommand("SP_Notifications", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;
//                        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "Update" });
//                        command.Parameters.Add(new NpgsqlParameter("@Id", NpgsqlTypes.NpgsqlDbType.Bigint) { Value = notification.Id });
//                        AddCommonParameters(command, notification);
//                        await command.ExecuteNonQueryAsync();
//                        return new { apiData = "Updated" };
//                    }
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                return ex.Message;
//            }
//            catch (Exception ex)
//            {
//                return $"Internal server error: {ex.Message}";
//            }
//        }

//        public async Task<object> DeleteAsync(string notificationId, string modifiedBy)
//        {
//            try
//            {
//                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();
//                    using (NpgsqlCommand command = new NpgsqlCommand("SP_Notifications", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;

//                        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "Delete" });

//                        command.Parameters.Add(new NpgsqlParameter("@RecordGuid", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = notificationId });

//                        command.Parameters.Add(new NpgsqlParameter("@ModifiedBy", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = (object?)modifiedBy ?? DBNull.Value });

//                        await command.ExecuteNonQueryAsync();

//                        return new { apiData = "Notification Deleted Successfully" };
                     
//                    }
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                return ex.Message;
//            }
//            catch (Exception ex)
//            {
//                return $"Internal server error: {ex.Message}";
//            }
//        }

//        public async Task<object> MarkAsReadAsync(string notificationId, string modifiedBy)
//        {
//            try
//            {
//                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//                {
//                    await connection.OpenAsync();
//                    using (NpgsqlCommand command = new NpgsqlCommand("SP_Notifications", connection))
//                    {
//                        command.CommandType = CommandType.StoredProcedure;

//                        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "MarkAsRead" });

//                        command.Parameters.Add(new NpgsqlParameter("@RecordGuid", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = notificationId });

//                        command.Parameters.Add(new NpgsqlParameter("@ModifiedBy", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = (object?)modifiedBy ?? DBNull.Value });

//                        await command.ExecuteNonQueryAsync();

//                        return new { apiData = "Notification Readed Successfully" };
//                    }
//                }
//            }
//            catch (ArgumentException ex)
//            {
//                return ex.Message;
//            }
//            catch (Exception ex)
//            {
//                return $"Internal server error: {ex.Message}";
//            }
//        }

//        private static void AddCommonParameters(NpgsqlCommand command, Notifications notification)
//        {
//            command.Parameters.Add(new NpgsqlParameter("@ClientName", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.ClientName ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@ClientCode", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.ClientCode ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@FormName", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.FormName ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.FormCode ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@CreatedBy", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.CreatedBy ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@ModifiedBy", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.ModifiedBy ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@NotificationId", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.NotificationId ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@NotificationType", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.NotificationType ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@NotificationTitle", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.NotificationTitle ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@NotificationMessage", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.NotificationMessage ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@NotificationStatus", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.NotificationStatus ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@NotificationSentTo", NpgsqlTypes.NpgsqlDbType.Text) { Value = (object?)notification.NotificationSentTo ?? DBNull.Value });
//            command.Parameters.Add(new NpgsqlParameter("@NotificationSentAt", NpgsqlTypes.NpgsqlDbType.Timestamp) { Value = (object?)notification.NotificationSentAt ?? DBNull.Value });
//        }
//    }
//}

