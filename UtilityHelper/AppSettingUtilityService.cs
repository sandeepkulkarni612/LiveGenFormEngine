using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Utilities;
using Newtonsoft.Json.Linq;
using Npgsql;
using System.Data;
using System.Text.Json;

namespace LiveGenFormEngineServer.UtilityHelper
{
    public class AppSettingUtilityService
    {
        private string _clientId;
        private string _clientCode;

        private string _fileUploadPath;
        private string _reportFilePath;
        private string _sharedFilePath;
        private string _cloudDrive;
        private string _clientIcons;
        private string _tempFilesPath;
        private string _employeedocuments;
        private LiveGenAISettings? _liveGenAISettings;

        private string _cloudDriveHost = string.Empty;
        private string _cloudDrivePort = string.Empty;
        private string _cloudDriveUserName = string.Empty;
        private string _cloudDrivePassword = string.Empty;
        private string _cloudDriveEncryptionKey = string.Empty;
        

        private string _imap;
        private string _bouncePort;
        private string _host;
        private string _port;
        private string _userName;
        private string _password;
        private string _enableSsl;

        private string _pdfClientId;
        private string _pdfClientSecret;
        private string _siteUploadFolderPath;

        //public string fileSecrateToken;
        //public string _globalfileUploadPath;

        private string _jwtSecretKey;
        private string _issuer;
        private string _audience;
        private string _subject;
        private int _sessionTimeInMinute;

        private string _connectionString;
        private readonly DataConversionHelper _dataConversionHelper;
        public List<Dictionary<string, object>> dataList;

        public AppSettingUtilityService(SqlConnectionService sqlConnectionService, DataConversionHelper dataConversionHelper)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _dataConversionHelper = dataConversionHelper;
            GetAppSettingValues("1001").GetAwaiter().GetResult();

        }

        public string GetFileUploadPath()
        {
            return _fileUploadPath;
        }

        public string GetReportFilePath()
        {
            return _reportFilePath;
        }

        public string GetSharedFilePath()
        {
            return _sharedFilePath;
        }

        public string GetClientIconsPath()
        {
            return _clientIcons;
        }

        public string GetCloudDrivePath()
        {
            return _cloudDrive;
        }

        public string GetTempFilesPath()
        {
            return _tempFilesPath;
        }

        public string GetEmployeeDocumentsPath()
        {
            return _employeedocuments;
        }

        public LiveGenAISettings? GetLiveGenAISettings()
        {
            return _liveGenAISettings;
        }

        public string GetCloudDriveHost()
        {
            return _cloudDriveHost;
        }

        public string GetCloudDrivePort()
        {
            return _cloudDrivePort;
        }

        public string GetCloudDriveUserName()
        {
            return _cloudDriveUserName;
        }

        public string GetCloudDrivePassword()
        {
            return _cloudDrivePassword;
        }

        public string GetCloudDriveEncryptionKey()
        {
            return _cloudDriveEncryptionKey;
        }

        //// Optional: Utility to combine path with file name
        //public string GetFullUploadFilePath(string fileName)
        //{
        //    return _fileUploadPath + "/" + fileName; // Path.Combine(_fileUploadPath, fileName);
        //}

        public string ConvertToFullFilePath(string fileName)
        {
            return string.Concat(_fileUploadPath, fileName); // Path.Combine(_fileUploadPath, fileName);
        }

        public string GetImapHostForIncoming()
        {
            return _imap;
        }
        public string GetBouncePort()
        {
            return _bouncePort;
        }
        public string GetEnableSsl()
        {
            return _enableSsl;
        }
        public string GetEmailSendingHost()
        {
            return _host;
        }
        public string GetEmailSendingPort()
        {
            return _port;
        }
        public string GetUserName()
        {
            return _userName;
        }
        public string GetPassword()
        {
            return _password;
        }

        public string GetClientIdOfAdobePDFReportConvert()
        {
            return _pdfClientId;
        }

        public string GetClientSecretOfAdobePDFReportConvert()
        {
            return _pdfClientSecret;
        }

        public string GetSiteUploadFolderPath()
        {
            return _siteUploadFolderPath;
        }

        public string GetJwtIssuer()
        {
            return _issuer;
        }
        public string GetJwtSecretKey()
        {
            //fileSecrateToken = _jwtSecretKey;
            return _jwtSecretKey;
        }
        public string GetJwtAudience()
        {
            return _audience;
        }
        public string GetJwtSubject()
        {
            return _subject;
        }

        public int GetSessionTimeInMinute()
        {
            return _sessionTimeInMinute;
        }

        public string GetClientId()
        {
            return _clientId;
        }

        public string GetClientCode()
        {
            return _clientCode;
        }

        //public async void GetAppSettingValues()
        //{
        //    // Declare it properly at the top
        //    //List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

        //    try
        //    {
        //        using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
        //        {
        //            await connection.OpenAsync();

        //            using (NpgsqlCommand command = new NpgsqlCommand("SP_GetAppSettingValues", connection))
        //            {
        //                command.CommandType = CommandType.StoredProcedure;
        //                command.Parameters.Add(new NpgsqlParameter("@ClientId", NpgsqlTypes.NpgsqlDbType.Varchar, 50) { Value = "1001" });

        //                using (NpgsqlDataAdapter da = new NpgsqlDataAdapter(command))
        //                {
        //                    DataSet ds = new DataSet();
        //                    da.Fill(ds);

        //                    if (ds.Tables.Count > 0)
        //                    {
        //                        dataList = DataConversionHelper.ConvertDataTableToList(ds.Tables[0]);
        //                        InitializeSettings(dataList);
        //                    }
        //                }
        //            }
        //        }

        //    }
        //    catch (Exception ex)
        //    {
        //        Console.WriteLine(ex.ToString());

        //        // Return error in the expected format instead of null
        //        dataList = new List<Dictionary<string, object>>
        //        {
        //            new Dictionary<string, object>
        //            {
        //                { "Error", "Internal server error: " + ex.Message }
        //            }
        //        };
        //    }

        //    // return dataList;
        //}

        public async Task GetAppSettingValues(string clientId)
        {
            List<Dictionary<string, object>> dataList;

            using (var connection = new NpgsqlConnection(_connectionString))
            {
                await connection.OpenAsync();

                string sql = @" SELECT * FROM livegen.client  WHERE client_id = @ClientId";

                using (var command = new NpgsqlCommand(sql, connection))
                {
                    command.Parameters.AddWithValue("@ClientId", Int32.Parse(clientId));

                    using (var reader = await command.ExecuteReaderAsync())
                    {
                        dataList = await _dataConversionHelper.ConvertReaderToListAsync(reader);
                    }
                }
            }

            InitializeSettings(dataList);
        }


        public void InitializeSettings(List<Dictionary<string, object>> dataList)
        {
            if (dataList != null && dataList.Count > 0)
            {
                var settingsDict = dataList[0];

                var liveGenAIJson = GetJsonStringValue(settingsDict, "LiveGenAISettings");
                if (!string.IsNullOrWhiteSpace(liveGenAIJson))
                {
                    var liveGenAISettings = JObject.Parse(liveGenAIJson);
                    var baseUrl = liveGenAISettings["BaseUrl"]?.Value<string>()?.Trim();
                    var model = liveGenAISettings["Model"]?.Value<string>()?.Trim();
                    var temperatureToken = liveGenAISettings["Temperature"];
                    var maxTokensToken = liveGenAISettings["MaxTokens"];

                    if (string.IsNullOrWhiteSpace(baseUrl) ||
                        string.IsNullOrWhiteSpace(model) ||
                        temperatureToken?.Type is not (JTokenType.Float or JTokenType.Integer) ||
                        maxTokensToken?.Type != JTokenType.Integer)
                    {
                        throw new InvalidOperationException(
                            "The livegen.client LiveGenAISettings value must contain BaseUrl, Model, numeric Temperature, and integer MaxTokens.");
                    }

                    var temperature = temperatureToken.Value<double>();
                    var maxTokens = maxTokensToken.Value<int>();
                    if (!double.IsFinite(temperature) || temperature < 0 || maxTokens <= 0)
                    {
                        throw new InvalidOperationException(
                            "LiveGenAISettings Temperature must be finite and non-negative, and MaxTokens must be positive.");
                    }

                    _liveGenAISettings = new LiveGenAISettings(
                        baseUrl,
                        model,
                        liveGenAISettings["ApiKey"]?.Value<string>(),
                        temperature,
                        maxTokens);
                }

                // File Upload Settings 

                if (dataList[0].ContainsKey("FileUploadSettings") && dataList[0]["FileUploadSettings"] is string fileUploadJson)
                {
                    JObject fileUploadSettings = JObject.Parse(fileUploadJson);

                    var siteUploadRootRaw = fileUploadSettings["SiteUploadFolderPath"]?.ToString() ?? string.Empty;
                    _siteUploadFolderPath = EnsureTrailingSeparator(siteUploadRootRaw);

                    var fileUploadRaw = fileUploadSettings["FileUploadPath"]?.ToString() ?? string.Empty;
                    _fileUploadPath = NormalizeStoragePath(fileUploadRaw, _siteUploadFolderPath, "UploadedFiles");

                    var reportRaw = fileUploadSettings["ReportFilePath"]?.ToString() ?? string.Empty;
                    _reportFilePath = NormalizeStoragePath(reportRaw, _siteUploadFolderPath, "ReportFiles");

                    var sharedRaw = fileUploadSettings["SharedFilePath"]?.ToString() ?? string.Empty;
                    _sharedFilePath = NormalizeStoragePath(sharedRaw, _siteUploadFolderPath, "SharedFiles");

                    var clientIconsRaw = fileUploadSettings["ClientIcons"]?.ToString() ?? string.Empty;
                    _clientIcons = NormalizeStoragePath(clientIconsRaw, _siteUploadFolderPath, "client_icons");

                    var cloudDriveRaw = fileUploadSettings["CloudFileServer"]?.ToString() ?? string.Empty;
                    _cloudDrive = NormalizeStoragePath(cloudDriveRaw, _siteUploadFolderPath, "cloud_file_server");

                    var tempFilesRaw = fileUploadSettings["TempFiles"]?.ToString() ?? string.Empty;
                    _tempFilesPath = NormalizeStoragePath(tempFilesRaw, _siteUploadFolderPath, "temp_files");

                    var employeedocumentsFilesRaw = fileUploadSettings["EmployeeDocuments"]?.ToString() ?? string.Empty;
                    _employeedocuments = NormalizeStoragePath(
                        employeedocumentsFilesRaw,
                        _siteUploadFolderPath,
                        "employee_documents");

                }

                // Cloud Drive Settings (DB column: cloud_drive)
                var cloudDriveJson = GetJsonStringValue(settingsDict, "CloudDrive");
                if (!string.IsNullOrWhiteSpace(cloudDriveJson))
                {
                    JObject cloudDriveSettings = JObject.Parse(cloudDriveJson);

                    _cloudDriveHost = cloudDriveSettings["Host"]?.ToString() ?? string.Empty;
                    _cloudDrivePort = cloudDriveSettings["Port"]?.ToString() ?? string.Empty;
                    _cloudDriveUserName = cloudDriveSettings["Username"]?.ToString()
                                          ?? cloudDriveSettings["UserName"]?.ToString()
                                          ?? string.Empty;
                    _cloudDrivePassword = cloudDriveSettings["Password"]?.ToString() ?? string.Empty;
                    _cloudDriveEncryptionKey = cloudDriveSettings["EncryptionKey"]?.ToString() ?? string.Empty;
                }


                // SMTP / Email Settings

                if (dataList[0].ContainsKey("SmtpSettings") && dataList[0]["SmtpSettings"] is string smtpJson)
                {
                    JObject smtpSettings = JObject.Parse(smtpJson);

                    _imap = smtpSettings["Imap"]?.ToString() ?? string.Empty;
                    if (string.IsNullOrWhiteSpace(_imap))
                    {
                        Console.WriteLine("Warning: IMAP setting is missing in SmtpSettings JSON.");
                        throw new Exception("IMAP settings are missing in AppSettingUtilityService. Please check your database SmtpSettings JSON.");
                    }

                    _bouncePort = smtpSettings["BouncePort"]?.ToString() ?? string.Empty;
                    _host = smtpSettings["Host"]?.ToString() ?? string.Empty;
                    _port = smtpSettings["Port"]?.ToString() ?? string.Empty;
                    _userName = smtpSettings["UserName"]?.ToString() ?? string.Empty;
                    _password = smtpSettings["Password"]?.ToString() ?? string.Empty;
                    _enableSsl = smtpSettings["EnableSsl"]?.ToString() ?? string.Empty;
                }

                // Adobe PDF Report Convert Settings

                if (dataList[0].ContainsKey("AdobePdfReportConvertSetting") && dataList[0]["AdobePdfReportConvertSetting"] is string adobeJson)
                {
                    JObject AdobePDFReportConvertSetting = JObject.Parse(adobeJson);

                    _pdfClientId = AdobePDFReportConvertSetting["client_id"]?.ToString() ?? string.Empty;  //"ebbfccf6b2624274958404b660505edd" ?? string.Empty;

                    _pdfClientSecret = AdobePDFReportConvertSetting["client_secret"]?.ToString() ?? string.Empty; // "p8e-R4HGpjG4Nv8HgxamHHFNsrhU5O0PtBlk" ?? string.Empty;
                }

                // JWT Token Settings

                if (dataList[0].ContainsKey("JwtTokenSetting") && dataList[0]["JwtTokenSetting"] is string jwtJson)
                {
                    JObject JwtSetting = JObject.Parse(jwtJson);

                    _jwtSecretKey = JwtSetting["JwtSecretKey"]?.ToString() ?? string.Empty;

                    _issuer = JwtSetting["Issuer"]?.ToString() ?? string.Empty;

                    _audience = JwtSetting["Audience"]?.ToString() ?? string.Empty;

                    _subject = JwtSetting["Subject"]?.ToString() ?? string.Empty;
                }

                // User Session Time In Minute

                if (dataList[0].ContainsKey("SessionTimeInMinute"))
                {
                    _sessionTimeInMinute = Int32.Parse(dataList[0]["SessionTimeInMinute"]?.ToString() ?? "30") ;
                }

                // Client Id

                if (dataList[0].ContainsKey("ClientId"))
                {
                    _clientId = dataList[0]["ClientId"]?.ToString() ?? string.Empty;
                }

                // User Session Time In Minute

                if (dataList[0].ContainsKey("ClientCode"))
                {
                    _clientCode = dataList[0]["ClientCode"]?.ToString() ?? string.Empty;
                }

            }
        }

        private static string NormalizeStoragePath(string configuredPath, string siteUploadRoot, string linuxFolderName)
        {
            if (string.IsNullOrWhiteSpace(configuredPath))
            {
                if (OperatingSystem.IsWindows() || string.IsNullOrWhiteSpace(siteUploadRoot))
                {
                    return string.Empty;
                }

                return EnsureTrailingSeparator(Path.Combine(siteUploadRoot, linuxFolderName));
            }

            var cleaned = configuredPath.Trim();

            if (!OperatingSystem.IsWindows() && TryMapUncPathForLinux(cleaned, out var linuxMappedPath))
            {
                return EnsureTrailingSeparator(linuxMappedPath);
            }

            if (!OperatingSystem.IsWindows() && IsWindowsStylePath(cleaned) && !string.IsNullOrWhiteSpace(siteUploadRoot))
            {
                return EnsureTrailingSeparator(Path.Combine(siteUploadRoot, linuxFolderName));
            }

            return EnsureTrailingSeparator(cleaned);
        }

        private static bool IsWindowsStylePath(string path)
        {
            if (string.IsNullOrWhiteSpace(path))
            {
                return false;
            }

            if (path.StartsWith("\\\\"))
            {
                return true;
            }

            return path.Length > 1 && path[1] == ':';
        }

        private static bool TryMapUncPathForLinux(string path, out string mappedPath)
        {
            mappedPath = string.Empty;
            if (string.IsNullOrWhiteSpace(path))
            {
                return false;
            }

            var normalized = path.Replace('\\', '/');
            if (!normalized.StartsWith("//"))
            {
                return false;
            }

            var segments = normalized.Trim('/').Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (segments.Length < 2)
            {
                return false;
            }

            var mountRoot = Environment.GetEnvironmentVariable("LIVEGEN_UNC_MOUNT_ROOT");
            if (string.IsNullOrWhiteSpace(mountRoot))
            {
                mountRoot = "/mnt";
            }

            mappedPath = Path.Combine(mountRoot, Path.Combine(segments));
            return true;
        }

        private static string EnsureTrailingSeparator(string path)
        {
            if (string.IsNullOrWhiteSpace(path))
            {
                return string.Empty;
            }

            var trimmed = path.Trim().TrimEnd('/', '\\');
            return trimmed + Path.DirectorySeparatorChar;
        }

        private static string GetJsonStringValue(Dictionary<string, object> settingsDict, string keyName)
        {
            if (settingsDict.TryGetValue(keyName, out var directValue))
            {
                return ConvertJsonValue(directValue);
            }

            foreach (var kvp in settingsDict)
            {
                if (string.Equals(kvp.Key, keyName, StringComparison.OrdinalIgnoreCase))
                {
                    return ConvertJsonValue(kvp.Value);
                }
            }

            return string.Empty;
        }

        private static string ConvertJsonValue(object? value)
        {
            return value switch
            {
                string json => json,
                JsonDocument document => document.RootElement.GetRawText(),
                JsonElement element => element.GetRawText(),
                JToken token => token.ToString(Newtonsoft.Json.Formatting.None),
                _ => string.Empty
            };
        }
    }
}



//SmtpSettings JwtTokenSetting	AdobePDFReportConvertSetting	FileUploadSettings
//{      "Imap": "imap.gmail.com",      "BouncePort": 993,      "Host": "smtp.gmail.com",      "Port": 587,      "UserName": "livegenformengine@gmail.com",      "Password": "yqeo gazs bsuh jxuy",      "EnableSsl": true    }	
//{ "JwtSecretKey": "shri-mahalaxmi-mata-prasnna-kolhapur",      "Issuer": "JwtIssuer",      "Audience": "JwtAudience",      "Subject": "JwtSubject"    }
//{ "client_id": "ebbfccf6b2624274958404b660505edd",      "client_secret": "p8e-R4HGpjG4Nv8HgxamHHFNsrhU5O0PtBlk"    }
//{ "SiteUploadFolderPath": "/var/www/clouduploads",      "FileUploadPath": "E:/CloudFileUploadStorage/UploadedFiles",      "ReportFilePath": "//192.168.0.64/LiveGenStorage/DB_Files/report_files",      "SharedFilePath": "E:/CloudFileUploadStorage/SharedFiles"    }

