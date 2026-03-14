//using System;
//using System.Collections.ObjectModel;
//using System.Linq;
//using System.Management.Automation;
//using System.Threading;
//using System.Threading.Tasks;
//using Microsoft.Extensions.Hosting;


//namespace LiveGenFormEngineServer.Background_Workers
//{
//    public class PowerShellBackupService : BackgroundService
//    {
//        private readonly TimeSpan _scheduledTime = new TimeSpan(20, 57, 0); // 5:00 AM daily
//        private readonly string _databaseBackupScriptPath = @"E:\ServerBackupSchduler\FullDatabaseBackupScript.ps1";
//        private readonly string _UploadedFilesBackupScriptPath = @"E:\ServerBackupSchduler\ServerUploadedFilesBackupScript.ps1";
//        private readonly string _folderPath = @"E:\ServerBackupSchduler";

//        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
//        {
//            // For Backup Time 
//            //while (!stoppingToken.IsCancellationRequested)
//            //{
//            //    var now = DateTime.Now;
//            //    var nextRun = DateTime.Today.Add(_scheduledTime);

//            //    if (now > nextRun)
//            //        nextRun = nextRun.AddDays(1);

//            //    var delay = nextRun - now;

//            //    await Task.Delay(delay, stoppingToken);

//            //    if (!stoppingToken.IsCancellationRequested)
//            //    {
//            //        RunPowerShellScript();
//            //    }
//            //}

//            ////for Script Testing
//            //while (!stoppingToken.IsCancellationRequested)
//            //{
//            //    try
//            //    {
//            //        // Run your script
//            //        RunPowerShellScript();
//            //    }
//            //    catch (Exception ex)
//            //    {
//            //        // Optional: log exception
//            //        Console.WriteLine($"Error: {ex.Message}");
//            //    }

//            //    // Wait for 2 minutes before the next run
//            //    await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
//            //}

//        }

//        private void RunPowerShellScript()
//        {
//            try
//            {
//                // Create BackupLogs folder inside the current directory
//                string logFolder = Path.Combine(this._folderPath, "BackupLogs");

//                bool checkExitsOrNot = Directory.Exists(logFolder);

//                if (checkExitsOrNot)
//                {
//                    foreach (var file in Directory.GetFiles(logFolder))
//                    {
//                        File.Delete(file);
//                    }
//                }

//                if (!checkExitsOrNot)
//                {
//                    Directory.CreateDirectory(logFolder);
//                }

//                // Create timestamped log file names
//                string timestamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
//                string outputFile = Path.Combine(logFolder, $"DatabaseBackupOutput_{timestamp}.txt");
//                string errorFile = Path.Combine(logFolder, $"DatabaseBackupError_{timestamp}.txt");

//                string psWrappedCommand = $"powershell.exe -ExecutionPolicy Bypass -File \"{_databaseBackupScriptPath}\" > \"{outputFile}\" 2> \"{errorFile}\"";

//                var psi = new System.Diagnostics.ProcessStartInfo
//                {
//                    FileName = "cmd.exe",
//                    Arguments = $"/c {psWrappedCommand}",
//                    UseShellExecute = false, // Must be false for OS redirection
//                    CreateNoWindow = false   // Show cmd window
//                };

//                var process = System.Diagnostics.Process.Start(psi);
//                process.WaitForExit();


//                // Show log file paths in console
//                if (File.Exists(errorFile) && new FileInfo(errorFile).Length > 0)
//                {
//                    Console.WriteLine("PowerShell Errors saved to: " + errorFile);
//                }
//                else
//                {
//                    Console.WriteLine($"SQL Backup Completed at {DateTime.Now}");
//                }

//                Console.WriteLine("Output saved to: " + outputFile);
//            }
//            catch (Exception ex)
//            {
//                Console.WriteLine("Error running backup: " + ex.Message);
//            }

//            try
//            {
//                // Create BackupLogs folder inside the current directory
//                string logFolder = Path.Combine(this._folderPath, "BackupLogs");
//                Directory.CreateDirectory(logFolder);

//                // Create timestamped log file names
//                string timestamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
//                string outputFile = Path.Combine(logFolder, $"UploadedFilesBackupOutput_{timestamp}.txt");
//                string errorFile = Path.Combine(logFolder, $"UploadedFilesBackupError_{timestamp}.txt");

//                string psWrappedCommand = $"powershell.exe -ExecutionPolicy Bypass -File \"{_UploadedFilesBackupScriptPath}\" > \"{outputFile}\" 2> \"{errorFile}\"";

//                var psi = new System.Diagnostics.ProcessStartInfo
//                {
//                    FileName = "cmd.exe",
//                    Arguments = $"/c {psWrappedCommand}",
//                    UseShellExecute = false, // Must be false for OS redirection
//                    CreateNoWindow = false   // Show cmd window
//                };

//                var process = System.Diagnostics.Process.Start(psi);
//                process.WaitForExit();


//                // Show log file paths in console
//                if (File.Exists(errorFile) && new FileInfo(errorFile).Length > 0)
//                {
//                    Console.WriteLine("PowerShell Errors saved to: " + errorFile);
//                }
//                else
//                {
//                    Console.WriteLine($"SQL Backup Completed at {DateTime.Now}");
//                }

//                Console.WriteLine("Output saved to: " + outputFile);
//            }
//            catch (Exception ex)
//            {
//                Console.WriteLine("Error running backup: " + ex.Message);
//            }


//        }
//    }

//}
