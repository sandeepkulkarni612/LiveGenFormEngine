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

        // helper: map CloudDriveResult IActionResult 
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
                200 => Ok(r.Payload),
                201 => StatusCode(201, r.Payload),
                400 => BadRequest(r.Payload),
                401 => Unauthorized(r.Payload),
                404 => NotFound(r.Payload),
                409 => Conflict(r.Payload),
                410 => StatusCode(410, r.Payload),
                413 => StatusCode(413, r.Payload),
                _ => StatusCode(r.StatusCode, r.Payload)
            };
        }

        // LIST
        [HttpGet("list"), Authorize]
        public async Task<IActionResult> ListFiles([FromQuery] string path = "")
            => Map(await _service.ListAsync(path));

        // UPLOAD
        [HttpPost("upload"), Authorize]
        [RequestSizeLimit(500L * 1024 * 1024)]
        [RequestFormLimits(MultipartBodyLengthLimit = 500L * 1024 * 1024)]
        public async Task<IActionResult> UploadFile([FromForm] IFormFile file, [FromQuery] string path = "")
            => Map(await _service.UploadAsync(file, path));

        // DELETE
        [HttpDelete("delete"), Authorize]
        public async Task<IActionResult> DeleteFile([FromQuery] string path)
            => Map(await _service.DeleteAsync(path));

        //  MOVE TO TRASH
        [HttpPost("trash"), Authorize]
        public async Task<IActionResult> MoveToTrash([FromQuery] string path)
            => Map(await _service.MoveToTrashAsync(path));

        //  LIST TRASH
        [HttpGet("list-trash"), Authorize]
        public async Task<IActionResult> ListTrash()
            => Map(await _service.ListTrashAsync());

        // RESTORE FROM TRASH 
        [HttpPost("restore"), Authorize]
        public async Task<IActionResult> RestoreFromTrash([FromQuery] string name)
            => Map(await _service.RestoreFromTrashAsync(name));

        // EMPTY TRASH 
        [HttpDelete("empty-trash"), Authorize]
        public async Task<IActionResult> EmptyTrash()
            => Map(await _service.EmptyTrashAsync());

        //  CREATE FOLDER
        [HttpPost("create-folder"), Authorize]
        public async Task<IActionResult> CreateFolder([FromQuery] string path)
            => Map(await _service.CreateFolderAsync(path));

        //  RENAME
        [HttpPost("rename"), Authorize]
        public async Task<IActionResult> Rename([FromQuery] string oldPath, [FromQuery] string newPath)
            => Map(await _service.RenameAsync(oldPath, newPath));

        //  COPY
        [HttpPost("copy"), Authorize]
        public async Task<IActionResult> Copy([FromQuery] string source, [FromQuery] string destination)
            => Map(await _service.CopyAsync(source, destination));

        // COPY BATCH
        [HttpPost("copy-batch"), Authorize]
        public async Task<IActionResult> CopyBatch([FromBody] CloudDriveBatchTransferRequest request)
            => Map(await _service.CopyBatchAsync(request?.Sources ?? new List<string>(), request?.TargetFolder ?? ""));

        // MOVE
        [HttpPost("move"), Authorize]
        public async Task<IActionResult> Move([FromQuery] string source, [FromQuery] string destination)
            => Map(await _service.MoveAsync(source, destination));

        // MOVE BATCH
        [HttpPost("move-batch"), Authorize]
        public async Task<IActionResult> MoveBatch([FromBody] CloudDriveBatchTransferRequest request)
            => Map(await _service.MoveBatchAsync(request?.Sources ?? new List<string>(), request?.TargetFolder ?? ""));

        //  DOWNLOAD
        [HttpGet("download"), Authorize]
        public async Task<IActionResult> DownloadFile([FromQuery] string path)
            => Map(await _service.DownloadAsync(path));

        //  PREVIEW 
        [HttpGet("preview"), AllowAnonymous]
        public async Task<IActionResult> PreviewFile([FromQuery] string path)
            => Map(await _service.PreviewAsync(path));

        //  SHARE GENERATE 
        [HttpPost("share"), Authorize]
        public async Task<IActionResult> GenerateShareLink([FromQuery] string path, [FromQuery] int expiryHours = 72)
        {
            var requestBase = $"{Request.Scheme}://{Request.Host}";
            return Map(await _service.GenerateShareLinkAsync(path, expiryHours, requestBase));
        }

        // SHARED (PUBLIC)   
        [HttpGet("shared/{token}"), AllowAnonymous]
        public async Task<IActionResult> GetSharedFile(string token, [FromQuery] bool inline = false)
            => Map(await _service.GetSharedFileAsync(token, inline));

        //  STORAGE INFO 
        [HttpGet("storage-info"), Authorize]
        public async Task<IActionResult> GetStorageInfo()
            => Map(await _service.GetStorageInfoAsync());
    }

    public class CloudDriveBatchTransferRequest
    {
        public List<string> Sources { get; set; } = new();
        public string TargetFolder { get; set; } = "";
    }
}

