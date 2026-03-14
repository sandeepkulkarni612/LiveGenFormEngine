# File: Start-Servers.ps1
# Path: F:\LiveGenFormEngineServer\nginx-1.29.1\Start-Servers.ps1

# Set paths
$nginxPath = "F:\LiveGenFormEngineServer\nginx-1.29.1"
$backendPath = Join-Path $nginxPath "publish"
$nginxExe = Join-Path $nginxPath "nginx.exe"
$backendExe = Join-Path $backendPath "LiveGenFormEngineServer.exe"   # <-- replace with your backend .exe name

Write-Host "Starting Backend Server..."
Start-Process -FilePath $backendExe -WorkingDirectory $backendPath

Write-Host "Starting Nginx..."
Start-Process -FilePath $nginxExe -WorkingDirectory $nginxPath

Write-Host " Backend and Nginx servers started successfully."
