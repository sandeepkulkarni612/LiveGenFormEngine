//using LiveGenFormEngineServer.Models;
//using Microsoft.Extensions.Configuration;
//using LiveGenFormEngineServer.Services;
//using System.Collections.Concurrent;
//using LiveGenFormEngineServer.Connections;

//namespace LiveGenFormEngineServer.Background_Workers
//{

//    public class BackgroundData2
//    {
//        public ConcurrentBag<string> Data { get; set; } = new();

//    }

//    public class BackgroundProcessor2 : IHostedService, IDisposable
//    {
//        private Timer? _timer;
//        private readonly BackgroundData2 _data;
//        private int _counter = 0;
//        private readonly string _connectionString;
//        private int _isRunning = 0; // 0 = idle, 1 = running
//        private bool _disposed;
//        private readonly TimeSpan _interval = TimeSpan.FromSeconds(10);

//        public BackgroundProcessor2(BackgroundData2 data, SqlConnectionService configuration)
//        {
//            _data = data;
//            _connectionString = configuration.GetConnectionString();
//        }

//        public Task StartAsync(CancellationToken cancellationToken)
//        {
//            _timer = new Timer(Callback, null, TimeSpan.Zero, _interval);
//            return Task.CompletedTask;
//        }

//        private void Callback(object? state)
//        {
//            if (Interlocked.Exchange(ref _isRunning, 1) == 1)
//            {
//                // Previous execution still running; skip to avoid overlap.
//                return;
//            }
//            _ = RunAsync();
//        }

//        private async Task RunAsync()
//        {
//            try
//            {
//                //var count = Interlocked.Increment(ref _counter);
//                //Console.WriteLine("---------------------------  Email Status Update Process ------------------------------");
//                //Console.WriteLine($"Background Process No.: {count} | Process Time: {DateTime.Now:O} | Process Name: Mail Send Status Check");
//                //Console.WriteLine("Updating Mail Status ");

//                //var sendEmailService = new SendEmailService();
//                //var sendEmail = await sendEmailService.getEmailDetails(_connectionString, "Get-Processed-Email");
//                //if (sendEmail.ToEmail != null)
//                //{
//                //    sendEmail.Status = "Delivered";
//                //    if (sendEmail.ToEmail != null)
//                //        await sendEmailService.updateDeliveryEmailStatus(sendEmail, _connectionString, "Update-Delivered-Email");
//                //    if (sendEmail.EmailCC != null)
//                //        await sendEmailService.updateDeliveryEmailStatus(sendEmail, _connectionString, "Update-Delivered-Email-CC");
//                //    if (sendEmail.EmailBCC != null)
//                //        await sendEmailService.updateDeliveryEmailStatus(sendEmail, _connectionString, "Update-Delivered-Email-BCC");
//                //}
//                //else
//                //{
//                //    Console.WriteLine("Checking Email Bounce Notification");
//                //    var mailDeliveryStatus = new MailDeliveryStatus();
//                //    _data.Data.Add($"{mailDeliveryStatus.ProcessBounceNotifications(_connectionString)}");
//                //}
//            }
//            catch (Exception ex)
//            {
//                Console.WriteLine($"[BackgroundProcessor2][ERROR] RunAsync: {ex.Message}\n{ex}");
//            }
//            finally
//            {
//                Interlocked.Exchange(ref _isRunning, 0);
//            }
//        }

//        public Task StopAsync(CancellationToken cancellationToken)
//        {
//            _timer?.Change(Timeout.Infinite, 0);
//            return Task.CompletedTask;
//        }

//        public void Dispose()
//        {
//            if (_disposed) return;
//            _disposed = true;
//            _timer?.Dispose();
//        }
//    }

//}
