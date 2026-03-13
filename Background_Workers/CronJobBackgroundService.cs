//using Cronos;
//using LiveGenFormEngineServer.Services;
//using Microsoft.Extensions.Hosting;
//using System;
//using System.Collections.ObjectModel;
//using System.Linq;
//using System.Management.Automation;
//using System.Threading;
//using System.Threading.Tasks;


//namespace LiveGenFormEngineServer.Background_Workers
//{
//    public class CronJobBackgroundService : BackgroundService
//    {
//        private readonly CronExpression _cronExpression;
//        private readonly TimeZoneInfo _timeZoneInfo;
//        private FileConvertToBase64Service _fileConvertToBase64Service;

//        public CronJobBackgroundService(FileConvertToBase64Service fileConvertToBase64Service)
//        {
//            // run at 2:00 AM every day ? "0 2 * * *"
//            _cronExpression = CronExpression.Parse("* * * * *");
//            _timeZoneInfo = TimeZoneInfo.Local;
//            _fileConvertToBase64Service = fileConvertToBase64Service;
//        }

//        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
//        {
//            while (!stoppingToken.IsCancellationRequested)
//            {
//                var next = _cronExpression.GetNextOccurrence(DateTimeOffset.Now, _timeZoneInfo);
//                if (next.HasValue)
//                {
//                    var delay = next.Value - DateTimeOffset.Now;
//                    if (delay.TotalMilliseconds > 0)
//                        await Task.Delay(delay, stoppingToken);

//                    // call your job here
//                    await DoWorkAsync(stoppingToken);
//                }
//            }
//        }

//        private async Task DoWorkAsync(CancellationToken cancellationToken)
//        {

//            await _fileConvertToBase64Service.ConvertAndUpdateAllFilesToBase64();

//            // your background logic
//            // e.g. call a service / run some db code / send email
//            await Task.CompletedTask;
//        }
//    }

//}
