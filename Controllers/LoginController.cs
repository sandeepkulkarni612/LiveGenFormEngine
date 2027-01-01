using DocumentFormat.OpenXml.Spreadsheet;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;


namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class LoginController : ControllerBase
    {
      
        private readonly LoginService _loginService;
        private readonly ILogger<LoginController> _logger;

        public LoginController(LoginService loginService, ILogger<LoginController> logger)
        {
            _loginService = loginService;
            _logger = logger;
            //_serverService = serverService;
        }

        [Route("UserLogin")]
        [HttpPost]
        public async Task<IActionResult> UserLogin(Login login, CancellationToken cancellationToken)
        {
            try
            {
                if (login == null || string.IsNullOrWhiteSpace(login.UserEmail) || string.IsNullOrWhiteSpace(login.Password))
                {
                    return BadRequest(new { apiData = "Please enter valid user details." });
                }

                var rows = await _loginService.LoginAsyncService(login, cancellationToken);

                var result = new
                {
                    apiData = rows
                };                
                if (result is not null)
                {
                    return Ok(result);
                }
                else
                {
                    return Unauthorized(new { apiData = "Invalid credentials." });
                }
            }
            catch (AuthenticatorRateLimitException)
            {
                return StatusCode(StatusCodes.Status429TooManyRequests,
                    new { apiData = "Too many sign-in requests. Try again later." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "User login failed due to a server error.");
                return StatusCode(500, new { apiData = "An unexpected error occurred." });
            }
        }


        [Authorize]
        [Route("IsPasswordSetOrNot")]
        [HttpPost]
        public async Task<ActionResult> IsPasswordSetOrNot(Login login)
        {
            try
            {
                var rows = await _loginService.IsPasswordSetOrNotService(login);
                var result = new
                {
                    apiData = rows
                };
                if (result is not null)
                {
                    return Ok(result);
                }
                else
                {
                    return Unauthorized(new { apiData = "Invalid credentials." });
                }
            }
            catch (Exception e)
            {
                return Ok(e);
            }

        }

        [Route("LoginUsingEmailOTP")]
        [HttpPost]
        public async Task<ActionResult> LoginUsingEmailOTP(SendEmail otpEmail)
        {
            try
            {
                var rows = await _loginService.LoginUsingEmailOTP(otpEmail);
                var result = new
                {
                    apiData = rows
                };
                if (result is not null)
                {
                    return Ok(result);
                }
                else
                {
                    return Unauthorized(new { apiData = "Invalid credentials." });
                }
            }
            catch (Exception e)
            {
                return Ok(e);
            }

        }



        //[Route("CreateSendEmailJob")]
        //[HttpPost]



        //[Route("CheckEmailIsValidOrNot")]
        //[HttpPost]
        //public async Task<ActionResult> CheckEmailIsValidOrNot(CommonPayload login)
        //{
        //    try
        //    {
        //        var apiResult = new Object();

        //        if (login.LoginEmail != null)
        //        {

        //            using (SqlConnection connection = new SqlConnection(_connectionString))
        //            {
        //                await connection.OpenAsync();
        //                using (SqlCommand command = new SqlCommand("LoginSP", connection))
        //                {
        //                    command.CommandType = CommandType.StoredProcedure;

        //                    command.Parameters.Add(new SqlParameter("@UserName", SqlDbType.NVarChar, 128) { Value = login.LoginEmail });
        //                    command.Parameters.Add(new SqlParameter("@Password", SqlDbType.NVarChar, -1) { Value = DBNull.Value });
        //                    command.Parameters.Add(new SqlParameter("@EmailType", SqlDbType.NVarChar, -1) { Value = "ValidOrNot" });
        //                    // command.Parameters.Add(new SqlParameter("@OTP", SqlDbType.NVarChar, -1) { Value = login.OTP });
        //                    command.Parameters.Add(new SqlParameter("@OutputMessage", SqlDbType.NVarChar, -1) { Direction = ParameterDirection.Output });

        //                    await command.ExecuteNonQueryAsync();

        //                    string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString();

        //                    await connection.CloseAsync();

        //                    apiResult = new { apiData = jsonDataOutput };

        //                    return Ok(apiResult);

        //                }

        //            }
        //            // return Ok($"Columns '{createForm.ColumnNames}' removed from table '{createForm.TableName}' successfully.");
        //        }
        //        else
        //        {
        //            return Ok("Column name and table name is missing");
        //        }
        //    }
        //    catch (ArgumentException ex)
        //    {
        //        return BadRequest(ex.Message);
        //    }
        //    catch (Exception ex)
        //    {
        //        return StatusCode(500, $"Internal server error: {ex.Message}");
        //    }
        //}

        ////[HttpGet("Generate-pdf")]
        ////public async Task<ActionResult> GeneratePdf()
        ////{
        ////    var converter = new SynchronizedConverter(new PdfTools());
        ////    var htmlToPdfDocument = new HtmlToPdfDocument()
        ////    {
        ////        GlobalSettings = new GlobalSettings
        ////        {
        ////            PaperSize = PaperKind.A4,
        ////            Orientation = Orientation.Portrait,
        ////        },
        ////        Objects = {
        ////                    new ObjectSettings
        ////                    {
        ////                         HtmlContent = "<h1>PDF Report Generation</h1>",
        ////                    }
        ////        }
        ////    };

        ////    byte[] pdf = await _pdfGenerationService.GeneratePdfAsync();
        ////    string filename = "sample_PDF_report.pdf";
        ////    return File(pdf, "application/pdf", filename);

        ////    //byte[] pdf = converter.Convert(htmlToPdfDocument);
        ////    //string filename = "sample_PDF_report.pdf";
        ////    //return File(pdf, "application/pdf", filename);
        ////}

        ////[HttpGet("Generate-pdf")]
        ////public async Task<IActionResult> GeneratePdf()
        ////{
        ////    byte[] pdf = await _pdfGenerationService.GeneratePdfAsync();
        ////    string filename = "sample_PDF_report.pdf";
        ////    return File(pdf, "application/pdf", filename);
        ////}

    }
}


////-------------------------------------------- Data List Access Ways ----------------------------------------------------------
///

//List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

//----- 1 Way -------------------

//Loop through dataList and access keys/values
//foreach (var rowDict in dataList)
//{
//    // Access by key (column name)
//    var value1 = rowDict["Column1"]; // Replace "Column1" with your actual column name
//    var value2 = rowDict["Column2"];

//    Console.WriteLine($"Column1: {value1}, Column2: {value2}");
//}

//---------  2 Way ---------------

//Access a specific row by index

//var firstRow = dataList[0]; // Access the first row
//var columnValue = firstRow["ColumnName"]; // Replace with your actual column name

//Console.WriteLine($"Value: {columnValue}");


//------------- 3 Way ---------------

//List all keys and values for a row

//foreach (var kvp in dataList[0]) // First row example
//{
//    Console.WriteLine($"Key: {kvp.Key}, Value: {kvp.Value}");
//}


