param(
    [int]$instances = 15,       # Number of instances you want .\Run-MultipleInstances.ps1 -instances 7 -startPort 9001
    [int]$startPort = 7257     # First HTTPS port
)

# Path to your project file
$projectPath = "F:\LiveGenFormEngineServer\LiveGenFormEngineServer.csproj"

Write-Host "Starting $instances HTTPS-only instances of the app..."

for ($i = 0; $i -lt $instances; $i++) {
    $httpsPort = $startPort + $i   # Assign sequential HTTPS ports

    Write-Host "Launching instance $($i+1) on HTTPS port: $httpsPort"

    Start-Process "dotnet" -ArgumentList "run --launch-profile Production --project `"$projectPath`" --urls `"https://localhost:$httpsPort`""
}

Write-Host "All HTTPS-only instances launched ✅"
