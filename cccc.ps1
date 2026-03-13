param(
    [int]$instances = 11,       # Number of instances you want .\Run-MultipleInstances.ps1 -instances 7 -startPort 9001
    [int]$startPort = 7258     # First HTTPS port
)

# Path to your project file
$projectPath = "F:\LiveGenFormEngineServer\LiveGenFormEngineServer.csproj"

# Path to nginx.conf
$nginxConfPath = "F:\LiveGenFormEngineServer\nginx-1.29.1\conf\nginx.conf"

Write-Host "Starting $instances HTTPS-only instances of the app..."

# --- Update nginx.conf upstream block ---
$nginxConf = Get-Content $nginxConfPath -Raw
$upstreamPattern = '(upstream dotnet_api \{)([\s\S]*?)(\})'
$newServers = ""
for ($i = 0; $i -lt $instances; $i++) {
    $httpsPort = $startPort + $i
    $newServers += "            server localhost:$httpsPort;   # Backend API server instance $($i+1)`n"
}
$nginxConf = [System.Text.RegularExpressions.Regex]::Replace(
    $nginxConf,
    $upstreamPattern,
    { param($m) "$($m.Groups[1].Value)`n$newServers$($m.Groups[3].Value)" },
    [System.Text.RegularExpressions.RegexOptions]::Multiline
)

 # Write to nginx.conf without BOM and close the file stream explicitly
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$writer = New-Object System.IO.StreamWriter($nginxConfPath, $false, $utf8NoBom)
$writer.Write($nginxConf)
$writer.Close()
Write-Host "nginx.conf updated with $instances backend server(s) starting from port $startPort."

# --- Launch backend instances ---
for ($i = 0; $i -lt $instances; $i++) {
    $httpsPort = $startPort + $i   # Assign sequential HTTPS ports
    Write-Host "Launching instance $($i+1) on HTTPS port: $httpsPort"
    Start-Process "dotnet" -ArgumentList "run --launch-profile Production --project `"$projectPath`" --urls `"https://localhost:$httpsPort`""
}

Write-Host "All HTTPS-only instances launched ✅"
