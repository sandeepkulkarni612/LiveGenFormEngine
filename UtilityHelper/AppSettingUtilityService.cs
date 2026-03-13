using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Utilities;
using Newtonsoft.Json.Linq;
using Npgsql;
using System.Data;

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
            GetAppSettingValues("1001");
            _dataConversionHelper = dataConversionHelper;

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

        public async void GetAppSettingValues(string clientId)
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
            //return dataList;
        }


        public void InitializeSettings(List<Dictionary<string, object>> dataList)
        {
            if (dataList != null && dataList.Count > 0)
            {
                var settingsDict = dataList[0];
                // File Upload Settings 

                if (dataList[0].ContainsKey("FileUploadSettings") && dataList[0]["FileUploadSettings"] is string fileUploadJson)
                {
                    JObject fileUploadSettings = JObject.Parse(fileUploadJson);

                    _fileUploadPath = fileUploadSettings["FileUploadPath"]?.ToString() + "/" ?? string.Empty;

                    _reportFilePath = fileUploadSettings["ReportFilePath"]?.ToString() + "/" ?? string.Empty;

                    _sharedFilePath = fileUploadSettings["SharedFilePath"]?.ToString() + "/" ?? string.Empty;

                    _siteUploadFolderPath = fileUploadSettings["SiteUploadFolderPath"]?.ToString() + "/" ?? string.Empty;

                    _clientIcons = fileUploadSettings["ClientIcons"]?.ToString() + "/" ?? string.Empty;

                    _cloudDrive = fileUploadSettings["CloudDrive"]?.ToString() + "/" ?? string.Empty;

                }


                // SMTP / Email Settings

                if (dataList[0].ContainsKey("SmtpSettings") && dataList[0]["SmtpSettings"] is string smtpJson)
                {
                    JObject smtpSettings = JObject.Parse(smtpJson);

                    _imap = smtpSettings["Imap"]?.ToString() ?? string.Empty;

                    _bouncePort = smtpSettings["BouncePort"]?.ToString() ?? string.Empty;  //fileUploadConfiguration["SmtpSettings:"] ?? string.Empty;

                    _host = smtpSettings["Host"]?.ToString() ?? string.Empty;  //fileUploadConfiguration["SmtpSettings:"] ?? string.Empty;

                    _port = smtpSettings["Port"]?.ToString() ?? string.Empty;  //fileUploadConfiguration["SmtpSettings:"] ?? string.Empty;

                    _userName = smtpSettings["UserName"]?.ToString() ?? string.Empty; // fileUploadConfiguration["SmtpSettings:"] ?? string.Empty;

                    _password = smtpSettings["Password"]?.ToString() ?? string.Empty;  //fileUploadConfiguration["SmtpSettings:"] ?? string.Empty;

                    _enableSsl = smtpSettings["EnableSsl"]?.ToString() ?? string.Empty; //fileUploadConfiguration["SmtpSettings:"] ?? string.Empty;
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
    }
}



//SmtpSettings JwtTokenSetting	AdobePDFReportConvertSetting	FileUploadSettings
//{      "Imap": "imap.gmail.com",      "BouncePort": 993,      "Host": "smtp.gmail.com",      "Port": 587,      "UserName": "livegenformengine@gmail.com",      "Password": "yqeo gazs bsuh jxuy",      "EnableSsl": true    }	
//{ "JwtSecretKey": "shri-mahalaxmi-mata-prasnna-kolhapur",      "Issuer": "JwtIssuer",      "Audience": "JwtAudience",      "Subject": "JwtSubject"    }
//{ "client_id": "ebbfccf6b2624274958404b660505edd",      "client_secret": "p8e-R4HGpjG4Nv8HgxamHHFNsrhU5O0PtBlk"    }
//{ "SiteUploadFolderPath": "/var/www/clouduploads",      "FileUploadPath": "E:/CloudFileUploadStorage/UploadedFiles",      "ReportFilePath": "E:/CloudFileUploadStorage/ReportFiles",      "SharedFilePath": "E:/CloudFileUploadStorage/SharedFiles"    }

