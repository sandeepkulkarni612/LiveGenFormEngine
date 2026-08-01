using DocumentFormat.OpenXml.Drawing;
using DocumentFormat.OpenXml.Drawing.Charts;
using DocumentFormat.OpenXml.Office.Word;
using DocumentFormat.OpenXml.Spreadsheet;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.PowerShell.Commands;
using Npgsql;
using NpgsqlTypes;
using System.Data;
using System.Diagnostics;
using Path = System.IO.Path;

namespace LiveGenFormEngineServer.Services
{

    public interface IFileUploadService
    {

        Task<List<Dictionary<string, object>>> LoadAllDocumentFileList(string formCode);
        Task<List<Dictionary<string, object>>> GetDocumentsByRecordId(string formCode, string recordId);
        Task<List<Dictionary<string, object>>> GetListOfAllDocumentsByContainerRecordId(string formCode, string recordId);
        Task<List<Dictionary<string, object>>> GetListOfRecordIdAndColumnName(string formCode, string recordId, string fileUploadColumnName);
        Task<List<Dictionary<string, object>>> SaveFileAsync(IFormFile file, string uploadType, int counter, string formCode, string userEmail, string rcordId, string FileUploadColumnName, string RecordGuid);
        Task<List<Dictionary<string, object>>> DownloadFileAsync(string fileName, string formCode);
        Task<List<Dictionary<string, object>>> DeleteDataRecordId(string recordId, string formCode);
        Task<object> SavePhotoComment(string PhotoCommentControlName, string dataUpdateHeader, string PhotoComment);
        Task<object> GetUniqueGuid(string formCode, string columnHeader);

        //--------------------------------------------------------------------------------------------------------------------------------------------------------


        // Task<List<(string, Guid)>> UploadMultipleFiles(List<IFormFile> files);

        Task<DBProcessResult> InsertOrUpdateRepeterUploadFile(IFormFile file, string uploadType, int counter, string formCode, string userEmail, string rcordId, string FileUploadColumnName, string fileUploadControlName, string textCommentControlName, string textCommentData, string formControlRecordId);
        Task<DBProcessResult> InsertOrUpdateRepeterFormData(string FormCode, string UserEmail, string ParentFormRecordId, string FileUploadColumnName, string FileUploadControlName, string TextCommentControlName, string TextCommentData, string RecordId);
        Task<byte[]> RepeterFormImageView(string formCode, string recordId);
        Task<List<Dictionary<string, object>>> LoadAllRepeterFileList(string formCode, string editModeRecordId);
        Task<object> DeleteRepeterControlPhoto(string recordId, string formCode);

    }

    public class FileUploadService : IFileUploadService
    {
        private readonly IWebHostEnvironment _webHostEnvironment;
        private readonly AppSettingUtilityService _filePathUtilityService;
        private readonly FileConvertToBase64Service _fileConvertToBase64Service;
        private readonly DataConversionHelper _dataConversionHelper;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly KeyCaseConverter _keyCaseConverter;
        private string _uploadDirectory;
        private readonly string _connectionString;
        string imageRecordId = String.Empty;
        string joinRecordId = String.Empty;
        string checkJoinGuid = String.Empty;
        string generatedRecordId = String.Empty;
        string _fileSecrateKey = String.Empty;
        string uniqueFolderId = String.Empty;
        string _tempFilesRoot = String.Empty;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;


        public FileUploadService(IWebHostEnvironment webHostEnvironment, SqlConnectionService configuration, IConfiguration fileUploadConfiguration,
            AppSettingUtilityService filePathUtilityService, FileConvertToBase64Service fileConvertToBase64Service, IHeaderTokenValidationService headerTokenValidationService,
            DataConversionHelper dataConversionHelper, PgSqlQueryExecutor pgSqlQueryExecutor, KeyCaseConverter keyCaseConverter
            )
        {
            _webHostEnvironment = webHostEnvironment;
            _connectionString = configuration.GetConnectionString();
            _fileConvertToBase64Service = fileConvertToBase64Service;
            _headerTokenValidationService = headerTokenValidationService;
            // string uploadPath = fileUploadConfiguration["FileUploadFolderName:folderName"];
            // this._uploadDirectory = Directory.GetCurrentDirectory() + $"/" + uploadPath + "/";
            this._uploadDirectory = filePathUtilityService.GetFileUploadPath();
            this._fileSecrateKey = filePathUtilityService.GetJwtSecretKey();// "shri-mahalaxmi-mata-prasnna-kolhapur";
            this._tempFilesRoot = filePathUtilityService.GetTempFilesPath();
            _dataConversionHelper = dataConversionHelper;
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _keyCaseConverter = keyCaseConverter;

        }

        private string GetUploadFolderPath()
        {
            var folder = _uploadDirectory;
            if (string.IsNullOrWhiteSpace(folder))
            {
                folder = "UploadedFiles";
            }

            if (!Path.IsPathRooted(folder))
            {
                folder = Path.Combine(_webHostEnvironment.ContentRootPath, folder);
            }

            return folder;
        }

        private string GetTempRootPath()
        {
            var folder = _tempFilesRoot;
            if (string.IsNullOrWhiteSpace(folder))
            {
                folder = Path.Combine(Path.GetTempPath(), "LiveGenFormEngine", "TempFiles");
            }

            if (!Path.IsPathRooted(folder))
            {
                folder = Path.Combine(_webHostEnvironment.ContentRootPath, folder);
            }

            return folder;
        }


        public async Task<List<Dictionary<string, object>>> LoadAllDocumentFileList(string formCode)
        {
            try
            {
                List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();

                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormDocumentDetails", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;

                        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GetListOfAllDocumentsUsingFormCode" });

                        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

                        string userEmail = _headerTokenValidationService.GetUserEmail();

                        command.Parameters.Add(new NpgsqlParameter("@UploadedBy", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = userEmail });

                        //  command.Parameters.Add(new NpgsqlParameter("@RecordGuid", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = recordId });

                        //command.Parameters.Add(new NpgsqlParameter("@FileUploadColumnName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = fileUploadColumnName });

                        //command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);

                            if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
                            {
                                foreach (DataRow row in ds.Tables[0].Rows)
                                {
                                    Dictionary<string, object> rowDict = new Dictionary<string, object>();

                                    foreach (DataColumn column in ds.Tables[0].Columns)
                                    {
                                        object value = row[column];
                                        rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
                                    }

                                    dataList.Add(rowDict);
                                }
                            }
                        }
                    }

                    await connection.CloseAsync();

                    // var apiResult = new { apidata = dataList };

                    bool hasKey = dataList.Any(d => d.ContainsKey("ResultStatus"));

                    // ✅ Safe key existence check
                    if (dataList.Count == 1 && dataList[0].ContainsKey("ResultStatus") && dataList[0]["ResultStatus"]?.ToString() == "FAILURE")
                    {
                        return null;
                    }
                    else
                    {
                        return dataList;
                    }
                }
            }
            catch
            {
                return null;
            }
        }


        public async Task<List<Dictionary<string, object>>> GetDocumentsByRecordId(string formCode, string recordId)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            try
            {
                string sql = @"SELECT * FROM livegen.form_document_details WHERE form_code = @formCode AND record_id = @recordId AND is_delete = false";

                dataList = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode),
                                                                         new NpgsqlParameter("@recordId", new Guid(recordId)));

            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

            return dataList;

        }

        public async Task<List<Dictionary<string, object>>> GetListOfAllDocumentsByContainerRecordId(string formCode, string recordId)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            try
            {
                string sql = @"SELECT * FROM livegen.form_document_details WHERE form_code = @formCode AND record_id_for_table_join = @recordId AND is_delete = false";

                dataList = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode),
                                                                         new NpgsqlParameter("@recordId", new Guid(recordId)));

            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetListOfAllDocumentsByContainerGuid: {ex.Message}");
                throw;
            }

            return dataList;

        }

        public async Task<List<Dictionary<string, object>>> GetListOfRecordIdAndColumnName(string formCode, string recordId, string fileUploadColumnName)
        {
            try
            {
                List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

                try
                {
                    string sql = @"SELECT * FROM livegen.form_document_details WHERE form_code = @formCode AND record_id_for_table_join = @recordId AND file_upload_column_name = @fileUploadColumnName AND is_delete = false";

                    dataList = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode),
                                                                             new NpgsqlParameter("@recordId", new Guid(recordId)),
                                                                             new NpgsqlParameter("@fileUploadColumnName", fileUploadColumnName));

                }
                catch (Exception ex)
                {
                    Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                    throw;
                }

                return dataList;
            }
            catch
            {
                return null;
            }
        }

        // public async Task<(string, string, Guid)> SaveFileAsync(IFormFile file, string uploadType, int counter, string formCode, string userEmail, string recordId, string fileUploadColumnName)
        public async Task<List<Dictionary<string, object>>> SaveFileAsync(IFormFile file, string uploadType, int counter, string formCode, string userEmail, string recordId, string fileUploadColumnName, string RecordGuid)
        {
            var resultList = new List<Dictionary<string, object>>();
            string tempFileName = String.Empty; // original uploaded file name
            string tempFilePath = String.Empty;
            string tempFolderPath = String.Empty;
            long ResultId = 0;
            Guid ResultGuid = Guid.Empty;

            var dbProcessResult = new DBProcessResult();

            if (Guid.TryParse(RecordGuid.ToString(), out Guid guidValue))
            {

                //try
                //{

                //    using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                //    {
                //        await connection.OpenAsync();
                //        using (NpgsqlCommand command = new NpgsqlCommand("SP_FormDocumentDetails", connection))
                //        {
                //            command.CommandType = CommandType.StoredProcedure;

                //            command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GetDataBeforeAnnotedImageUpload" });

                //            command.Parameters.Add(new NpgsqlParameter("@RecordIdForTableJoin", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = recordId.ToUpper() });

                //            command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

                //            command.Parameters.Add(new NpgsqlParameter("@RecordGuid", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = RecordGuid.ToUpper() });

                //            using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                //            {
                //                DataSet ds = new DataSet();
                //                da.Fill(ds);
                //                dataListBeforeAnnotedImageUpload = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                //            }

                //            await connection.CloseAsync();

                //        }

                //    }
                //}
                //catch (Exception e)
                //{
                //    Console.WriteLine(e.Message);
                //}

            }

            if (file == null || file.Length == 0)
            {
                throw new ArgumentException("File is empty or not provided.");
            }

            string uploadFolder = GetUploadFolderPath();
            if (!Directory.Exists(uploadFolder))
            {
                Directory.CreateDirectory(uploadFolder);
            }


            imageRecordId = Guid.NewGuid().ToString();
            // New Record Insert
            if (RecordGuid == "00000000-0000-0000-0000-000000000001" && recordId == "00000000-0000-0000-0000-000000000001")
            {
                joinRecordId = imageRecordId;
            }
            else if (recordId != null && recordId != "" && recordId != "undefined")
            {
                joinRecordId = recordId;
            }
            //else
            //{
            //    joinRecordId = imageRecordId.ToUpper();
            //}

            try
            {
                // 1. Create main temp folder from app settings (fallback to OS temp).
                string tempRoot = GetTempRootPath();
                if (!Directory.Exists(tempRoot))
                    Directory.CreateDirectory(tempRoot);

                // 2. Create a GUID folder inside TempFiles
                string guidFolder = Guid.NewGuid().ToString();
                tempFolderPath = Path.Combine(tempRoot, guidFolder.ToUpper());

                Directory.CreateDirectory(tempFolderPath); // ensure folder created

                // 3. Prepare file path inside GUID folder
                tempFileName = file.FileName;  // original uploaded file name
                tempFilePath = Path.Combine(tempFolderPath, tempFileName);

                // 4. Save file
                using (var fileStream = new FileStream(tempFilePath, FileMode.Create))
                {
                    await file.CopyToAsync(fileStream);
                }

                // Optional: return full path or GUID folder
                Console.WriteLine("File Saved At: " + tempFilePath);
            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }


            string fileName = System.IO.Path.GetFileNameWithoutExtension(file.FileName).Replace(" ", "");
            string fileExtension = System.IO.Path.GetExtension(file.FileName);
            string timeStamp = DateTime.UtcNow.ToString("yyyyMMddHHmmssfff");

            // Generate a unique file name
            string uniqueFileName = $"{imageRecordId.ToUpper()}_{fileName}_{timeStamp}{fileExtension}";

            string filePath = Path.Combine(uploadFolder, uniqueFileName);
            try
            {


                string insertSql = @"
                                        INSERT INTO livegen.form_document_details
                                        (
                                            client_id,
                                            client_code,
                                            form_name,
                                            form_code,
                                            user_email,
                                            record_id_for_table_join,
                                            file_upload_column_name,
                                            upload_path,
                                            azure_file_name,
                                            original_file_name,
                                            content_type,
                                            file_extension,
                                            file_size,
                                            upload_type,
                                            uploaded_by,
                                            created_by
                                        )
                                        VALUES
                                        (
                                            @clientId,
                                            @clientCode,
                                            (select client_form_name from livegen.form_css where form_code= @formCode),
                                            @formCode,
                                            @userEmail,
                                            @recordIdForTableJoin,
                                            @fileUploadColumnName,
                                            @uploadPath,
                                            @azureFileName,
                                            @originalFileName,
                                            @contentType,
                                            @fileExtension,
                                            @fileSize,
                                            @uploadType,
                                            @uploadedBy,
                                            @createdBy
                                        )
                                        RETURNING id, record_id, record_id_for_table_join;
                ";

                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(insertSql, conn);

                cmd.Parameters.Add("@clientId", NpgsqlTypes.NpgsqlDbType.Integer).Value = 1001;
                cmd.Parameters.Add("@clientCode", NpgsqlTypes.NpgsqlDbType.Text).Value = "SAND";
                //cmd.Parameters.Add("@formName", NpgsqlTypes.NpgsqlDbType.Text).Value = "formName" ?? "";
                cmd.Parameters.Add("@formCode", NpgsqlTypes.NpgsqlDbType.Text).Value = formCode ?? "";
                cmd.Parameters.Add("@userEmail", NpgsqlTypes.NpgsqlDbType.Text).Value = userEmail ?? "";

                cmd.Parameters.Add("@recordIdForTableJoin", NpgsqlTypes.NpgsqlDbType.Uuid).Value = new Guid(joinRecordId);
                cmd.Parameters.Add("@fileUploadColumnName", NpgsqlTypes.NpgsqlDbType.Text).Value = fileUploadColumnName ?? "";
                cmd.Parameters.Add("@uploadPath", NpgsqlTypes.NpgsqlDbType.Text).Value = uploadFolder ?? "";

                cmd.Parameters.Add("@azureFileName", NpgsqlTypes.NpgsqlDbType.Text).Value = uniqueFileName ?? "";
                cmd.Parameters.Add("@originalFileName", NpgsqlTypes.NpgsqlDbType.Text).Value = file.FileName ?? "";
                cmd.Parameters.Add("@contentType", NpgsqlTypes.NpgsqlDbType.Text).Value = file.ContentType ?? "";
                cmd.Parameters.Add("@fileExtension", NpgsqlTypes.NpgsqlDbType.Text).Value = Path.GetExtension(file.FileName) ?? "";
                cmd.Parameters.Add("@fileSize", NpgsqlTypes.NpgsqlDbType.Bigint).Value = file.Length;

                cmd.Parameters.Add("@uploadType", NpgsqlTypes.NpgsqlDbType.Text).Value = "Single";
                cmd.Parameters.Add("@uploadedBy", NpgsqlTypes.NpgsqlDbType.Text).Value = userEmail ?? "";
                cmd.Parameters.Add("@createdBy", NpgsqlTypes.NpgsqlDbType.Text).Value = userEmail ?? "";

                await using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    var dict = new Dictionary<string, object>
                    {
                        ["ResultId"] = reader.GetInt64(reader.GetOrdinal("id")),
                        ["ResultGuid"] = reader.GetGuid(reader.GetOrdinal("record_id")),
                        ["AzureFileName"] = uniqueFileName,
                        ["RecordIdForTableJoin"] = reader.GetGuid(reader.GetOrdinal("record_id_for_table_join")),
                        ["UploadType"] = "Single",
                        ["ResultMessage"] = "File Upload Starting",
                        ["UploadStatus"] = "Processing",
                        ["FileUrl"] = "",
                    };
                    resultList.Add(dict);
                }

            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }

            try
            {

                string key = this._fileSecrateKey;

                string cloudStorageFileName = Path.GetFileNameWithoutExtension(tempFilePath);

                string encryptedFileUploadName = Path.GetFileNameWithoutExtension(filePath) ?? string.Empty;

                string encryptedUploadFilePath = Path.Combine(uploadFolder ?? string.Empty, encryptedFileUploadName + ".aes");

                AESFileEncryptionUtilityService.EncryptFile(tempFilePath, encryptedUploadFilePath, key);
                Console.WriteLine("File encrypted successfully.");

                if (Directory.Exists(tempFolderPath))
                {
                    Directory.Delete(tempFolderPath, true);  // true = delete recursively
                }

            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }

            try
            {
                string updateSql = @"
                                        UPDATE livegen.form_document_details
                                        SET
                                            upload_end_time = NOW(),
                                            request_complete_time = NOW(),
                                            process_time = EXTRACT(EPOCH FROM (NOW() - upload_start_time))
                                        WHERE record_id = @recordId
                                        RETURNING id, record_id, record_id_for_table_join;
                ";

                await using var conn = new NpgsqlConnection(_connectionString);
                await conn.OpenAsync();

                await using var cmd = new NpgsqlCommand(updateSql, conn);
                cmd.Parameters.Add("@recordId", NpgsqlTypes.NpgsqlDbType.Uuid).Value = resultList[0]["ResultGuid"];

                await using var reader = await cmd.ExecuteReaderAsync();

                while (await reader.ReadAsync())
                {
                    var dict = new Dictionary<string, object>
                    {
                        ["ResultId"] = reader.GetInt64(reader.GetOrdinal("id")),
                        ["AzureFileName"] = uniqueFileName != null ? uniqueFileName : "",
                        ["RecordIdForTableJoin"] = reader.GetGuid(reader.GetOrdinal("record_id_for_table_join")),
                        ["ResultGuid"] = reader.GetGuid(reader.GetOrdinal("record_id")),
                        ["UploadType"] = "Single",
                        ["ResultMessage"] = "File Upload Completed",
                        ["UploadStatus"] = "Success",
                        ["FileUrl"] = "",


                    };
                    resultList.Add(dict);
                }

            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }


            //if (RecordGuid != "00000000-0000-0000-0000-000000000000" && Guid.TryParse(RecordGuid.ToString(), out Guid guidValue2))
            //{
            //    string[] selectedKeys = { "FileComment", "FromDate", "ToDate" };

            //    if (dataListBeforeAnnotedImageUpload[0]["RecordGuid"].ToString() != null)
            //    {
            //        // Get only keys that exist in the dictionary
            //        var existingKeys = selectedKeys
            //            .Where(k => dataListBeforeAnnotedImageUpload[0].ContainsKey(k))
            //            .ToList();

            //        if (existingKeys.Any()) // safer than checking != null
            //        {
            //            foreach (var key in existingKeys)
            //            {
            //                var dataHeaderName = key; // the key name
            //                var dataText = dataListBeforeAnnotedImageUpload[0][key]?.ToString();
            //                var ResultGuid = dataListUploadStart[0]["ResultGuid"].ToString();

            //                var result = await this.SavePhotoComment(ResultGuid, dataHeaderName, dataText);

            //            }
            //        }

            //        // After annotation applied upload new image for that uploaded new image remaning data like file comment , expiration duration update this data to new annoted image

            //        if (dataListBeforeAnnotedImageUpload[0].Count > 0)
            //        {
            //            var obj = await this.DeleteDataRecordId(
            //                dataListBeforeAnnotedImageUpload[0]["RecordGuid"].ToString(), // Don't change this is table column name
            //                dataListBeforeAnnotedImageUpload[0]["FormCode"].ToString()
            //            );
            //        }
            //    }
            //}

            return resultList;
        }

        public async Task<List<Dictionary<string, object>>> DownloadFileAsync(string formCode, string recordId)
        {
            string azureFileName = String.Empty;
            string originalFileName = String.Empty;
            string contentType = String.Empty;
            string fileExtension = String.Empty;
            string fileSize = String.Empty;
            string uploadPathFromRecord = String.Empty;
            string tempFilePath = String.Empty;
            string tempFolderPath = String.Empty;


            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            if (string.IsNullOrEmpty(recordId))
            {
                throw new ArgumentException("File name is not provided.");
            }

            try
            {
                string sql = @"SELECT * FROM livegen.form_document_details WHERE form_code = @formCode AND record_id = @recordId AND is_delete = false LIMIT 1;";

                dataList = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode),
                                                                          new NpgsqlParameter("@recordId", new Guid(recordId)));

                if (dataList.Count > 0)
                {
                    azureFileName = dataList[0]["AzureFileName"]?.ToString();
                    originalFileName = dataList[0]["OriginalFileName"]?.ToString();
                    contentType = dataList[0]["ContentType"]?.ToString() ?? "application/octet-stream";
                    fileExtension = dataList[0]["FileExtension"]?.ToString();
                    fileSize = dataList[0]["FileSize"]?.ToString();
                    uploadPathFromRecord = dataList[0].ContainsKey("UploadPath")
                        ? dataList[0]["UploadPath"]?.ToString() ?? string.Empty
                        : string.Empty;

                    try
                    {
                        if (string.IsNullOrWhiteSpace(azureFileName))
                        {
                            throw new FileNotFoundException("Stored file name is missing.");
                        }

                        string encryptedFilePath = ResolveEncryptedFilePath(azureFileName, uploadPathFromRecord);

                        uniqueFolderId = Guid.NewGuid().ToString();

                        var downloadOutputName = string.IsNullOrWhiteSpace(originalFileName)
                            ? azureFileName
                            : originalFileName;

                        tempFilePath = AESFileEncryptionUtilityService.getDecryptedFileFullPathFromEncrypted(
                            encryptedFilePath,
                            this._fileSecrateKey,
                            uniqueFolderId,
                            downloadOutputName,
                            GetTempRootPath());
                        Console.WriteLine("File decrypted successfully.");

                    }
                    catch (Exception e)
                    {
                        Console.WriteLine(e.Message);
                    }

                }

            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }


            if (string.IsNullOrEmpty(tempFilePath))
            {
                if (Directory.Exists(tempFolderPath))
                {
                    Directory.Delete(tempFolderPath, true);  // true = delete recursively
                }

                throw new FileNotFoundException("File name not found in database.");
            }


            if (!File.Exists(tempFilePath))
            {
                if (Directory.Exists(tempFolderPath))
                {
                    Directory.Delete(tempFolderPath, true);  // true = delete recursively
                }

                throw new FileNotFoundException("File not found on server.", tempFilePath);
            }

            // Read file bytes
            byte[] fileBytes;
            using (var memoryStream = new MemoryStream())
            using (var fileStream = new FileStream(tempFilePath, FileMode.Open, FileAccess.Read))
            {
                await fileStream.CopyToAsync(memoryStream);
                fileBytes = memoryStream.ToArray();
            }

            // Clean up temporary files
            if (File.Exists(tempFilePath))
            {
                string directoryPath = System.IO.Path.GetDirectoryName(tempFilePath);
                if (Directory.Exists(directoryPath))
                {
                    Directory.Delete(directoryPath, true);  // true = delete recursively
                    Console.WriteLine("Temporary files deleted successfully.");
                }

            }

            //✅ Add file bytes and other metadata to result
            if (dataList.Count > 0)
            {
                dataList[0]["FileBytes"] = fileBytes;
                dataList[0]["DownloadFileName"] = originalFileName ?? Path.GetFileName(tempFilePath);
                dataList[0]["DownloadContentType"] = contentType;
            }
            //else
            //{

            //    dataList[0]["FileBytes"] = fileBytes;
            //dataList[0]["DownloadFileName"] = originalFileName ?? Path.GetFileName(tempFilePath);
            //dataList[0]["DownloadContentType"] = contentType;

            return dataList;
        }

        private string ResolveEncryptedFilePath(string azureFileName, string uploadPathFromRecord)
        {
            var candidateRoots = new List<string>();

            if (!string.IsNullOrWhiteSpace(uploadPathFromRecord))
            {
                candidateRoots.Add(uploadPathFromRecord);
            }

            candidateRoots.Add(GetUploadFolderPath());

            if (!string.IsNullOrWhiteSpace(_uploadDirectory))
            {
                candidateRoots.Add(_uploadDirectory);
            }

            var distinctRoots = candidateRoots
                .Where(r => !string.IsNullOrWhiteSpace(r))
                .Select(NormalizeRootPath)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var fileName = Path.GetFileName(azureFileName) ?? string.Empty;
            var baseName = Path.GetFileNameWithoutExtension(fileName) ?? string.Empty;

            var candidateEncryptedNames = new[]
            {
                fileName,
                fileName + ".aes",
                baseName + ".aes"
            }
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

            foreach (var root in distinctRoots)
            {
                foreach (var candidateName in candidateEncryptedNames)
                {
                    var exactPath = Path.Combine(root, candidateName);
                    if (File.Exists(exactPath))
                    {
                        return exactPath;
                    }
                }

                if (!Directory.Exists(root))
                {
                    continue;
                }

                // Linux is case-sensitive; scan for close encrypted-name matches as a fallback.
                var expectedNames = new[]
                {
                    fileName.ToLowerInvariant(),
                    (fileName + ".aes").ToLowerInvariant(),
                    (baseName + ".aes").ToLowerInvariant()
                };

                var matchedEncrypted = Directory
                    .EnumerateFiles(root, "*.aes", SearchOption.TopDirectoryOnly)
                    .FirstOrDefault(file =>
                    {
                        var name = Path.GetFileName(file).ToLowerInvariant();
                        if (expectedNames.Contains(name))
                        {
                            return true;
                        }

                        return name.StartsWith((baseName + "_").ToLowerInvariant(), StringComparison.Ordinal)
                            || name.StartsWith(baseName.ToLowerInvariant(), StringComparison.Ordinal);
                    });

                if (!string.IsNullOrWhiteSpace(matchedEncrypted))
                {
                    return matchedEncrypted;
                }
            }

            if (distinctRoots.Count > 0)
            {
                return Path.Combine(distinctRoots[0], fileName + ".aes");
            }

            return Path.Combine(GetUploadFolderPath(), fileName + ".aes");
        }

        private string NormalizeRootPath(string root)
        {
            var normalized = (root ?? string.Empty).Trim();

            if (!Path.IsPathRooted(normalized))
            {
                normalized = Path.Combine(_webHostEnvironment.ContentRootPath, normalized);
            }

            return normalized;
        }

        public async Task<List<Dictionary<string, object>>> DeleteDataRecordId(string recordId, string formCode)
        {
            try
            {

                List<Dictionary<string, object>> resultList = new List<Dictionary<string, object>>();

                try
                {
                    string updateSql = @"
                                        UPDATE livegen.form_document_details
                                        SET
                                            is_active = false,
                                            is_delete = true,
                                            updated_date = NOW()
                                        WHERE record_id = @recordId
                                        RETURNING id, record_id, azure_file_name, original_file_name;
                ";

                    await using var conn = new NpgsqlConnection(_connectionString);
                    await conn.OpenAsync();

                    await using var cmd = new NpgsqlCommand(updateSql, conn);
                    cmd.Parameters.Add("@recordId", NpgsqlTypes.NpgsqlDbType.Uuid).Value = new Guid(recordId);

                    await using var reader = await cmd.ExecuteReaderAsync();
                    while (await reader.ReadAsync())
                    {
                        var dict = new Dictionary<string, object>
                        {
                            ["ResultId"] = reader.GetInt64(reader.GetOrdinal("id")),
                            ["DeletedFileName"] = reader.GetString(reader.GetOrdinal("azure_file_name")),
                            ["ResultGuid"] = reader.GetGuid(reader.GetOrdinal("record_id")),
                            ["UploadType"] = "Single",
                            ["ResultMessage"] = "File Deleted successfully",
                            ["UploadStatus"] = "Success",


                        };
                        resultList.Add(dict);
                    }

                    string DeletedFileName = resultList[0]["DeletedFileName"]?.ToString();

                    string deleteEncryptedFileName = Path.GetFileNameWithoutExtension(resultList[0]["DeletedFileName"]?.ToString());

                    string ResultMessage = resultList[0]["DeletedFileName"]?.ToString();

                    string filePath = System.IO.Path.Combine(GetUploadFolderPath(), deleteEncryptedFileName + ".aes");
                    if (File.Exists(filePath))
                    {
                        try
                        {
                            File.Delete(filePath);
                        }
                        catch (Exception ex)
                        {
                            // Optionally log the error, but still return DB success
                            Console.WriteLine($"File deletion error: {ex.Message}");
                        }
                    }

                    return resultList;
                }
                catch (Exception ex)
                {
                    Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                    throw;
                }




                //var dbProcessResult = new DBProcessResult();

                //using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                //{
                //    await connection.OpenAsync();

                //    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormDocumentDetails", connection))
                //    {
                //        command.CommandType = CommandType.StoredProcedure;

                //        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "DeleteUsingRecordGuid" });

                //        command.Parameters.Add(new NpgsqlParameter("@RecordGuid", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = recordId.ToUpper() });

                //        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

                //        //command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                //        //await command.ExecuteNonQueryAsync();

                //        //string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString();


                //        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                //        {
                //            DataSet ds = new DataSet();
                //            da.Fill(ds);
                //            dataList = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                //        }

                //        await connection.CloseAsync();





                //        //var apiResult = new { apidata = message };

                //        //if (jsonDataOutput != null && jsonDataOutput != "")
                //        //{
                //        return dataList;
                //        //}
                //        //else
                //        //{
                //        //    return "File Not Deleted";
                //        //}
                //    }
                //}
            }
            catch (ArgumentException ex)
            {
                return null;
            }
            catch (Exception ex)
            {
                return null;
            }
        }




        public async Task<DBProcessResult> InsertOrUpdateRepeterUploadFile(IFormFile file, string uploadType, int counter, string formCode, string userEmail, string onEditRecordId, string fileUploadColumnName, string fileUploadControlName, string textCommentControlName, string textCommentData, string formControlRecordId)
        {
            List<Dictionary<string, object>> dataListUploadStart = new List<Dictionary<string, object>>();
            List<Dictionary<string, object>> dataListUploadEnd = new List<Dictionary<string, object>>();

            var dbProcessResult = new DBProcessResult();


            if (file == null || file.Length == 0)
            {
                throw new ArgumentException("File is empty or not provided.");
            }

            // Define the upload folder
            ///string uploadFolder = Path.Combine(_webHostEnvironment.ContentRootPath, "UploadedFiles");
            string uploadFolder = GetUploadFolderPath();
            if (!Directory.Exists(uploadFolder))
            {
                Directory.CreateDirectory(uploadFolder);
            }

            //if (uploadType == "Multiple" && counter == 0)
            //{
            //    uploadType = "Multiple";
            //    joinRecordId = Guid.NewGuid().ToString();
            //    imageRecordId = Guid.NewGuid().ToString();
            //}
            //else
            //if (uploadType == "Single" && counter == 0)
            //{
            //    uploadType = "Single";
            imageRecordId = Guid.NewGuid().ToString().ToUpper();
            if (onEditRecordId != null && onEditRecordId != "" && onEditRecordId != "undefined")
            {
                joinRecordId = onEditRecordId;
            }
            else
            {
                joinRecordId = imageRecordId.ToUpper();
            }

            //}
            //else
            //{
            //imageRecordId = Guid.NewGuid().ToString();
            //}

            //if(recordId = null)
            //{

            //}


            // string guid = Guid.NewGuid().ToString();
            string fileName = System.IO.Path.GetFileNameWithoutExtension(file.FileName).Replace(" ", "");
            string fileExtension = System.IO.Path.GetExtension(file.FileName);
            string timeStamp = DateTime.UtcNow.ToString("yyyyMMddHHmmssfff");

            // Generate a unique file name
            string uniqueFileName = $"{imageRecordId.ToUpper()}_{fileName}_{timeStamp}{fileExtension}";

            string filePath = Path.Combine(uploadFolder, uniqueFileName);
            // string filePath = Path.Combine(uploadFolder, uniqueFileName);
            try
            {

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();
                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormRepeterImageData", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;

                        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "RepeterUploadFile" });

                        //   command.Parameters.Add(new NpgsqlParameter("@ClientName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "ABCD" });

                        //       command.Parameters.Add(new NpgsqlParameter("@ClientCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "ABCD" });

                        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

                        //command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "ABCD" });

                        command.Parameters.Add(new NpgsqlParameter("@UploadType", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = uploadType });

                        command.Parameters.Add(new NpgsqlParameter("@RecordIdForTableJoin", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = joinRecordId.ToUpper() });

                        command.Parameters.Add(new NpgsqlParameter("@OnEditRecordId", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = onEditRecordId });

                        command.Parameters.Add(new NpgsqlParameter("@AzureFileName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = uniqueFileName });

                        command.Parameters.Add(new NpgsqlParameter("@OriginalFileName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = file.FileName });

                        command.Parameters.Add(new NpgsqlParameter("@FolderPath", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = uploadFolder });

                        command.Parameters.Add(new NpgsqlParameter("@ContentType", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = file.ContentType });

                        command.Parameters.Add(new NpgsqlParameter("@FileExtenssion", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = fileExtension });

                        command.Parameters.Add(new NpgsqlParameter("@FileSize", NpgsqlTypes.NpgsqlDbType.Bigint) { Value = file.Length });

                        command.Parameters.Add(new NpgsqlParameter("@UploadedBy", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = userEmail });

                        command.Parameters.Add(new NpgsqlParameter("@FileUploadColumnName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = fileUploadColumnName });

                        command.Parameters.Add(new NpgsqlParameter("@FileUploadControlName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = fileUploadControlName });

                        command.Parameters.Add(new NpgsqlParameter("@TextCommentControlName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = textCommentControlName });

                        command.Parameters.Add(new NpgsqlParameter("@TextCommentData", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = textCommentData });

                        Guid guidValue;
                        command.Parameters.Add(new NpgsqlParameter("@formControlRecordId", NpgsqlTypes.NpgsqlDbType.Varchar)
                        {
                            Value = Guid.TryParse(formControlRecordId, out guidValue) ? (object)formControlRecordId : DBNull.Value
                        });



                        //command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);
                            dataListUploadStart = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                        }

                        dbProcessResult = StringUtilityService.DataListMapDbProcessResult(dataListUploadStart);

                        // imageRecordId = command.Parameters["@OutputMessage"].Value.ToString();

                        await connection.CloseAsync();

                    }

                }

            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }

            try
            {
                // Save the file
                using (var fileStream = new FileStream(filePath, FileMode.Create))
                {
                    await file.CopyToAsync(fileStream);
                }

            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }


            try
            {

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();
                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormRepeterImageData", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;

                        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "RepeterUploadEnd" });

                        command.Parameters.Add(new NpgsqlParameter("@formControlRecordId", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = dbProcessResult.ResultId });

                        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

                        //command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);
                            dataListUploadEnd = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                        }

                        dbProcessResult = StringUtilityService.DataListMapDbProcessResult(dataListUploadEnd);

                        // imageRecordId = command.Parameters["@OutputMessage"].Value.ToString();

                        await connection.CloseAsync();

                    }

                }
            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }


            // if (uploadType == "Multiple" && counter == 0)
            // {
            //     uploadType = "Multiple";
            //     checkJoinGuid = Guid.Parse(joinRecordId).ToString();

            // }
            // else
            //if (uploadType == "Single" && counter == 0)
            // {
            //     uploadType = "Single";
            //     checkJoinGuid = Guid.Parse(joinRecordId).ToString(); ;

            // }

            return dbProcessResult;
        }

        public async Task<DBProcessResult?> InsertOrUpdateRepeterFormData(string FormCode, string UserEmail, string ParentFormRecordId, string FileUploadColumnName, string FileUploadControlName, string TextCommentControlName, string TextCommentData, string RecordId)
        {
            var dbProcessResult = new DBProcessResult();
            List<Dictionary<string, object>> commentDataUpdate = new List<Dictionary<string, object>>();

            try
            {
                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();
                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormRepeterImageData", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;

                        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "UpdateRepeterTextCommentData" });

                        //   command.Parameters.Add(new NpgsqlParameter("@ClientName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "ABCD" });

                        //       command.Parameters.Add(new NpgsqlParameter("@ClientCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "ABCD" });

                        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = FormCode });

                        //command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "ABCD" });

                        command.Parameters.Add(new NpgsqlParameter("@UploadType", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "Single" });

                        command.Parameters.Add(new NpgsqlParameter("@RecordIdForTableJoin", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = ParentFormRecordId.ToUpper() });

                        command.Parameters.Add(new NpgsqlParameter("@formControlRecordId", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = RecordId });

                        //command.Parameters.Add(new NpgsqlParameter("@AzureFileName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = uniqueFileName });

                        //command.Parameters.Add(new NpgsqlParameter("@OrignalFileName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = file.FileName });

                        //command.Parameters.Add(new NpgsqlParameter("@FolderPath", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = this._uploadDirectory });

                        //command.Parameters.Add(new NpgsqlParameter("@ContentType", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = file.ContentType });

                        //command.Parameters.Add(new NpgsqlParameter("@FileExtenssion", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = fileExtension });

                        //command.Parameters.Add(new NpgsqlParameter("@FileSize", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = file.Length });

                        command.Parameters.Add(new NpgsqlParameter("@UploadedBy", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = UserEmail });

                        command.Parameters.Add(new NpgsqlParameter("@FileUploadColumnName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = FileUploadColumnName });

                        command.Parameters.Add(new NpgsqlParameter("@FileUploadControlName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = FileUploadControlName });

                        command.Parameters.Add(new NpgsqlParameter("@TextCommentControlName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = TextCommentControlName });

                        command.Parameters.Add(new NpgsqlParameter("@TextCommentData", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = TextCommentData });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);
                            commentDataUpdate = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                        }

                        dbProcessResult = StringUtilityService.DataListMapDbProcessResult(commentDataUpdate);

                        // imageRecordId = command.Parameters["@OutputMessage"].Value.ToString();

                        await connection.CloseAsync();

                    }

                }

            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }

            return dbProcessResult;
        }

        public async Task<byte[]> RepeterFormImageView(string formCode, string recordId)
        {
            string downloadFileName = "";

            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            var dbProcessResult = new DBProcessResult();

            if (string.IsNullOrEmpty(recordId))
            {
                throw new ArgumentException("File name is not provided.");
            }

            try
            {

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();
                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormRepeterImageData", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;

                        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "RepeterFormImageView" });

                        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

                        command.Parameters.Add(new NpgsqlParameter("@formControlRecordId", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = recordId.ToUpper() });

                        //command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                        // await command.ExecuteNonQueryAsync();

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);

                            if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
                            {
                                foreach (DataRow row in ds.Tables[0].Rows)
                                {
                                    Dictionary<string, object> rowDict = new Dictionary<string, object>();

                                    foreach (DataColumn column in ds.Tables[0].Columns)
                                    {
                                        object value = row[column];
                                        rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
                                    }

                                    dataList.Add(rowDict);
                                }
                            }
                        }

                        await connection.CloseAsync();

                        dbProcessResult = StringUtilityService.DataListMapDbProcessResult(dataList);

                        if (dbProcessResult.ResultJson.fileName != null)
                        {
                            downloadFileName = dbProcessResult.ResultJson.fileName;
                        }

                    }

                }
            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }

            if (downloadFileName != null)
            {
                // Define the upload folder (same as the one used in SaveFileAsync)
                //string uploadFolder = Path.Combine(_webHostEnvironment.ContentRootPath, "UploadedFiles");
                string uploadFolder = GetUploadFolderPath();
                downloadFileName = System.IO.Path.Combine(uploadFolder, downloadFileName);

            }

            // Check if the file exists
            if (!System.IO.File.Exists(downloadFileName))
            {
                throw new FileNotFoundException("File not found.");
            }

            // Read the file and return as a byte array
            var memoryStream = new MemoryStream();
            using (var fileStream = new FileStream(downloadFileName, FileMode.Open, FileAccess.Read))
            {
                await fileStream.CopyToAsync(memoryStream);
            }

            return memoryStream.ToArray();
        }


        public async Task<List<Dictionary<string, object>>> LoadAllRepeterFileList(string formCode, string editModeRecordId)
        {
            try
            {
                List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();

                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormRepeterImageData", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;

                        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "GetListOfAllRepeterFileListUsingFormCode" });

                        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

                        command.Parameters.Add(new NpgsqlParameter("@RecordIdForTableJoin", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = editModeRecordId.ToUpper() });

                        //command.Parameters.Add(new NpgsqlParameter("@FileUploadColumnName", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = fileUploadColumnName });

                        //command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);

                            if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
                            {
                                foreach (DataRow row in ds.Tables[0].Rows)
                                {
                                    Dictionary<string, object> rowDict = new Dictionary<string, object>();

                                    foreach (DataColumn column in ds.Tables[0].Columns)
                                    {
                                        object value = row[column];
                                        rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
                                    }

                                    dataList.Add(rowDict);
                                }
                            }
                        }
                    }

                    await connection.CloseAsync();

                    // var apiResult = new { apidata = dataList };

                    return dataList;
                }
            }
            catch
            {
                return null;
            }
        }


        public async Task<object> DeleteRepeterControlPhoto(string formCode, string recordId)
        {
            try
            {
                List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

                var dbProcessResult = new DBProcessResult();

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();

                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormRepeterImageData", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;

                        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "DeleteUsingRecordId" });

                        command.Parameters.Add(new NpgsqlParameter("@formControlRecordId", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = recordId });

                        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = formCode });

                        //command.Parameters.Add(new NpgsqlParameter("@OutputMessage", NpgsqlTypes.NpgsqlDbType.Varchar) { Direction = ParameterDirection.Output });

                        //await command.ExecuteNonQueryAsync();

                        //string jsonDataOutput = command.Parameters["@OutputMessage"].Value.ToString();


                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);

                            if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
                            {
                                foreach (DataRow row in ds.Tables[0].Rows)
                                {
                                    Dictionary<string, object> rowDict = new Dictionary<string, object>();

                                    foreach (DataColumn column in ds.Tables[0].Columns)
                                    {
                                        object value = row[column];
                                        rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
                                    }

                                    dataList.Add(rowDict);
                                }
                            }
                        }

                        await connection.CloseAsync();

                        dbProcessResult = StringUtilityService.DataListMapDbProcessResult(dataList);

                        string message = dbProcessResult.ResultJson.message;

                        string deletedFileName = dbProcessResult.ResultJson.deletedFileName;

                        await connection.CloseAsync();

                        if (message.Equals("File deleted successfully"))
                        {
                            // Attempt to delete the file from the file system
                            // Get the file name from the database if needed, or assume recordId is the file name
                            string filePath = System.IO.Path.Combine(this._uploadDirectory, deletedFileName);
                            if (File.Exists(filePath))
                            {
                                try
                                {
                                    File.Delete(filePath);
                                }
                                catch (Exception ex)
                                {
                                    // Optionally log the error, but still return DB success
                                    Console.WriteLine($"File deletion error: {ex.Message}");
                                }
                            }
                        }

                        //var apiResult = new { apidata = message };

                        //if (jsonDataOutput != null && jsonDataOutput != "")
                        //{
                        return dbProcessResult;
                        //}
                        //else
                        //{
                        //    return "File Not Deleted";
                        //}
                    }
                }
            }
            catch (ArgumentException ex)
            {
                return ex.Message;
            }
            catch (Exception ex)
            {
                return $"Internal server error: {ex.Message}";
            }
        }


        public async Task<object> SavePhotoComment(string PhotoCommentControlName, string dataUpdateHeader, string dataText)
        {
            object processResult = null;

            List<Dictionary<string, object>> fileCommentUpdated = new List<Dictionary<string, object>>();

            try
            {

                var columnName = _keyCaseConverter.StringConvertToSnakeCase(dataUpdateHeader);

                string sql = $@"
                                  UPDATE livegen.form_document_details
                                  SET {columnName} = @dataText,
                                    updated_by = 'System', updated_date = NOW()
                                  WHERE record_id = @record_id
                                    AND is_active = TRUE;
                              ";

                await using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync();

                await using var cmd = new NpgsqlCommand(sql, connection);

                cmd.Parameters.AddWithValue("@record_id", new Guid(PhotoCommentControlName.ToString()));

                if (dataUpdateHeader == "FromDate" || dataUpdateHeader == "ToDate")
                {
                    if (DateTime.TryParse(dataText, out DateTime parsedDate))
                    {
                        cmd.Parameters.AddWithValue("@dataText", parsedDate);
                    }
                    else
                    {
                        throw new Exception("Invalid date format");
                    }
                }
                else if (dataUpdateHeader == "FileComment" || dataUpdateHeader == "RemarkNote")
                {
                    cmd.Parameters.AddWithValue("@dataText", dataText);
                }

                int affectedRows = await cmd.ExecuteNonQueryAsync();

                return affectedRows > 0 ? $"Success :  {dataUpdateHeader} data updated successfully." : $"Error : {dataUpdateHeader} data updated failed.";   

            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
                return 0;
            }



        }

        public async Task<object> GetUniqueGuid(string formCode, string columnHeader)
        {
            object processResult = null;

            try
            {
                string newGuid;
                bool exists;

                do
                {
                    // Generate new GUID
                    newGuid = Guid.NewGuid().ToString();

                    // Check if GUID already exists
                    string sql = @" SELECT COUNT(1)
                                    FROM livegen.form_document_details
                                    WHERE record_id_for_table_join = @guid";

                    var result = await _pgSqlQueryExecutor.ExecuteAsync(sql, new NpgsqlParameter("@guid", newGuid));

                    exists = result > 0;

                } while (exists);

                processResult = newGuid;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUniqueGuid: {ex.Message}");
                throw;
            }

            return processResult;
        }

        private static readonly Dictionary<string, List<byte[]>> _fileSignatures = new()
        {
            { ".jpg", new List<byte[]> { new byte[] { 0xFF, 0xD8, 0xFF } } },
            { ".jpeg", new List<byte[]> { new byte[] { 0xFF, 0xD8, 0xFF } } },
            { ".png", new List<byte[]> { new byte[] { 0x89, 0x50, 0x4E, 0x47 } } },
            { ".gif", new List<byte[]> { new byte[] { 0x47, 0x49, 0x46, 0x38 } } },
            { ".pdf", new List<byte[]> { new byte[] { 0x25, 0x50, 0x44, 0x46 } } },
            { ".docx", new List<byte[]> { new byte[] { 0x50, 0x4B, 0x03, 0x04 } } },
            { ".xlsx", new List<byte[]> { new byte[] { 0x50, 0x4B, 0x03, 0x04 } } },
            { ".zip",  new List<byte[]> { new byte[] { 0x50, 0x4B, 0x03, 0x04 } } }
        };

        public static async Task<bool> ValidateFileSignatureAsync(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return false;

            string extension = System.IO.Path.GetExtension(file.FileName).ToLowerInvariant();

            if (!_fileSignatures.ContainsKey(extension))
                return false;

            // Read the first bytes of the file
            using var stream = file.OpenReadStream();
            using var reader = new BinaryReader(stream);

            byte[] headerBytes = reader.ReadBytes(_fileSignatures[extension].Max(h => h.Length));

            bool isValid = _fileSignatures[extension]
                .Any(signature => headerBytes.Take(signature.Length).SequenceEqual(signature));

            return await Task.FromResult(isValid);
        }



        //public async Task<List<(string, Guid)>> UploadMultipleFiles(List<IFormFile> files)
        //{
        //    if (files == null || files.Count == 0)
        //    {
        //        throw new ArgumentException("No files provided.");
        //    }

        //    var savedFiles = new List<(string, Guid)>();

        //    // Define the upload folder
        //    string uploadFolder = Path.Combine(_webHostEnvironment.ContentRootPath, this._uploadDirectory);
        //    if (!Directory.Exists(uploadFolder))
        //    {
        //        Directory.CreateDirectory(uploadFolder);
        //    }

        //    foreach (var file in files)
        //    {
        //        if (file.Length == 0)
        //        {
        //            continue; // Skip empty files
        //        }

        //        string guid = Guid.NewGuid().ToString();
        //        string fileName = Path.GetFileNameWithoutExtension(file.FileName).Replace(" ", "");
        //        string fileExtension = Path.GetExtension(file.FileName);
        //        string timeStamp = DateTime.UtcNow.ToString("yyyyMMddHHmmssfff");

        //        // Generate a unique file name
        //        string uniqueFileName = $"{guid}_{fileName}_{timeStamp}{fileExtension}";
        //        string filePath = Path.Combine(uploadFolder, uniqueFileName);

        //        // Save the file
        //        using (var fileStream = new FileStream(filePath, FileMode.Create))
        //        {
        //            await file.CopyToAsync(fileStream);
        //        }

        //        // Store result
        //        savedFiles.Add((uniqueFileName, Guid.Parse(guid)));
        //    }

        //    return savedFiles;
        //}

        //public static string CheckFileSignature(string filePath)
        //{
        //    string extension = Path.GetExtension(filePath).TrimStart('.').ToLower();

        //    if (extension == "pdf")
        //    {
        //        // Read first 2 KB instead of 4 bytes
        //        byte[] buffer = new byte[2048];

        //        using (FileStream fs = new FileStream(filePath, FileMode.Open, FileAccess.Read))
        //        {
        //            int read = fs.Read(buffer, 0, buffer.Length);

        //            // Convert to string to search for "%PDF"
        //            string headerText = Encoding.ASCII.GetString(buffer, 0, read);

        //            // Check for PDF anywhere in beginning (handles HTML + PDF)
        //            if (headerText.Contains("%PDF-") && extension == "pdf")
        //            {
        //                return "PDF document";
        //            }
        //        }
        //    }

        //    // ---- Existing checks ----
        //    byte[] first4 = new byte[4];
        //    using (FileStream fs = new FileStream(filePath, FileMode.Open, FileAccess.Read))
        //    {
        //        fs.Read(first4, 0, first4.Length);
        //    }

        //    string hex = BitConverter.ToString(first4).Replace("-", string.Empty);

        //    if ((hex == "47494638" || hex == "FFD8FFE0" || hex == "FFD8FFE1" ||  hex == "FFD8FFE8" || hex == "89504E47") &&
        //         (extension == "gif" || extension == "jpg" || extension == "jpeg" || extension == "png"))
        //    {
        //        return "Image File";
        //    }
        //    else if (hex == "D0CF11E0" && (extension == "doc" || extension == "xls"))
        //    {
        //        return "Microsoft Office document (DOC/XLS before-2007)";
        //    }
        //    else if (hex == "504B0304" && (extension == "docx" || extension == "xlsx"))
        //    {
        //        return "Microsoft Office document (DOC/XLS after-2007)";
        //    }
        //    else if (hex == "504B0304" && extension == "zip")
        //    {
        //        return "Zip File";
        //    }
        //    else if (hex == "424D" && extension == "bmp")
        //    {
        //        return "Bitmap image";
        //    }
        //    else if (hex == "4C000000" && extension == "vcf")
        //    {
        //        return "VCF (vCard)";
        //    }
        //    else
        //    {
        //        return "Invalid file";
        //    }
        //}

    }

}
