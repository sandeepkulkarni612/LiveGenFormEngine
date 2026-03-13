# Paths (update these)
$nginxExe = "F:\LiveGenFormEngineServer\nginx-1.29.1\nginx.exe"
$nginxRoot = "F:\LiveGenFormEngineServer\nginx-1.29.1"

# Function to check if nginx is running
function Is-NginxRunning {
    $process = Get-Process -Name "nginx" -ErrorAction SilentlyContinue
    return $null -ne $process
}

if (-not (Is-NginxRunning)) {
    Write-Host "Nginx is not running. Starting nginx..."

    $startInfo = Start-Process -FilePath "cmd.exe" `
        -ArgumentList "/c `"$nginxExe`" -p `"$nginxRoot`"" `
        -WorkingDirectory $nginxRoot `
        -RedirectStandardOutput "stdout.txt" `
        -RedirectStandardError "stderr.txt" `
        -NoNewWindow -PassThru -Wait

    Write-Host "Nginx started."
    Write-Host "Output:"
    Get-Content "stdout.txt"
    Write-Host "Error:"
    Get-Content "stderr.txt"
}
else {
    Write-Host "Nginx already running. Reloading..."

    $reloadInfo = Start-Process -FilePath "cmd.exe" `
        -ArgumentList "/c nginx -s reload -p `"$nginxRoot`"" `
        -RedirectStandardOutput "stdout.txt" `
        -RedirectStandardError "stderr.txt" `
        -NoNewWindow -PassThru -Wait

    Write-Host "Nginx reloaded."
    Write-Host "Output:"
    Get-Content "stdout.txt"
    Write-Host "Error:"
    Get-Content "stderr.txt"
}

# Open browser automatically after reload/start
Start-Process "https://localhost:7443/login"
