using Microsoft.Extensions.Hosting;
using System.Diagnostics;

namespace LiveGenFormEngineServer.Services
{
    public class AngularHostedService : IHostedService
    {
        private Process? _angularProcess;
        public Boolean prod = true;

        public Task StartAsync(CancellationToken cancellationToken)
        {
            var angularProjectPath = Path.Combine(Directory.GetCurrentDirectory(), "ClientApplicationV3");

            var startInfo = new ProcessStartInfo
            {
                FileName = "cmd.exe",
                //Arguments = "/c npm run build",     // For Prodution
                Arguments = "/c npm start",           // For Development
                WorkingDirectory = angularProjectPath,
                UseShellExecute = true,
                RedirectStandardOutput = false,
                RedirectStandardError = false,
                CreateNoWindow = true
            };

            try
            {
                _angularProcess = Process.Start(startInfo);
                Console.WriteLine("Angular dev server started.");

                // Wait briefly and then open browser to Angular app
                Task.Delay(5000).ContinueWith(_ =>
                {
                    try
                    {
                        var angularUrl = "http://localhost:4200";
                        Process.Start(new ProcessStartInfo
                        {
                            FileName = angularUrl,
                            UseShellExecute = true
                        });
                        Console.WriteLine($"Browser opened at {angularUrl}");
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"Failed to open browser: {ex.Message}");
                    }
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Failed to start Angular app: {ex.Message}");
            }

            return Task.CompletedTask;
        }

        public Task StopAsync(CancellationToken cancellationToken)
        {
            try
            {
                if (_angularProcess != null && !_angularProcess.HasExited)
                {
                    _angularProcess.Kill(entireProcessTree: true);
                    _angularProcess.WaitForExit(); // Ensure the process is stopped before continuing
                    Console.WriteLine("Angular dev server stopped.");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Failed to stop Angular app: {ex.Message}");
            }
            Console.WriteLine("StopAsync called");
            return Task.CompletedTask;
        }
    }
}
