# === Settings ===
$server = "LAPTOP-S57GGJ4A\SQLEXPRESS"
$database = "Sample_V7_DB"

# === Set output folder to current directory with timestamp ===
$timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm"
$outputFolder = Join-Path -Path (Split-Path -Parent $MyInvocation.MyCommand.Definition) -ChildPath "SP_Backup_$timestamp"

# === Create the folder ===
if (-Not (Test-Path $outputFolder)) {
    New-Item -Path $outputFolder -ItemType Directory | Out-Null
}

# === Load module ===
Import-Module SqlServer -ErrorAction Stop

# === Get procedures ===
$sprocs = Invoke-Sqlcmd -ServerInstance $server -Database $database -TrustServerCertificate -Query "
SELECT SCHEMA_NAME(schema_id) AS [Schema], name 
FROM sys.procedures
ORDER BY name;
"

# === Export each procedure ===
foreach ($sp in $sprocs) {
    $schema = $sp.Schema
    $name = $sp.name
    $qualifiedName = "[$schema].[$name]"
    $sql = "EXEC sp_helptext N'$qualifiedName'"

    try {
        $text = Invoke-Sqlcmd -ServerInstance $server -Database $database -TrustServerCertificate -Query $sql | ForEach-Object { $_.Text }
        if ($text) {
            $filePath = Join-Path $outputFolder "$schema.$name.sql"
            $text += "GO`r`n"
            $text | Out-File -Encoding UTF8 -FilePath $filePath
            Write-Host "Exported: $qualifiedName"
        }
    }
    catch {
        Write-Error "Error exporting $qualifiedName - $_"
    }
}

Write-Host "`n✅ SP Backup complete: $outputFolder"
