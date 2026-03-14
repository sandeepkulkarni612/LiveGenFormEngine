//using DocumentFormat.OpenXml.Wordprocessing;
//using LiveGenFormEngineServer.Services;
//using Microsoft.AspNetCore.Http;
//using Microsoft.AspNetCore.Mvc;
//using static LiveGenFormEngineServer.Services.FileConvertToBase64Service;

//namespace LiveGenFormEngineServer.Controllers
//{
//    [Route("api/[controller]")]
//    [ApiController]
//    public class FileConvertToBase64Controller : ControllerBase
//    {
//        private readonly FileConvertToBase64Service _fileConvertToBase64Service;

//        public FileConvertToBase64Controller(FileConvertToBase64Service fileConvertToBase64Service)
//        {
//            _fileConvertToBase64Service = fileConvertToBase64Service;
//        }

//        [HttpPost("UploadFileForBase64Conversion")]
//        public async Task<IActionResult> UploadFileForBase64Conversion(IFormFile file)
//        {
//            var result = await _fileConvertToBase64Service.UploadFileForBase64Conversion(file);

//            if (!result.Success)
//                return BadRequest(result);

//            return Ok(result);
//        }


//        [HttpPost("RestoreFileUsingBase64")]
//        public IActionResult RestoreFileFromBase64([FromBody] Base64FileRequest request)
//        {
//            var result = _fileConvertToBase64Service.DownloadFileUsingBase64(request);

//            if (!result.Success)
//                return BadRequest(result.ErrorMessage);

//            return File(result.FileBytes, result.ContentType, result.FileName);
//        }

//        //[HttpPost("DownloadFileUsingBase64")]
//        //public IActionResult DownloadFile([FromBody] Base64FileRequest request)
//        //{
//        //    var result = _fileConvertToBase64Service.DownloadFileUsingBase64(request);

//        //    if (!result.Success)
//        //        return BadRequest(result.ErrorMessage);

//        //    return File(result.FileBytes, result.ContentType, result.FileName);
//        //}

//        [HttpPost("AllFilesConvertToBase64")]
//        public async Task<IActionResult> ConvertAllFileToBase64()
//        {
//            var result = await _fileConvertToBase64Service.ConvertAndUpdateAllFilesToBase64();

//            return Ok(result);
//        }

//        [HttpPost("BackupAllFiles")]
//        public async Task<IActionResult> BackupAllFiles()
//        {
//            var result = await _fileConvertToBase64Service.ConvertAndUpdateAllFilesToBase64();

//            return Ok(result);
//        }

//        [HttpPost("RestoreAllFiles")]
//        public async Task<IActionResult> RestoreAllFiles()
//        {
//            var result = await _fileConvertToBase64Service.RestoreAllFilesUsingBase64();

//            return Ok(result);
//        }
//    }
//}
