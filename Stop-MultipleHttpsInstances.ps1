# Kill all running dotnet processes started by Run-MultipleHttpsInstances.ps1

Write-Host "Stopping all running .NET instances..." -ForegroundColor Yellow

# Get all dotnet processes
$dotnetProcesses = Get-Process dotnet -ErrorAction SilentlyContinue

if ($dotnetProcesses) {
    foreach ($proc in $dotnetProcesses) {
        try {
            Stop-Process -Id $proc.Id -Force
            Write-Host "Stopped dotnet process with PID $($proc.Id)" -ForegroundColor Green
        }
        catch {
            Write-Host "Failed to stop process $($proc.Id)" -ForegroundColor Red
        }
    }
    Write-Host "✅ All dotnet instances stopped."
} else {
    Write-Host "⚡ No running dotnet instances found."
}
