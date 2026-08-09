$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

$frontendRoot = Join-Path $repoRoot "ClientApplicationV3"
$requiredNodeVersion = (Get-Content (Join-Path $frontendRoot ".nvmrc") -ErrorAction SilentlyContinue | Select-Object -First 1).Trim()

if ([string]::IsNullOrWhiteSpace($requiredNodeVersion)) {
	$requiredNodeVersion = "24.15.0"
}

$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nvmSymlinkDir = if ([string]::IsNullOrWhiteSpace($env:NVM_SYMLINK)) { "C:\nvm4w\nodejs" } else { $env:NVM_SYMLINK }
$nvmNodePath = Join-Path $nvmSymlinkDir "node.exe"

$activeNodePath = $null
$activeNodeVersionRaw = $null

if (Test-Path $nvmNodePath) {
	$activeNodePath = $nvmNodePath
	$activeNodeVersionRaw = & $activeNodePath -v
}
elseif ($nodeCommand) {
	$activeNodePath = $nodeCommand.Source
	$activeNodeVersionRaw = node -v
}
else {
	Write-Error "Node.js is not available in PATH and nvm node path was not found. Install Node or run 'nvm use $requiredNodeVersion' first."
	exit 1
}

$activeNodeVersion = $activeNodeVersionRaw.TrimStart("v")

if (-not $activeNodePath.ToLower().Contains("nvm4w\nodejs")) {
	Write-Host "WARNING: Active Node is not from nvm4w: $activeNodePath" -ForegroundColor Yellow
	Write-Host "Run 'nvm use $requiredNodeVersion' and restart this terminal/VS Code to avoid Angular startup failures." -ForegroundColor Yellow
}

$activeVersion = [Version]$activeNodeVersion
$requiredVersion = [Version]$requiredNodeVersion
if ($activeVersion -lt $requiredVersion) {
	Write-Error "Node.js $activeNodeVersionRaw is lower than required v$requiredNodeVersion. Run 'nvm use $requiredNodeVersion' and restart terminal."
	exit 1
}

Write-Host "Using Node $activeNodeVersionRaw at $activeNodePath" -ForegroundColor Green

$serverProject = Join-Path $repoRoot "LiveGenFormEngineServer.csproj"
Start-Process "dotnet" -ArgumentList @("run", "--project", $serverProject)
$nodeDir = Split-Path -Parent $activeNodePath
$frontendStartCommand = "/c cd /d `"$frontendRoot`" && set `"PATH=$nodeDir;%PATH%`" && npm start"
Start-Process "cmd.exe" -ArgumentList $frontendStartCommand



# Start the .NET Web API in Production profile
#Start-Process "dotnet" -ArgumentList 'run --launch-profile "Production" ..\LiveGenFormEngineServer\LiveGenFormEngineServer.csproj'

# Start the Angular application
#Start-Process "cmd.exe" -ArgumentList '/c cd /d ..\LiveGenFormEngineServer\ClientApplicationV3 && ng serve'