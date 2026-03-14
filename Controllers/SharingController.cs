using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using LiveGenFormEngineServer.Models;

namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class SharingController : ControllerBase
    {
        private readonly IFileUploadService _fileUploadService;
        private readonly IWebHostEnvironment _webHostEnvironment;
        private readonly PdfGenerationService _pdfGenerationService;
        private readonly AppSettingUtilityService _filePathUtilityService;
        string _sharedDirectory;

        public SharingController(IFileUploadService fileUploadService, IWebHostEnvironment webHostEnvironment, PdfGenerationService pdfGenerationService
             , AppSettingUtilityService filePathUtilityService)
        {
            _fileUploadService = fileUploadService;
            _webHostEnvironment = webHostEnvironment;
            _pdfGenerationService = pdfGenerationService;
            _filePathUtilityService = filePathUtilityService;
            this._sharedDirectory = _filePathUtilityService.GetSharedFilePath();
        }

        [HttpGet("ShareFileLink/{formCode}/{formName}/{recordId}/{userEmail}")]
        public async Task<IActionResult> ShareFileLink(string formCode, string formName, string recordId, string userEmail)
        {
            //formName = "User Registration";
            //recordId = "F99DFA25-FAF2-4018-BB85-A1D8679BF8B5";
            FormOperation formOperation = new FormOperation
            {
                FormCode = formCode,
                Action = "GetRecordById",
                RecordId = recordId,
                UserEmail = userEmail,
                TableName = formName
            };

            byte[] fileBytes = await _pdfGenerationService.GeneratePdfAsync(formOperation);
            string filename = $"{formName.Replace(" ", "-")}_{recordId}.pdf";

            string uploadFolder = this._filePathUtilityService.GetSharedFilePath();// this._sharedDirectory; // Path.Combine(_webHostEnvironment.ContentRootPath, "SharedFiles");
            if (!Directory.Exists(uploadFolder))
            {
                Directory.CreateDirectory(uploadFolder);
            }

            string filePath = string.Concat(uploadFolder, filename);

            // Path.Combine(Directory.GetCurrentDirectory(), "SharedFiles", filename);

            // Save the file to the specified path
            await System.IO.File.WriteAllBytesAsync(filePath, fileBytes);

            if (!System.IO.File.Exists(filePath))
            {
                return NotFound(new { Message = "File not found." });
            }

            var memory = new MemoryStream();
            using (var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read))
            {
                await stream.CopyToAsync(memory);
            }
            memory.Position = 0;

            string contentType = GetContentType(filePath);

            // Set Content-Disposition to 'inline' to open the file in the browser
            Response.Headers["Content-Disposition"] = $"inline; filename={filename}";

            return File(memory, contentType);
        }

        private string GetContentType(string path)
        {
            var provider = new Microsoft.AspNetCore.StaticFiles.FileExtensionContentTypeProvider();
            if (!provider.TryGetContentType(path, out var contentType))
            {
                contentType = "application/octet-stream"; // Default if unknown
            }
            return contentType;
        }
    }
}
