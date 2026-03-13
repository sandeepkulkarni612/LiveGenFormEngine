using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Utilities;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json;
using Npgsql;
using System.Data;


namespace LiveGenFormEngineServer.Services
{
    public class FileConvertToBase64Service
    {
        private string _connectionString;
        private readonly DataConversionHelper _dataConversionHelper;

        public FileConvertToBase64Service(string connectionString)
        {
            _connectionString = connectionString;
        }
        public FileConvertToBase64Service(SqlConnectionService configuration, DataConversionHelper dataConversionHelper)
        {
            _connectionString = configuration.GetConnectionString();
            _dataConversionHelper = dataConversionHelper;
        }

        public async Task<FileConversionResult> UploadFileForBase64Conversion(IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                return new FileConversionResult
                {
                    Success = false,
                    ErrorMessage = "No file uploaded."
                };
            }

            try
            {
                using var memoryStream = new MemoryStream();
                await file.CopyToAsync(memoryStream);

                byte[] fileBytes = memoryStream.ToArray();
                string base64String = Convert.ToBase64String(fileBytes);

                return new FileConversionResult
                {
                    Success = true,
                    FileName = file.FileName,
                    ContentType = file.ContentType,
                    FileSize = file.Length,
                    Extension = Path.GetExtension(file.FileName),
                    Base64 = base64String,
                    Base64WithPrefix = $"data:{file.ContentType};base64,{base64String}"
                };
            }
            catch (Exception ex)
            {
                return new FileConversionResult
                {
                    Success = false,
                    ErrorMessage = $"Internal server error: {ex.Message}"
                };
            }
        }

        public FileConversionResult DownloadFileUsingBase64([FromBody] Base64FileRequest request)
        {
            if (string.IsNullOrEmpty(request.Base64Data))
            {
                return new FileConversionResult
                {
                    Success = false,
                    ErrorMessage = "Base64 data is required."
                };
            }

            try
            {
                string base64 = request.Base64Data;
                if (base64.Contains(","))
                {
                    base64 = base64.Substring(base64.IndexOf(",") + 1);
                }

                byte[] fileBytes = Convert.FromBase64String(base64);

                return new FileConversionResult
                {
                    Success = true,
                    FileBytes = fileBytes,
                    ContentType = request.ContentType,
                    FileName = request.FileName
                };
            }
            catch (Exception ex)
            {
                return new FileConversionResult
                {
                    Success = false,
                    ErrorMessage = $"Conversion failed: {ex.Message}"
                };
            }
        }

        public async Task<List<Dictionary<string, object>>> GetAllListOfFilesWhichNotConvertedBase64(string action)
        {
            List<Dictionary<string, object>> getAllFiles = new List<Dictionary<string, object>>();

            try
            {

                using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
                {
                    await connection.OpenAsync();
                    using (NpgsqlCommand command = new NpgsqlCommand("SP_FormDocumentDetails", connection))
                    {
                        command.CommandType = CommandType.StoredProcedure;

                        command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = action });

                        using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                        {
                            DataSet ds = new DataSet();
                            da.Fill(ds);
                            getAllFiles = _dataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
                        }

                        await connection.CloseAsync();

                    }

                }
            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }

            return getAllFiles;

        }

        public async Task<List<Dictionary<string, object>>> ConvertAndUpdateAllFilesToBase64()
        {
            var convertedStatusList = new List<Dictionary<string, object>>();
            var getAllFiles = await GetAllListOfFilesWhichNotConvertedBase64("GetAllFilesWhichNotConvertToBase64");

            if (getAllFiles.Count > 0)
            {

                foreach (var fileRecord in getAllFiles)
                {
                    try
                    {
                        string folderPath = fileRecord["FolderPath"]?.ToString();
                        string fileName = fileRecord["AzureFileName"]?.ToString();
                        string filePath = folderPath + fileName;
                        string recordGuid = fileRecord["RecordGuid"]?.ToString();

                        var fileConvertedToBase64 = await ConvertFilePathToBase64(filePath);
                        string fileData = JsonConvert.SerializeObject(fileConvertedToBase64);

                        using (var connection = new NpgsqlConnection(_connectionString))
                        {
                            await connection.OpenAsync();
                            using (var command = new NpgsqlCommand("SP_FormDocumentDetails", connection))
                            {
                                command.CommandType = CommandType.StoredProcedure;
                                command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "UpdateBase64FileData" });
                                command.Parameters.Add(new NpgsqlParameter("@RecordGuid", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = recordGuid });
                                command.Parameters.Add(new NpgsqlParameter("@Base64FileData", NpgsqlTypes.NpgsqlDbType.Text) { Value = fileData });

                                using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                                {
                                    DataSet ds = new DataSet();
                                    da.Fill(ds);

                                    if (ds.Tables[0].Rows.Count > 0 && System.IO.File.Exists(filePath))
                                    {
                                        convertedStatusList.Add(new Dictionary<string, object>
                                    {
                                        { "RecordGuid", recordGuid },
                                        { "Status", "Success" }
                                    });

                                    }
                                    else
                                    {
                                        convertedStatusList.Add(new Dictionary<string, object>
                                    {
                                        { "RecordGuid", recordGuid },
                                        { "Status", "Error" },
                                        { "Error", fileData }
                                    });
                                    }

                                }
                            }
                        }
                    }
                    catch (Exception e)
                    {
                        convertedStatusList.Add(new Dictionary<string, object>
                        {
                            { "RecordGuid", fileRecord["RecordGuid"]?.ToString() },
                            { "Status", "Exception" },
                            { "Error", e.Message }
                        });
                    }
                }
            }
            // Return the list after processing all files
            return convertedStatusList;
        }

        public async Task<List<Dictionary<string, object>>> VeryfyAllFilesBase64IsUpToDate()
        {
            var convertedStatusList = new List<Dictionary<string, object>>();
            var getAllFiles = await GetAllListOfFilesWhichNotConvertedBase64("VeryfyAllFilesBase64IsUpToDate");

            if (getAllFiles.Count > 0)
            {

                foreach (var fileRecord in getAllFiles)
                {
                    try
                    {
                        string folderPath = fileRecord["FolderPath"]?.ToString();
                        string fileName = fileRecord["AzureFileName"]?.ToString();
                        string filePath = folderPath + fileName;
                        string recordGuid = fileRecord["RecordGuid"]?.ToString();

                        var fileConvertedToBase64 = await ConvertFilePathToBase64(filePath);

                        string fileData = JsonConvert.SerializeObject(fileConvertedToBase64);

                        string storedBase64 = fileRecord["Base64FileData"]?.ToString();

                        if (fileData != storedBase64)
                        {

                            using (var connection = new NpgsqlConnection(_connectionString))
                            {
                                await connection.OpenAsync();
                                using (var command = new NpgsqlCommand("SP_FormDocumentDetails", connection))
                                {
                                    command.CommandType = CommandType.StoredProcedure;
                                    command.Parameters.Add(new NpgsqlParameter("@Method", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = "UpdateBase64FileData" });
                                    command.Parameters.Add(new NpgsqlParameter("@RecordGuid", NpgsqlTypes.NpgsqlDbType.Varchar) { Value = recordGuid });
                                    command.Parameters.Add(new NpgsqlParameter("@Base64FileData", NpgsqlTypes.NpgsqlDbType.Text) { Value = fileData });

                                    using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
                                    {
                                        DataSet ds = new DataSet();
                                        da.Fill(ds);

                                        if (ds.Tables[0].Rows.Count > 0 && System.IO.File.Exists(filePath))
                                        {
                                            convertedStatusList.Add(new Dictionary<string, object>
                                            {
                                                { "RecordGuid", recordGuid },
                                                { "Status", "Success" }
                                            });
                                        }
                                        else
                                        {
                                            convertedStatusList.Add(new Dictionary<string, object>
                                            {
                                                { "RecordGuid", recordGuid },
                                                { "Status", "Error" },
                                                { "Error", fileData }
                                            });
                                        }

                                    }
                                }
                            }
                        }
                    }
                    catch (Exception e)
                    {
                        convertedStatusList.Add(new Dictionary<string, object>
                        {
                            { "RecordGuid", fileRecord["RecordGuid"]?.ToString() },
                            { "Status", "Exception" },
                            { "Error", e.Message }
                        });
                    }
                }
            }
            // Return the list after processing all files
            return convertedStatusList;
        }







        public async Task<List<Dictionary<string, object>>> RestoreAllFilesUsingBase64()
        {
            var convertedStatusList = new List<Dictionary<string, object>>();

            var getAllFiles = await GetAllListOfFilesWhichNotConvertedBase64("RestoreAllFilesUsingBase64FileData");

            if (getAllFiles.Count > 0)
            {
                foreach (var fileRecord in getAllFiles)
                {
                    try
                    {
                        string folderPath = fileRecord["FolderPath"]?.ToString();

                        if (!Directory.Exists(folderPath))
                        {
                            Directory.CreateDirectory(folderPath);
                        }

                        string fileName = fileRecord["AzureFileName"]?.ToString();

                        string filePath = folderPath + fileName;

                        string base64FileData = fileRecord["Base64FileData"]?.ToString();

                        var fileData = JsonConvert.DeserializeObject<Dictionary<string, object>>(base64FileData);

                        if (fileData.ContainsKey("Success") && fileData["Success"] is bool && (bool)fileData["Success"])
                        {

                            byte[] fileBytes = Convert.FromBase64String(fileData["Base64"].ToString());

                            if (fileBytes != null)
                            {
                                File.WriteAllBytes(filePath, fileBytes);

                                convertedStatusList.Add(new Dictionary<string, object>
                                {
                                    { "RecordGuid", fileRecord["RecordGuid"]?.ToString() },
                                    { "Status", "Restored" }
                                });
                            }
                        }
                        else
                        {
                            convertedStatusList.Add(new Dictionary<string, object>
                            {
                                { "RecordGuid", fileRecord["RecordGuid"]?.ToString() },
                                { "Status", "Error" },
                                { "Error", fileData }
                            });
                        }
                    }
                    catch (Exception e)
                    {
                        convertedStatusList.Add(new Dictionary<string, object>
                        {
                            { "RecordGuid", fileRecord["RecordGuid"]?.ToString() },
                            { "Status", "Exception" },
                            { "Error", e.Message }
                        });
                    }
                }
            }
            // Return the list after processing all files
            return convertedStatusList;
        }




        public async Task<object> ConvertFilePathToBase64(string filePath)
        {
            if (string.IsNullOrEmpty(filePath) || !System.IO.File.Exists(filePath))
            {
                return new Dictionary<string, object>
                {
                    { "Success" , false },
                    { "FileName" , System.IO.Path.GetFileName(filePath).Replace(" ", "") },
                    { "ErrorMessage" , "File not found or invalid path." }
                };
            }

            try
            {
                var fileInfo = new FileInfo(filePath);

                byte[] fileBytes = await System.IO.File.ReadAllBytesAsync(filePath);
                string base64String = Convert.ToBase64String(fileBytes);

                return new Dictionary<string, object>
                {
                    { "Success", true },
                    { "FileName", fileInfo.Name },
                    { "ContentType", GetMimeType(fileInfo.Extension) },
                    { "FileSize", fileInfo.Length },
                    { "Extension", fileInfo.Extension },
                    { "Base64", base64String }
                    // { "Base64WithPrefix", $"data:{GetMimeType(fileInfo.Extension)};base64,{base64String}" }
                };

            }
            catch (Exception ex)
            {
                return new Dictionary<string, object>
                {
                    { "Success" , false },
                    { "FileName" , System.IO.Path.GetFileNameWithoutExtension(filePath).Replace(" ", "")},
                    { "ErrorMessage" , $"Internal server error: {ex.Message}" }
                };
            }
        }

        private string GetMimeType(string extension)
        {
            return extension.ToLower() switch
            {
                ".jpg" or ".jpeg" => "image/jpeg",
                ".png" => "image/png",
                ".pdf" => "application/pdf",
                ".txt" => "text/plain",
                ".doc" => "application/msword",
                ".docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                ".xls" => "application/vnd.ms-excel",
                ".xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                _ => "application/octet-stream"
            };
        }


        public class Base64FileRequest
        {
            public string FileName { get; set; } = "download.bin"; // default name
            public string ContentType { get; set; } = "application/octet-stream";
            public string Base64Data { get; set; }
        }

        public class FileConversionResult
        {
            public bool Success { get; set; }
            public byte[] FileBytes { get; set; }
            public string FileName { get; set; }
            public string ContentType { get; set; }
            public string ErrorMessage { get; set; }
            public long FileSize { get; set; }
            public string Extension { get; set; }
            public string Base64 { get; set; }
            public string Base64WithPrefix { get; set; }
        }


    }
}
