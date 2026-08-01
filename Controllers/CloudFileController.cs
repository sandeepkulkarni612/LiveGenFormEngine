using LiveGenFormEngineServer.Repository;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class CloudDriveController : ControllerBase
    {
        private readonly ICloudFileService _service;

        public CloudDriveController(ICloudFileService service)
        {
            _service = service;
        }

        // â”€â”€ helper: map CloudDriveResult â†’ IActionResult â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        private IActionResult Map(CloudDriveResult r)
        {
            if (r.IsFileResult)
            {
                // stream the physical file
                var stream = new FileStream(r.ServeFilePath!, FileMode.Open, FileAccess.Read, FileShare.Read);
                if (r.EnableRangeProcessing)
                {
                    Response.Headers["Content-Disposition"] = $"inline; filename=\"{r.FileName}\"";
                    return File(stream, r.MimeType!, enableRangeProcessing: true);
                }
                return File(System.IO.File.ReadAllBytes(r.ServeFilePath!), r.MimeType!, r.FileName);
            }

            return r.StatusCode switch
            {
                200  => Ok(r.Payload),
                201  => StatusCode(201, r.Payload),
                400  => BadRequest(r.Payload),
                401  => Unauthorized(r.Payload),
                404  => NotFound(r.Payload),
                409  => Conflict(r.Payload),
                410  => StatusCode(410, r.Payload),
                413  => StatusCode(413, r.Payload),
                _    => StatusCode(r.StatusCode, r.Payload)
            };
        }

        // â”€â”€ LIST â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpGet("list"), Authorize]
        public async Task<IActionResult> ListFiles([FromQuery] string path = "")
            => Map(await _service.ListAsync(path));

        // â”€â”€ UPLOAD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpPost("upload"), Authorize]
        [RequestSizeLimit(500L * 1024 * 1024)]
        [RequestFormLimits(MultipartBodyLengthLimit = 500L * 1024 * 1024)]
        public async Task<IActionResult> UploadFile([FromForm] IFormFile file, [FromQuery] string path = "")
            => Map(await _service.UploadAsync(file, path));

        // â”€â”€ DELETE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpDelete("delete"), Authorize]
        public async Task<IActionResult> DeleteFile([FromQuery] string path)
            => Map(await _service.DeleteAsync(path));

        // â”€â”€ MOVE TO TRASH â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpPost("trash"), Authorize]
        public async Task<IActionResult> MoveToTrash([FromQuery] string path)
            => Map(await _service.MoveToTrashAsync(path));

        // â”€â”€ LIST TRASH â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpGet("list-trash"), Authorize]
        public async Task<IActionResult> ListTrash()
            => Map(await _service.ListTrashAsync());

        // â”€â”€ RESTORE FROM TRASH â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpPost("restore"), Authorize]
        public async Task<IActionResult> RestoreFromTrash([FromQuery] string name)
            => Map(await _service.RestoreFromTrashAsync(name));

        // â”€â”€ EMPTY TRASH â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpDelete("empty-trash"), Authorize]
        public async Task<IActionResult> EmptyTrash()
            => Map(await _service.EmptyTrashAsync());

        // â”€â”€ CREATE FOLDER â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpPost("create-folder"), Authorize]
        public async Task<IActionResult> CreateFolder([FromQuery] string path)
            => Map(await _service.CreateFolderAsync(path));

        // â”€â”€ RENAME â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpPost("rename"), Authorize]
        public async Task<IActionResult> Rename([FromQuery] string oldPath, [FromQuery] string newPath)
            => Map(await _service.RenameAsync(oldPath, newPath));

        // â”€â”€ COPY â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpPost("copy"), Authorize]
        public async Task<IActionResult> Copy([FromQuery] string source, [FromQuery] string destination)
            => Map(await _service.CopyAsync(source, destination));

        // â”€â”€ MOVE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpPost("move"), Authorize]
        public async Task<IActionResult> Move([FromQuery] string source, [FromQuery] string destination)
            => Map(await _service.MoveAsync(source, destination));

        // â”€â”€ DOWNLOAD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpGet("download"), Authorize]
        public async Task<IActionResult> DownloadFile([FromQuery] string path)
            => Map(await _service.DownloadAsync(path));

        // â”€â”€ PREVIEW â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpGet("preview"), AllowAnonymous]
        public async Task<IActionResult> PreviewFile([FromQuery] string path)
            => Map(await _service.PreviewAsync(path));

        // â”€â”€ SHARE GENERATE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpPost("share"), Authorize]
        public async Task<IActionResult> GenerateShareLink([FromQuery] string path, [FromQuery] int expiryHours = 72)
        {
            var requestBase = $"{Request.Scheme}://{Request.Host}";
            return Map(await _service.GenerateShareLinkAsync(path, expiryHours, requestBase));
        }

        // â”€â”€ SHARED (PUBLIC) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpGet("shared/{token}"), AllowAnonymous]
        public async Task<IActionResult> GetSharedFile(string token, [FromQuery] bool inline = false)
            => Map(await _service.GetSharedFileAsync(token, inline));

        // â”€â”€ STORAGE INFO â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        [HttpGet("storage-info"), Authorize]
        public async Task<IActionResult> GetStorageInfo()
            => Map(await _service.GetStorageInfoAsync());
    }
}

