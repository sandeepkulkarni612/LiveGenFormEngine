#If With Specific file

## === CONFIGURATION ===
#$server = "LAPTOP-S57GGJ4A\SQLEXPRESS"       # Your SQL Server instance
#$backupFile = "F:\Sample_Project_Server\ServerApplicationV2\DB_Backup\Sample_V7_DB_2025-06-04_21-22.bak"    # Full path to your .bak file
#$restoreDbName = "Sample_V8_DB_Restored"            # New DB name to restore as
#
## =======================================
## CONFIGURATION
## =======================================
#$server = "LAPTOP-S57GGJ4A\SQLEXPRESS"                              # SQL Server instance
#$backupFile = "F:\Backups\Sample_V8_DB_2025-06-04_20-40.bak"        # Path to .bak file
#$restoreDbName = "Sample_V8_DB_Restored"                            # New name for restored DB


# =======================================
# CONFIGURATION
# =======================================
$server = "LAPTOP-S57GGJ4A\SQLEXPRESS"            # SQL Server instance
$scriptDir = $PSScriptRoot                        # Current script folder

# Step 0 - Show progress
Write-Progress -Activity "Preparing Restore" -Status "Searching for backup file..." -PercentComplete 0

# Automatically use the first .bak file in the current script directory
$backupFile = Get-ChildItem -Path $scriptDir -Filter *.bak | Select-Object -First 1 | ForEach-Object { $_.FullName }

# Validate backup file exists
if (-not $backupFile) {
    Write-Error "❌ No .bak file found in folder: $scriptDir"
    exit
}

$restoreDbName = "LiveGenFormEngineDB2_Restored"          # New DB name


# =======================================
# STEP 1: Get logical file names from .bak
# =======================================
Write-Progress -Activity "Restoring Database" -Status "Fetching logical file names..." -PercentComplete 20
try {
    $fileList = Invoke-Sqlcmd -ServerInstance $server -TrustServerCertificate -Query "
        RESTORE FILELISTONLY FROM DISK = N'$backupFile'
    "

    if (-not $fileList) {
        throw "❌ Could not retrieve file list from backup."
    }

    $dataLogicalName = ($fileList | Where-Object { $_.Type -eq 'D' }).LogicalName
    $logLogicalName  = ($fileList | Where-Object { $_.Type -eq 'L' }).LogicalName

    Write-Host "`n🧾 Logical file names found:"
    Write-Host "   ➤ Data file: $dataLogicalName"
    Write-Host "   ➤ Log file : $logLogicalName"
}
catch {
    Write-Error "❌ Failed to get logical file names: $_"
    exit
}

# =======================================
# STEP 2: Get SQL Server default data path
# =======================================
Write-Progress -Activity "Restoring Database" -Status "Locating SQL Server data path..." -PercentComplete 40
try {
    $targetDataDir = Invoke-Sqlcmd -ServerInstance $server -TrustServerCertificate -Query "
        SELECT CAST(SERVERPROPERTY('InstanceDefaultDataPath') AS NVARCHAR(4000)) AS DataPath
    " | Select-Object -ExpandProperty DataPath

    if (-not (Test-Path $targetDataDir)) {
        throw "❌ SQL Server default data path '$targetDataDir' does not exist. Please update manually."
    }

    Write-Host "`n📁 Using target data folder: $targetDataDir"
}
catch {
    Write-Error "❌ Failed to get data path: $_"
    exit
}

# =======================================
# STEP 3: Define restore file paths
# =======================================
Write-Progress -Activity "Restoring Database" -Status "Setting up file paths..." -PercentComplete 60

$dataFilePath = Join-Path -Path $targetDataDir -ChildPath "$restoreDbName.mdf"
$logFilePath  = Join-Path -Path $targetDataDir -ChildPath "$restoreDbName.ldf"

# =======================================
# STEP 4: Restore database
# =======================================
Write-Progress -Activity "Restoring Database" -Status "Executing restore command..." -PercentComplete 80

$restoreQuery = @"
RESTORE DATABASE [$restoreDbName]
FROM DISK = N'$backupFile'
WITH REPLACE,
     RECOVERY,
     MOVE N'$dataLogicalName' TO N'$dataFilePath',
     MOVE N'$logLogicalName' TO N'$logFilePath'
"@

try {
    Invoke-Sqlcmd -ServerInstance $server -Query $restoreQuery -TrustServerCertificate
    Write-Progress -Activity "Restoring Database" -Status "Completed" -PercentComplete 100 -Completed
    Write-Host "`n✅ Database [$restoreDbName] restored successfully!"
}
catch {
    Write-Error "❌ Restore failed: $_"
}

