using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]

    public class CloudFileController : ControllerBase
    {
        private readonly string _rootPath = Path.Combine(Directory.GetCurrentDirectory(), "UploadedFiles");

        public CloudFileController()
        {
            if (!Directory.Exists(_rootPath))
                Directory.CreateDirectory(_rootPath);
        }

        [HttpGet("files")]
        public IActionResult ListFiles([FromQuery] string path = "")
        {
            var targetPath = Path.Combine(_rootPath, path);
            if (!Directory.Exists(targetPath))
                return NotFound("Folder not found");

            var files = new List<object>();
            foreach (var dir in Directory.GetDirectories(targetPath))
            {
                files.Add(new { name = Path.GetFileName(dir), isFolder = true });
            }

            foreach (var file in Directory.GetFiles(targetPath))
            {
                var relativeUrl = Path.Combine("uploads", path, Path.GetFileName(file)).Replace("\\", "/");
                files.Add(new { name = Path.GetFileName(file), isFolder = false, url = $"{Request.Scheme}://{Request.Host}/{relativeUrl}" });
            }

            return Ok(files);
        }

        [HttpPost("upload")]
        public async Task<IActionResult> UploadFile([FromForm] IFormFile file, [FromForm] string path)
        {
            var targetPath = Path.Combine(_rootPath, path);
            if (!Directory.Exists(targetPath))
                Directory.CreateDirectory(targetPath);

            var filePath = Path.Combine(targetPath, file.FileName);
            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            return Ok(new { message = "Uploaded successfully" });
        }

        [HttpDelete("delete")]
        public IActionResult DeleteFile([FromQuery] string path)
        {
            var fullPath = Path.Combine(_rootPath, path);

            if (System.IO.File.Exists(fullPath))
            {
                System.IO.File.Delete(fullPath);
                return Ok(new { message = "File deleted" });
            }
            else if (Directory.Exists(fullPath))
            {
                Directory.Delete(fullPath, true);
                return Ok(new { message = "Folder deleted" });
            }

            return NotFound("File or folder not found");
        }

        [HttpPost("create-folder")]
        public IActionResult CreateFolder([FromQuery] string path)
        {
            var fullPath = Path.Combine(_rootPath, path);
            if (!Directory.Exists(fullPath))
                Directory.CreateDirectory(fullPath);

            return Ok(new { message = "Folder created" });
        }
    }
}

