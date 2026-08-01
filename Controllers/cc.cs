//using LiveGenFormEngineServer.Services;
//using Microsoft.AspNetCore.Mvc;

//namespace LiveGenFormEngineServer.Controllers
//{
//    [Route("api/[controller]")]
//    [ApiController]
//    public class cc : ControllerBase
//    {
//        private readonly IConfiguration _config;
//        private readonly IFileService _fileService;

//        public cc(IConfiguration config, IFileService fileService)
//        {
//            _config = config;
//            _fileService = fileService;
//        }

//        private string Root => "\\\\192.168.1.64\\CloudFileServer";

//        [HttpGet("list")]
//        public IActionResult List(string path)
//        {
//            var fullPath = Path.Combine(Root, path ?? "");
//            var items = _fileService.GetItems(fullPath)
//                .Select(i => new
//                {
//                    i.Name,
//                    IsFolder = i is DirectoryInfo,
//                    Size = i is FileInfo f ? f.Length : 0
//                });
//            return Ok(items);
//        }

//        [HttpPost("create-folder")]
//        public IActionResult CreateFolder(string path)
//        {
//            _fileService.CreateFolder(Path.Combine(Root, path));
//            return Ok();
//        }

//        [HttpPost("upload")]
//        public async Task<IActionResult> Upload(string path, IFormFile file)
//        {
//            await _fileService.UploadFileAsync(Path.Combine(Root, path), file);
//            return Ok();
//        }

//        [HttpGet("download")]
//        public IActionResult Download(string path)
//        {
//            var stream = _fileService.DownloadFile(Path.Combine(Root, path));
//            return File(stream, "application/octet-stream", Path.GetFileName(path));
//        }

//        [HttpDelete("delete")]
//        public IActionResult Delete(string path)
//        {
//            _fileService.Delete(Path.Combine(Root, path));
//            return Ok();
//        }

//        [HttpPost("rename")]
//        public IActionResult Rename(string oldPath, string newPath)
//        {
//            _fileService.Rename(
//                Path.Combine(Root, oldPath),
//                Path.Combine(Root, newPath)
//            );
//            return Ok();
//        }

//        [HttpPost("copy")]
//        public IActionResult Copy(string source, string destination)
//        {
//            _fileService.Copy(
//                Path.Combine(Root, source),
//                Path.Combine(Root, destination)
//            );
//            return Ok();
//        }

//        [HttpPost("move")]
//        public IActionResult Move(string source, string destination)
//        {
//            _fileService.Move(
//                Path.Combine(Root, source),
//                Path.Combine(Root, destination)
//            );
//            return Ok();
//        }
//    }

//}
