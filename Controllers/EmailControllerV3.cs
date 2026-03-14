//using DocumentFormat.OpenXml.Drawing.Charts;
//using LiveGenFormEngineServer.Models;
//using Microsoft.AspNetCore.Authorization;
//using Microsoft.AspNetCore.Http;
//using Microsoft.AspNetCore.Mvc;
//using LiveGenFormEngineServer.Connections;
//using System.Data;
//using Npgsql;

//namespace ServerApplicationV1.Controllers
//{
//    [Authorize]
//    [Route("api/[controller]")]
//    [ApiController]
//    public class EmailController : ControllerBase
//    {

//        private readonly string _connectionString;

//        public EmailController(SqlConnectionService sqlConnectionService)
//        {
//            _connectionString = sqlConnectionService.GetConnectionString();
//        }


//        [Route("CreateSendEmailJob")]
//        [HttpPost]
//        public async Task<ActionResult> CreateSendEmailJob(SendEmail sendEmail)
//        {
//            try
//            {

//                if (sendEmail.ToEmail != null && sendEmail.Body != null && sendEmail.Subject != null)
//                {
//                    using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
//                    {
//                        await connection.OpenAsync();
//                        using (NpgsqlCommand command = new NpgsqlCommand("CreateEmailJobs", connection))
//                        {
//                            command.CommandType = CommandType.StoredProcedure;

//                            command.Parameters.Add(new NpgsqlParameter("@ToEmail", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = sendEmail.ToEmail });
//                            command.Parameters.Add(new NpgsqlParameter("@CCEmail", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = sendEmail.EmailCC });
//                            command.Parameters.Add(new NpgsqlParameter("@BCCEmail", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = sendEmail.EmailBCC });
//                            command.Parameters.Add(new NpgsqlParameter("@EmailSubject", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = sendEmail.Subject });
//                            command.Parameters.Add(new NpgsqlParameter("@EmailBody", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = sendEmail.Body });
//                            command.Parameters.Add(new NpgsqlParameter("@FormName", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = sendEmail.FormName });
//                            command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = sendEmail.FormCode });
//                            command.Parameters.Add(new NpgsqlParameter("@EmailType", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = sendEmail.EmailType });
//                            command.Parameters.Add(new NpgsqlParameter("@FromEmail", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = "livegenformengine@gmail.com" });


//                            command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Direction = ParameterDirection.Output });

//                            await command.ExecuteNonQueryAsync();

//                            string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString() ?? string.Empty;

//                            await connection.CloseAsync();

//                            var apiResult = new { apidata = jsonDataOutput };

//                            return Ok(apiResult);
//                        }

//                    }

//                    //return Ok("Table created successfully.");
//                }
//                else
//                {
//                    return Ok("Column name and table name is missing");
//                }

//            }
//            catch (Exception ex)
//            {
//                return BadRequest(ex.Message);
//            }

//        }


//    }
//}
