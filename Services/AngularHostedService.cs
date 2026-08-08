using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Diagnostics;

namespace LiveGenFormEngineServer.Services
{
    public class AngularHostedService : IHostedService
    {
        private Process? _angularProcess;
        private readonly IHostEnvironment _hostEnvironment;
        private readonly IConfiguration _configuration;
        private readonly ILogger<AngularHostedService> _logger;

        public AngularHostedService(
            IHostEnvironment hostEnvironment,
            IConfiguration configuration,
            ILogger<AngularHostedService> logger)
        {
            _hostEnvironment = hostEnvironment;
            _configuration = configuration;
            _logger = logger;
        }

        public Task StartAsync(CancellationToken cancellationToken)
        {
            var configuredProjectPath = _configuration["AngularDevServer:ProjectPath"];
            var relativeProjectPath = string.IsNullOrWhiteSpace(configuredProjectPath)
                ? "ClientApplicationV3"
                : configuredProjectPath;

            var angularProjectPath = Path.IsPathRooted(relativeProjectPath)
                ? relativeProjectPath
                : Path.GetFullPath(Path.Combine(_hostEnvironment.ContentRootPath, relativeProjectPath));

            if (!Directory.Exists(angularProjectPath))
            {
                _logger.LogWarning("Angular project directory was not found at {Path}. Skipping Angular dev server startup.", angularProjectPath);
                return Task.CompletedTask;
            }

            var angularPort = _configuration.GetValue("AngularDevServer:Port", 4200);
            var angularHost = _configuration["AngularDevServer:Host"];
            if (string.IsNullOrWhiteSpace(angularHost))
            {
                angularHost = "localhost";
            }

            string executable;
            string arguments;

            if (OperatingSystem.IsWindows())
            {
                executable = "cmd.exe";
                arguments = $"/c npm run start -- --host {angularHost} --port {angularPort}";
            }
            else
            {
                executable = "/bin/bash";
                arguments = $"-lc \"npm run start -- --host {angularHost} --port {angularPort}\"";
            }

            var startInfo = new ProcessStartInfo
            {
                FileName = executable,
                Arguments = arguments,
                WorkingDirectory = angularProjectPath,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true
            };

            try
            {
                _angularProcess = Process.Start(startInfo);
                if (_angularProcess == null)
                {
                    _logger.LogError("Angular dev server process failed to start.");
                    return Task.CompletedTask;
                }

                _angularProcess.OutputDataReceived += (_, e) =>
                {
                    if (!string.IsNullOrWhiteSpace(e.Data))
                    {
                        _logger.LogInformation("[Angular] {Message}", e.Data);
                    }
                };
                _angularProcess.ErrorDataReceived += (_, e) =>
                {
                    if (!string.IsNullOrWhiteSpace(e.Data))
                    {
                        _logger.LogWarning("[Angular] {Message}", e.Data);
                    }
                };

                _angularProcess.BeginOutputReadLine();
                _angularProcess.BeginErrorReadLine();

                _logger.LogInformation("Angular dev server process started on {Host}:{Port} from {Path}.", angularHost, angularPort, angularProjectPath);

                _angularProcess.EnableRaisingEvents = true;
                _angularProcess.Exited += (_, _) =>
                {
                    _logger.LogWarning("Angular dev server exited with code {ExitCode}.", _angularProcess.ExitCode);
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to start Angular dev server.");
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
                    _logger.LogInformation("Angular dev server stopped.");
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to stop Angular dev server.");
            }

            return Task.CompletedTask;
        }
    }
}
