# =======================================
# CLEANUP OLD BACKUP FILES
# =======================================
$scriptDir = $PSScriptRoot   # Current script folder

Write-Progress -Activity "Backup Process" -Status "Cleaning up old backup files..." -PercentComplete 0
Write-Host "`n🧹 Deleting existing .bak files in: $scriptDir"

Get-ChildItem -Path $scriptDir -Filter *.bak -File | ForEach-Object {
    try {
        Remove-Item $_.FullName -Force
        Write-Host "   Deleted: $($_.Name)"
    } catch {
        Write-Warning "   Failed to delete: $($_.Name) – $_"
    }
}

# =======================================
# CONFIGURATION
# =======================================
Write-Progress -Activity "Backup Process" -Status "Preparing configuration..." -PercentComplete 10

$server = "LAPTOP-S57GGJ4A\SQLEXPRESS"       # SQL Server name
$database = "LiveGenFormEngineDB2"                   # Database name

# Set backup folder to current script directory
$scriptFolder = Split-Path -Parent $MyInvocation.MyCommand.Definition

# Create a filename with timestamp
$timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm"
$backupFile = Join-Path $scriptFolder "$database`_$timestamp.bak"

# =======================================
# LOAD SQLSERVER MODULE
# =======================================
Write-Progress -Activity "Backup Process" -Status "Loading SqlServer module..." -PercentComplete 20
try {
    Import-Module SqlServer -ErrorAction Stop
}
catch {
    Write-Error "❌ Failed to load SqlServer module: $_"
    exit
}

# =======================================
# BUILD SQL BACKUP QUERY
# =======================================
Write-Progress -Activity "Backup Process" -Status "Building backup query..." -PercentComplete 30
$sqlQuery = @"
BACKUP DATABASE [$database]
TO DISK = N'$backupFile'
WITH FORMAT, INIT, SKIP, NOREWIND, NOUNLOAD, STATS = 10
"@

# =======================================
# EXECUTE BACKUP
# =======================================
Write-Progress -Activity "Backup Process" -Status "Running database backup..." -PercentComplete 50

try {
    Invoke-Sqlcmd -ServerInstance $server -Database $database -TrustServerCertificate -Query $sqlQuery
    Write-Progress -Activity "Backup Process" -Status "Backup completed" -PercentComplete 100 -Completed
    Write-Host "`n✅ Full database backup created at: $backupFile"
}
catch {
    Write-Progress -Activity "Backup Process" -Status "Backup failed" -PercentComplete 100 -Completed
    Write-Error "❌ Backup failed: $_"
}
