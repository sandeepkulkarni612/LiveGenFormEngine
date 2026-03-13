using LiveGenFormEngineServer.Utilities;
using System.Collections.Concurrent;
using System.Diagnostics;

namespace LiveGenFormEngineServer.Services
{
    public class ServerHealthService : IServerHealthService
    {
        private readonly ConcurrentDictionary<int, int> _instanceHits = new();

        public void TrackHit(int port)
        {
            _instanceHits.AddOrUpdate(port, 1, (_, old) => old + 1);
        }

        public IDictionary<int, int> GetInstanceHits()
        {
            return _instanceHits;
        }

        public object GetProcessInfo(IWebHostEnvironment env)
        {
            var process = Process.GetCurrentProcess();

            return new
            {
                ProcessId = process.Id,
                ProcessName = process.ProcessName,
                MachineName = Environment.MachineName,
                Environment = env.EnvironmentName,
                StartTime = process.StartTime,
                Uptime = StringUtilityService.GetUptime(process.StartTime),
                MemoryUsageMB = process.WorkingSet64 / (1024 * 1024),
                CpuUsage = StringUtilityService.GetCpuUsage(process),
                Threads = process.Threads.Count,
                User = Environment.UserName,
                OS = Environment.OSVersion.ToString(),
                CommandLine = Environment.CommandLine
            };
        }
    }

    public interface IServerHealthService
    {
        void TrackHit(int port);
        IDictionary<int, int> GetInstanceHits();
        object GetProcessInfo(IWebHostEnvironment env);
    }

}
