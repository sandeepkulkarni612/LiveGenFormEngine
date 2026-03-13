using LiveGenFormEngineServer.Models;
using Npgsql;

namespace LiveGenFormEngineServer.Services
{
    public class DocumentExpirtionCheckService
    {

        public async Task<SendEmail> DocumentExpirtionChecking(string _connectionString)
        {
            string errorMessage = "";
            SendEmail sendEmail = new SendEmail();
            try
            {
                // List<SendEmail> emailList = new List<SendEmail>();

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();
                    using (NpgsqlCommand command = new NpgsqlCommand("SP_CheckAndInsertExpiredDocumentNotification", connection))
                    {
                        await command.ExecuteReaderAsync();
                     }
                    await connection.CloseAsync();
                }

            }
            catch (ArgumentException ex)
            {
                errorMessage = ex.Message;
            }
            catch (Exception ex)
            {
                errorMessage = $"Internal server error: {ex.Message}";
            }

            return sendEmail;
        }

        public async Task<SendEmail> BounceEmailNotification(string _connectionString)
        {
            string errorMessage = "";
            SendEmail sendEmail = new SendEmail();
            try
            {
                // List<SendEmail> emailList = new List<SendEmail>();

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();
                    using (NpgsqlCommand command = new NpgsqlCommand("SP_BounceEmailNotification", connection))
                    {
                        await command.ExecuteReaderAsync();
                    }
                    await connection.CloseAsync();
                }

            }
            catch (ArgumentException ex)
            {
                errorMessage = ex.Message;
            }
            catch (Exception ex)
            {
                errorMessage = $"Internal server error: {ex.Message}";
            }

            return sendEmail;
        }
    }
}
