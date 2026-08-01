using DocumentFormat.OpenXml.Drawing.Charts;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class FileUploadController : ControllerBase
    {
        private readonly IFileUploadService _fileUploadService;
        private readonly IWebHostEnvironment _webHostEnvironment;
        private readonly PdfGenerationService _pdfGenerationService;
        private readonly INotificationRepository _notificationRepository;
        private readonly WebSocketService _webSocketService;
        private readonly bool prod = false;

        public FileUploadController(IFileUploadService fileUploadService, IWebHostEnvironment webHostEnvironment,
            PdfGenerationService pdfGenerationService, INotificationRepository notificationRepository,
            WebSocketService webSocketService)
        {
            _fileUploadService = fileUploadService;
            _webHostEnvironment = webHostEnvironment;
            _pdfGenerationService = pdfGenerationService;
            _notificationRepository = notificationRepository;
            _webSocketService = webSocketService;
        }

        [AllowAnonymous]
        [HttpPost("UploadFile")]
        public async Task<IActionResult> UploadFile(IFormFile file, [FromForm] string FormCode, [FromForm] string UserEmail, [FromForm] string RecordId, [FromForm] string FileUploadColumnName, [FromForm] string RecordGuid)
        {
            try
            {
                if (file == null)
                {
                    return BadRequest("No file uploaded.");
                }

                List<Dictionary<string, object>> processResult = await _fileUploadService.SaveFileAsync(file, "Single", 0, FormCode, UserEmail, RecordId, FileUploadColumnName, RecordGuid);

                string prodUrl = Url.Action("DownloadFile", "FileUpload", new { recordId = processResult[0]["ResultGuid"]?.ToString(), formCode = FormCode }, Request.Scheme).ToString();

                if (prod)
                {
                    prodUrl = prodUrl.Replace("localhost:7257", "livegenformengine.com");
                }

                var apiResult = new
                {
                    FileName = processResult[1]["AzureFileName"]?.ToString(),
                    RecordIdForTableJoin = processResult[1]["RecordIdForTableJoin"]?.ToString(),
                    UniqueRecordId = processResult[1]["ResultGuid"]?.ToString(),
                    UploadType = "Single",
                    Message = processResult[1]["ResultMessage"]?.ToString(),
                    UploadStatus = "Success",
                    FileUrl = prodUrl
                };

                return Ok(apiResult);
            }
            catch (ArgumentException ex)
            {
                var apiResult = new
                {
                    UploadStatus = "Error",
                    Message = "Invalid File"
                };
                return Ok(apiResult);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }


        //[HttpPost("UploadMultipleFiles")]
        //public async Task<IActionResult> UploadMultipleFiles(List<IFormFile> files, [FromForm] string FormCode, [FromForm] string UserEmail, [FromForm] string recordIdInput, [FromForm] string FileUploadColumnName)
        //{
        //    if (files == null || files.Count == 0)
        //    {
        //        return BadRequest("No files uploaded.");
        //    }

        //    try
        //    {
        //        var uploadedFiles = new List<object>();
        //        int counter = 0;
        //        string tempJoinGuid = "";
        //        foreach (var file in files)
        //        {
        //            (string fileName, string joinRecordId, Guid recordId) = await _fileUploadService.SaveFileAsync(file, "Multiple", counter, FormCode, UserEmail, recordIdInput, FileUploadColumnName);

        //            tempJoinGuid = joinRecordId;

        //            uploadedFiles.Add(new
        //            {
        //                FileName = fileName,
        //                RecordIdForTableJoin = Guid.Parse(joinRecordId),
        //                UniqueRecordId = recordId,
        //                Message = "File uploaded successfully."
        //            });
        //            counter++;

        //        }

        //        var apiResult = new
        //        {
        //            RecordIdForTableJoin = tempJoinGuid,
        //            UploadedFiles = uploadedFiles,
        //            UploadType = "Multiple",
        //            Message = "Files uploaded successfully.",
        //        };

        //        return Ok(apiResult);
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

        [Authorize]
        [HttpGet("GetListOfAllDocumentsByContainerGuid/{formCode}/{recordId}")]
        public async Task<IActionResult> GetListOfAllDocumentsByContainerGuid(string formCode, string recordId)
        {
            if (string.IsNullOrWhiteSpace(recordId))
            {
                return BadRequest("Table name cannot be null or empty.");
            }

            var dataList = await _fileUploadService.GetListOfAllDocumentsByContainerRecordId(formCode, recordId);

            if (dataList == null || dataList.Count == 0)
            {

                return Ok(new { apidata = 0 });
            }

            string[] selectedKeys = { "RecordId",  "RecordGuid", "FormName",  "FormCode",  "CreatedBy",   "CreatedAt",  "RecordIdForTableJoin",   "FileUploadColumnName",  "AzureFileName",
                                        "OriginalFileName", "ContentType", "FileExtenssion", "FileSize" , "FileComment", "FromDate", "ToDate", "RemarkNote" };

            var updatedList = StringUtilityService.FilterJsonFields(dataList, selectedKeys);

            var apiResult = new { apidata = updatedList };

            return Ok(apiResult);

        }


        [AllowAnonymous]
        [HttpGet("GetUploadedFileListUsingRecordIdAndColumnName/{formCode}/{formName}/{recordId}/{fileUploadedColumnName}")]
        public async Task<IActionResult> GetUploadedFileListUsingRecordIdAndColumnName(string formCode, string formName, string recordId, string fileUploadedColumnName)
        {
            var dataList = await _fileUploadService.GetListOfRecordIdAndColumnName(formCode, recordId.ToLower(), fileUploadedColumnName);

            if (dataList == null || dataList.Count == 0)
            {
                return Ok(new { apidata = 0 });
            }

            // Add download link to each file's dictionary
            for (int i = 0; i < dataList.Count; i++)
            {
                var fileRecordId = dataList[i].ContainsKey("RecordId") ? dataList[i]["RecordId"]?.ToString() : recordId;
                var fileFormCode = dataList[i].ContainsKey("FormCode") ? dataList[i]["FormCode"]?.ToString() : formCode;

                // This convert to link only Web Method and Controller
                var fileLink = Url.Action("DownloadFile", "FileUpload", new { recordId = fileRecordId, formCode = fileFormCode }, Request.Scheme);

                //if (prod)
                //{
                //    fileLink = fileLink.Replace("localhost:7257", "summer-physiognomic-alesha.ngrok-free.dev");
                //}

                dataList[i]["DownloadLink"] = $"{fileLink}";
            }

            var apiResult = new { apidata = dataList };

            return Ok(apiResult);
        }


        [AllowAnonymous]
        [HttpGet("OpenFiles/{formCode}/{formName}/{recordId}/{fileUploadedColumnName}")]
        public async Task<IActionResult> OpenFileContainer(string formCode, string formName, string recordId, string fileUploadedColumnName)
        {
            var dataList = await _fileUploadService.GetDocumentsByRecordId(formCode, recordId.ToLower());

            if (dataList == null || dataList.Count == 0)
            {
                return Ok(new { apidata = 0 });
            }

            // Add download link to each file's dictionary
            for (int i = 0; i < dataList.Count; i++)
            {
                var fileRecordId = dataList[i].ContainsKey("RecordId") ? dataList[i]["RecordId"]?.ToString() : recordId;
                var fileFormCode = dataList[i].ContainsKey("FormCode") ? dataList[i]["FormCode"]?.ToString() : formCode;

                // This convert to link only Web Method and Controller
                var fileLink = Url.Action("DownloadFile", "FileUpload", new { recordId = fileRecordId, formCode = fileFormCode }, Request.Scheme);

                //if (prod)
                //{
                //    fileLink = fileLink.Replace("localhost:7257", "summer-physiognomic-alesha.ngrok-free.dev");
                //}

                dataList[i]["DownloadLink"] = $"{fileLink}";
            }

            var apiResult = new { apidata = dataList };

            return Ok(apiResult);
        }

        [HttpGet("DownloadFile/{formCode}/{recordId}")]
        public async Task<IActionResult> DownloadFile(string formCode, string recordId)
        {
            try
            {
                var dataList = await _fileUploadService.DownloadFileAsync(formCode, recordId);

                if (dataList == null || dataList.Count == 0)
                    return NotFound();

                var fileBytes = dataList[0]["FileBytes"] as byte[];
                var fileName = dataList[0]["DownloadFileName"]?.ToString() ?? "DownloadedFile";
                var contentType = dataList[0]["DownloadContentType"]?.ToString() ?? "application/octet-stream";

                if (fileBytes == null || fileBytes.Length == 0)
                    return NotFound(new { message = "File content is empty or unavailable." });

                return File(fileBytes, contentType, fileName, enableRangeProcessing: true);
            }
            catch (FileNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Download failed.", error = ex.Message });
            }
        }

        [HttpGet("ViewFile/{formCode}/{recordId}")]
        public async Task<IActionResult> ViewFile(string formCode, string recordId)
        {
            try
            {
                var dataList = await _fileUploadService.DownloadFileAsync(formCode, recordId);

                if (dataList == null || dataList.Count == 0)
                    return NotFound();

                var fileBytes = dataList[0]["FileBytes"] as byte[];
                var fileName = dataList[0]["DownloadFileName"]?.ToString() ?? "file";
                var contentType = dataList[0]["DownloadContentType"]?.ToString() ?? "application/octet-stream";

                if (fileBytes == null || fileBytes.Length == 0)
                    return NotFound(new { message = "File content is empty or unavailable." });

                Response.Headers["Content-Disposition"] = $"inline; filename=\"{fileName}\"";
                return File(fileBytes, contentType, enableRangeProcessing: true);
            }
            catch (FileNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "View file failed.", error = ex.Message });
            }
        }

        [AllowAnonymous]
        [HttpPost("SavePhotoComment/{PhotoCommentControlName}/{dataUpdateHeader}/{dataText}")]
        public async Task<IActionResult> SavePhotoComment(string PhotoCommentControlName, string dataUpdateHeader, string dataText)
        {
            if (string.IsNullOrWhiteSpace(PhotoCommentControlName))
            {
                return BadRequest("Table name cannot be null or empty.");
            }

            var dataList = await _fileUploadService.SavePhotoComment(PhotoCommentControlName, dataUpdateHeader, dataText);

            // When the expiry date is changed, deactivate stale notifications and re-sync
            // PhotoCommentControlName is the form_document_details.record_id for this document
            bool isDateField = dataUpdateHeader == "ToDate" || dataUpdateHeader == "FromDate";
            if (isDateField)
            {
                _ = Task.Run(async () =>
                {
                    try
                    {
                        // Deactivate existing doc-expiry notifications for THIS document
                        await _notificationRepository.DeactivateDocExpiryForDocumentAsync(PhotoCommentControlName);
                        // Re-evaluate and create fresh notifications based on new to_date
                        await _notificationRepository.SyncDocumentExpirationNotificationsAsync();
                        // Push real-time update to all users with new/updated notifications
                        var users = await _notificationRepository.GetUsersWithNewNotificationsAsync();
                        foreach (var u in users)
                        {
                            var payload = new { type = "notification_update", timestamp = DateTime.UtcNow };
                            await _webSocketService.SendToUserAsync(u, payload);
                        }
                    }
                    catch (Exception ex)
                    {
                        System.Diagnostics.Debug.WriteLine($"Doc expiry notification resync failed: {ex.Message}");
                    }
                });
            }

            return Ok(dataList);
        }

        [AllowAnonymous]
        [HttpGet("DeleteDataByRecordId/{recordId}/{formCode}")]
        public async Task<IActionResult> DeleteDataByRecordId(string recordId, string formCode)
        {
            if (string.IsNullOrWhiteSpace(recordId))
            {
                return BadRequest("Table name cannot be null or empty.");
            }

            var processResult = await _fileUploadService.DeleteDataRecordId(recordId, formCode);

            var apiResult = processResult;

            return Ok(apiResult);

        }

        [AllowAnonymous]
        [HttpPost("GetUniqueGuid/{formCode}/{ColumnHeader}")]
        public async Task<IActionResult> GetUniqueGuid(string formCode, string ColumnHeader)
        {
            if (string.IsNullOrWhiteSpace(formCode) && string.IsNullOrWhiteSpace(ColumnHeader))
            {
                return BadRequest("Table name cannot be null or empty.");
            }

            var dataList = await _fileUploadService.GetUniqueGuid(formCode, ColumnHeader);

            var apiResult = dataList;

            return Ok(apiResult);


        }

        [Authorize]
        [HttpGet("LoadAllDocumentFileList/{formCode}")]
        public async Task<IActionResult> LoadAllDocumentFileList(string formCode)
        {
            if (string.IsNullOrWhiteSpace(formCode))
            {
                return BadRequest("Table name cannot be null or empty.");
            }


            var dataList = await _fileUploadService.LoadAllDocumentFileList(formCode);

            if (dataList == null || dataList.Count == 0)
            {
                return NotFound(new { Message = "No files found for the given record." });
            }

            // Add download link to each file's dictionary
            for (int i = 0; i < dataList.Count; i++)
            {
                var fileRecordId = dataList[i].ContainsKey("RecordId") ? dataList[i]["RecordId"]?.ToString() : null;
                var fileFormCode = dataList[i].ContainsKey("FormCode") ? dataList[i]["FormCode"]?.ToString() : formCode;
                var fileLink = Url.Action("DownloadFile", "FileUpload", new { recordId = fileRecordId, formCode = fileFormCode }, Request.Scheme);

                //if (prod)
                //{
                //    fileLink = fileLink.Replace("localhost:7257", "summer-physiognomic-alesha.ngrok-free.dev");
                //}

                //var fileLink = Url.Action("DownloadFile", "FileUpload", new { recordId = fileRecordId, formCode = fileFormCode }, Request.Scheme);

                dataList[i]["DownloadLink"] = $"{fileLink}{dataList[i]["FileExtenssion"]?.ToString()}";
            }

            //var apiResult = new { apidata = dataList };

            return Ok(dataList);

        }

        ////[Authorize]
        //[HttpPost("InsertOrUpdateRepeterUploadFile")]
        //public async Task<IActionResult> InsertOrUpdateRepeterUploadFile(IFormFile file, [FromForm] string formCode, [FromForm] string userEmail, [FromForm] string onEditRecordId, [FromForm] string fileUploadColumnName, [FromForm] string fileUploadControlName, [FromForm] string textCommentControlName, [FromForm] string textCommentData, [FromForm] string formControlRecordId)
        //{
        //    try
        //    {
        //        if (file == null)
        //        {
        //            return BadRequest("No file uploaded.");
        //        }

        //        var dbProcessResult = await _fileUploadService.InsertOrUpdateRepeterUploadFile(file, "Single", 0, formCode, userEmail, onEditRecordId, fileUploadColumnName, fileUploadControlName, textCommentControlName, textCommentData, formControlRecordId);

        //        string UniqueFileName = null;
        //        string RecordIdForTableJoin = null;

        //        if (dbProcessResult.ResultJson?.UniqueFileName?.ToString() != null)
        //        {
        //            UniqueFileName = dbProcessResult.ResultJson?.UniqueFileName?.ToString();
        //        }

        //        if (dbProcessResult.ResultJson?.RecordIdForTableJoin?.ToString() != null)
        //        {
        //            RecordIdForTableJoin = dbProcessResult.ResultJson?.RecordIdForTableJoin?.ToString();
        //        }

        //        var apiResult = new
        //        {
        //            FileName = UniqueFileName,
        //            RecordIdForTableJoin = RecordIdForTableJoin,
        //            UniqueRecordId = dbProcessResult.ResultGuid,
        //            UploadType = "Single",
        //            Message = dbProcessResult.ResultMessage,
        //            ImagePath = dbProcessResult.ResultJson["ImagePath"]?.ToString()
        //            //ImagePath = !string.IsNullOrEmpty(dbProcessResult.ResultJson["ImagePath"]?.ToString())
        //            //    ? $"{Request.Scheme}://{Request.Host}{Request.PathBase}/UploadedFiles/{dbProcessResult.ResultJson["ImagePath"]}"
        //            //    : null
        //        };


        //        return Ok(apiResult);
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

        //// [Authorize]
        //[HttpPost("InsertOrUpdateRepeterFormData")]
        //public async Task<IActionResult> InsertOrUpdateRepeterFormData(RepeterFormData repeterFormData)
        //{
        //    try
        //    {
        //        var apiData = new WebApiResult();

        //        var dbProcessResult = await _fileUploadService.InsertOrUpdateRepeterFormData(
        //            repeterFormData.FormCode,
        //            repeterFormData.UserEmail,
        //            repeterFormData.ParentFormRecordId,
        //            repeterFormData.FileUploadColumnName,
        //            repeterFormData.FileUploadControlName,
        //            repeterFormData.TextCommentControlName,
        //            repeterFormData.TextCommentData,
        //            repeterFormData.RecordId);

        //        if (dbProcessResult.ResultGuid != null)
        //        {
        //            apiData.ResultStatus = dbProcessResult.ResultStatus;
        //            apiData.ResultGuid = dbProcessResult.ResultGuid;
        //            apiData.ResultMessage = dbProcessResult.ResultMessage;
        //        }
        //        else
        //        {
        //            apiData.ResultStatus = dbProcessResult.ResultStatus; ;
        //            apiData.ResultGuid = null;
        //            apiData.ResultMessage = dbProcessResult.ResultMessage;
        //        }

        //        return Ok(apiData);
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

        ////[Authorize]
        //[HttpGet("GetRepeterControlPhotoViewUrl/{formCode}/{recordId}")]
        //public async Task<IActionResult> GetRepeterControlPhotoViewUrl(string formCode, string RecordId)
        //{

        //    var fileBytes = await _fileUploadService.RepeterFormImageView(formCode, RecordId);
        //    if (fileBytes == null)
        //    {
        //        return NotFound();
        //    }
        //    return File(fileBytes, "application/octet-stream", RecordId, true);

        //}


        ////[Authorize]
        //[HttpGet("LoadAllRepeterFileList/{formCode}/{editModeRecordId}")]
        //public async Task<IActionResult> LoadAllRepeterFileList(string formCode, string editModeRecordId)
        //{
        //    if (string.IsNullOrWhiteSpace(formCode))
        //    {
        //        return BadRequest("Table name cannot be null or empty.");
        //    }


        //    var dataList = await _fileUploadService.LoadAllRepeterFileList(formCode, editModeRecordId);

        //    if (dataList == null || dataList.Count == 0)
        //    {
        //        return NotFound(new { Message = "No files found for the given record." });
        //    }

        //    // Add download link to each file's dictionary
        //    for (int i = 0; i < dataList.Count; i++)
        //    {
        //        var fileRecordId = dataList[i].ContainsKey("RecordId") ? dataList[i]["RecordId"]?.ToString() : null;
        //        var fileFormCode = dataList[i].ContainsKey("FormCode") ? dataList[i]["FormCode"]?.ToString() : formCode;
        //        //var fileLink = Url.Action("DownloadFile", "FileUpload", new { recordId = fileRecordId, formCode = fileFormCode }, Request.Scheme);

        //        var fileLink = Url.Action("GetRepeterControlPhotoViewUrl", "FileUpload", new { formCode = fileFormCode, recordId = fileRecordId }, Request.Scheme);
        //        dataList[i]["imagePreviewUrl"] = $"{fileLink}{dataList[i]["FileExtenssion"]?.ToString()}";
        //    }

        //    //var apiResult = new { apidata = dataList };

        //    return Ok(dataList);

        //}

        ////[Authorize]
        //[HttpDelete("DeleteRepeterControlPhoto/{formCode}/{recordId}")]
        //public async Task<IActionResult> DeleteRepeterControlPhoto(string formCode, string recordId)
        //{
        //    if (string.IsNullOrWhiteSpace(recordId))
        //    {
        //        return BadRequest("Table name cannot be null or empty.");
        //    }

        //    var dataList = await _fileUploadService.DeleteRepeterControlPhoto(formCode, recordId);

        //    //var apiResult = new { apidata = dataList };

        //    return Ok(dataList);


        //}
    }
}
