$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$frontendRoot = Split-Path -Parent $scriptDir
$publishDir = Join-Path $frontendRoot '..\bin\Release\net10.0\publish'
$browserDir = Join-Path $publishDir 'browser'

Write-Host 'Building Angular production bundle into publish folder...'
Push-Location $frontendRoot
try {
    $angularCachePath = Join-Path $frontendRoot '.angular\cache'
    if (Test-Path $angularCachePath) {
        Write-Host 'Removing Angular build cache...'
        Remove-Item -Path $angularCachePath -Recurse -Force
    }

    npx ng build --configuration production --output-path="../bin/Release/net10.0/publish"
}
finally {
    Pop-Location
}

if (Test-Path $browserDir) {
    Write-Host 'Flattening browser output into publish root...'
    Get-ChildItem -Path $browserDir -Force | ForEach-Object {
        $targetPath = Join-Path $publishDir $_.Name

        if ((Test-Path $targetPath) -and $_.PSIsContainer) {
            Remove-Item -Path $targetPath -Recurse -Force
        }

        Copy-Item -Path $_.FullName -Destination $publishDir -Recurse -Force
    }

    Remove-Item -Path $browserDir -Recurse -Force
    Write-Host 'Copied browser files into publish and removed browser folder.'
}
else {
    Write-Host 'No browser folder found. Nothing to flatten.'
}
