//using DocumentFormat.OpenXml.Office2019.Drawing.Animation;
//using LiveGenFormEngineServer.Connections;
//using LiveGenFormEngineServer.Models;
//using LiveGenFormEngineServer.Services;
//using LiveGenFormEngineServer.UtilityHelper;
//using MimeKit;
//using System;
//using System.Collections.Concurrent;
//using System.Data.Common;
//using System.Diagnostics.Metrics;
//using System.Net;
//using System.Net.Mail;
//using System.Security.Cryptography;

//namespace LiveGenFormEngineServer.Background_Workers
//{

//    public class BackgroundData1
//    {
//        public ConcurrentBag<string> Data { get; set; } = new();

//    }

//    public class BackgroundProcessor1 : IHostedService, IDisposable
//    {
//        private Timer? _emailTimer;
//        private Timer? _docTimer;
//        private Timer? _bounceTimer;
//        private Timer? _base64Timer;
//        private Timer? _deleteTempFolderData;
//        private readonly BackgroundData1 _data;
//        private int _counter = 0; // thread-safe increment via Interlocked
//        private readonly string _connectionString;
//        private DocumentExpirtionCheckService _documentExpirtionCheckService;
//        private FileConvertToBase64Service _fileConvertToBase64Service;
//        private SqlConnectionService sqlConnectionService;
//        private readonly TimeSpan _interval = TimeSpan.FromSeconds(10);
//        private bool _disposed;

//        public BackgroundProcessor1(BackgroundData1 data, SqlConnectionService configuration, DocumentExpirtionCheckService documentExpirtionCheckService, AppSettingUtilityService appSettingUtilityService)
//        {
//            _data = data;
//            _connectionString = configuration.GetConnectionString();
//            //_documentExpirtionCheckService = documentExpirtionCheckService;
//            //_fileConvertToBase64Service = fileConvertToBase64Service;
//        }

//        public Task StartAsync(CancellationToken cancellationToken)
//        {
//            // Create separate timers so they don't overwrite each other.
//            //  _emailTimer = new Timer(EmailSendMethod, null, TimeSpan.Zero, TimeSpan.FromMinutes(15));
//            // _docTimer = new Timer(DocumentExpirationCheck, null, TimeSpan.Zero, TimeSpan.FromMinutes(1));
//            // _bounceTimer = new Timer(BounceEmailNotification, null, TimeSpan.Zero, TimeSpan.FromMinutes(15));
//            // _deleteTempFolderData = new Timer(DeleteTempFolderData, null, TimeSpan.Zero, TimeSpan.FromMinutes(1));

//            // FIX: Do not assign Timer to _fileConvertToBase64Service (which is a service, not a Timer)
//            // _base64Timer = new Timer(UploadedFilesSaveToBase64Format, null, TimeSpan.Zero, TimeSpan.FromMinutes(2));
//            return Task.CompletedTask;
//        }

//        private int NextCount() => Interlocked.Increment(ref _counter);

//        private void SafeExecute(Action action, string operationName)
//        {
//            try
//            {
//                action();
//            }
//            catch (Exception ex)
//            {
//                Console.WriteLine($"[BackgroundProcessor1][ERROR] {operationName}: {ex.Message}\n{ex}");
//            }
//        }

//        private void EmailSendMethod(object? state) => SafeExecute(() =>
//        {
//            var count = NextCount();
//            Console.WriteLine("--------------------------- Background Email Sending Process ------------------------------");
//            Console.WriteLine($"Background Process No.: {count} | Process Time: {DateTime.Now:O} | Process Name: Mail Sending");
//            // Consider DI for SendEmailService instead of 'new'
//            var sendEmailService = new SendEmailService();
//            _data.Data.Add($"{sendEmailService.SendEmailAsync(count, _connectionString)}");
//        }, "EmailSendMethod");

//        private void DocumentExpirationCheck(object? state) => SafeExecute(() =>
//        {
//            var count = NextCount();
//            Console.WriteLine("--------------------------- Background Check Document Expiration Notification ------------------------------");
//            Console.WriteLine($"Background Process No.: {count} | Process Time: {DateTime.Now:O} | Process Name: Document Expiration Check");
//            _data.Data.Add($"{_documentExpirtionCheckService.DocumentExpirtionChecking(_connectionString)}");
//        }, "DocumentExpirationCheck");

//        private void BounceEmailNotification(object? state) => SafeExecute(() =>
//        {
//            var count = NextCount();
//            Console.WriteLine("--------------------------- Background Email Bounced Notification ------------------------------");
//            Console.WriteLine($"Background Process No.: {count} | Process Time: {DateTime.Now:O} | Process Name: Bounce Email Notification");
//            _data.Data.Add($"{_documentExpirtionCheckService.BounceEmailNotification(_connectionString)}");
//        }, "BounceEmailNotification");

//        private void UploadedFilesSaveToBase64Format(object? state) => SafeExecute(() =>
//        {
//            var count = NextCount();
//            Console.WriteLine("--------------------------- Background Uploaded Files Save To Base64 Format ------------------------------");
//            Console.WriteLine($"Background Process No.: {count} | Process Time: {DateTime.Now:O} | Process Name: Uploaded Files Save To Base64 Format");
//            var _fileConvertToBase64Service = new FileConvertToBase64Service(_connectionString);
//            _data.Data.Add($"{_fileConvertToBase64Service.VeryfyAllFilesBase64IsUpToDate()}");
//        }, "UploadedFilesSaveToBase64Format");

//        private void DeleteTempFolderData(object? state) => SafeExecute(() =>
//        {
//            var count = NextCount();
//            Console.WriteLine("--------------------------- Delete Temp Folder data ------------------------------");
//            Console.WriteLine($"Background Process No.: {count} | Process Time: {DateTime.Now:O} | Process Name: Delete TempFiles Folder Data");

//            // Get current directory
//            string currentDir = Directory.GetCurrentDirectory();

//            // TempFiles folder inside the current directory
//            string tempFolder = Path.Combine(currentDir, "TempFiles");

//            if (Directory.Exists(tempFolder))
//            {
//                try
//                {
//                    // Delete all files
//                    foreach (var file in Directory.GetFiles(tempFolder))
//                    {
//                        File.Delete(file);
//                    }

//                    // Delete all subfolders (if needed)
//                    foreach (var dir in Directory.GetDirectories(tempFolder))
//                    {
//                        Directory.Delete(dir, true);  // recursive = true
//                    }

//                    Console.WriteLine("TempFiles folder cleaned successfully.");
//                }
//                catch (Exception ex)
//                {
//                    Console.WriteLine("Error deleting TempFiles content: " + ex.Message);
//                }
//            }
//            else
//            {
//                Console.WriteLine("TempFiles folder not found: " + tempFolder);
//            }

//        }, "DeleteTempFolderData");


//        public Task StopAsync(CancellationToken cancellationToken)
//        {
//            _emailTimer?.Change(Timeout.Infinite, 0);
//            _docTimer?.Change(Timeout.Infinite, 0);
//            _bounceTimer?.Change(Timeout.Infinite, 0);
//            _base64Timer?.Change(Timeout.Infinite, 0);
//            _deleteTempFolderData?.Change(Timeout.Infinite, 0);
//            // _fileConvertToBase64Service?.Change(Timeout.Infinite, 0);
//            return Task.CompletedTask;
//        }

//        public void Dispose()
//        {
//            if (_disposed) return;
//            _disposed = true;
//            _emailTimer?.Dispose();
//            _docTimer?.Dispose();
//            _bounceTimer?.Dispose();
//            _base64Timer?.Dispose();
//            _deleteTempFolderData?.Dispose();
//            //_fileConvertToBase64Service?.Dispose();
//        }
//    }
//}



