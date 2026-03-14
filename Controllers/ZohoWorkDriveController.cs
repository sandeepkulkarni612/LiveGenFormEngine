//using Microsoft.AspNetCore.Http;
//using Microsoft.AspNetCore.Mvc;
//using Newtonsoft.Json.Linq;
//using System.Net.Http.Headers;
//using System.Threading.Tasks;

//namespace LiveGenFormEngineServer.Controllers
//{
//    [Route("api/[controller]")]
//    [ApiController]
//    public class ZohoWorkDriveController : ControllerBase
//    {

//        string accesstoken = "1000.8b9d891e6fc365156d720e7686999624.577f3d710d71a1aca48c313f18129702";
//        string folderPath = "3uu7ef58463d60aa0437a8485d89b476fdc6c";

//        private readonly string tempFolder = Path.Combine(Directory.GetCurrentDirectory(), "TempUploads");

//        [HttpPost("uploadFile")]
//        public async Task<IActionResult> UploadFileToTempAndZoho(IFormFile file, string accessToken, string parentId)
//        {
//            if (file == null || file.Length == 0)
//                return BadRequest("No file uploaded.");

//            if (string.IsNullOrWhiteSpace(accessToken))
//                return BadRequest("Access token is required.");

//            if (string.IsNullOrWhiteSpace(parentId))
//                return BadRequest("Parent ID is required.");

//            try
//            {
//                // ✅ Step 1: Ensure temp folder exists
//                if (!Directory.Exists(tempFolder))
//                    Directory.CreateDirectory(tempFolder);

//                // ✅ Step 2: Save file to temp folder
//                string tempFilePath = Path.Combine(tempFolder, file.FileName);
//                using (var stream = new FileStream(tempFilePath, FileMode.Create))
//                {
//                    await file.CopyToAsync(stream);
//                }

//                // ✅ Step 3: Upload to Zoho from temp
//                var uploadResult = await UploadFileToZohoFromPath(tempFilePath, accessToken, parentId);

//                // ✅ Step 4 (Optional): Delete temp file after upload
//                System.IO.File.Delete(tempFilePath);

//                return Ok(uploadResult);
//            }
//            catch (Exception ex)
//            {
//                return StatusCode(500, new { Error = ex.Message });
//            }
//        }

//        private async Task<object> UploadFileToZohoFromPath(string filePath, string accessToken, string parentId)
//        {
//            string uploadUrl = "https://workdrive.zoho.com/api/v1/upload";
//            accessToken = this.accesstoken;
//            parentId = this.folderPath;

//            using (var client = new HttpClient())
//            using (var form = new MultipartFormDataContent())
//            {
//                client.DefaultRequestHeaders.Authorization =
//                    new AuthenticationHeaderValue("Zoho-oauthtoken", accessToken);

//                var fileBytes = await System.IO.File.ReadAllBytesAsync(filePath);
//                var fileContent = new ByteArrayContent(fileBytes);
//                fileContent.Headers.ContentType = MediaTypeHeaderValue.Parse("application/octet-stream");

//                form.Add(fileContent, "files", Path.GetFileName(filePath));
//                form.Add(new StringContent(parentId), "parent_id");

//                var response = await client.PostAsync(uploadUrl, form);
//                var result = await response.Content.ReadAsStringAsync();

//                return new
//                {
//                    Status = response.StatusCode,
//                    Response = result
//                };
//            }
//        }


//    }
//}
