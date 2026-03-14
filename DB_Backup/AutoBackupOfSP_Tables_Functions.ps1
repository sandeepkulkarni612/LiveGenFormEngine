# === Settings ===
$server = "LAPTOP-S57GGJ4A\SQLEXPRESS"
$database = "Sample_V7_DB"

# === Output folder with timestamp ===
$timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm"
$outputFolder = Join-Path -Path (Split-Path -Parent $MyInvocation.MyCommand.Definition) -ChildPath "DB_Backup_$timestamp"

if (-Not (Test-Path $outputFolder)) {
    New-Item -Path $outputFolder -ItemType Directory | Out-Null
}

# === Load SQL Server module ===
Import-Module SqlServer -ErrorAction Stop
Add-Type -AssemblyName "Microsoft.SqlServer.Smo"

# === Connect to server ===
$serverConn = New-Object Microsoft.SqlServer.Management.Smo.Server $server
$db = $serverConn.Databases[$database]

# === Function to export text objects ===
function Export-TextObject {
    param ($query, $type, $subFolder)

    $items = Invoke-Sqlcmd -ServerInstance $server -Database $database -TrustServerCertificate -Query $query

    $typeFolder = Join-Path $outputFolder $subFolder
    if (-Not (Test-Path $typeFolder)) {
        New-Item -Path $typeFolder -ItemType Directory | Out-Null
    }

    foreach ($item in $items) {
        $schema = $item.Schema
        $name = $item.name
        $qualifiedName = "[$schema].[$name]"
        $sql = "EXEC sp_helptext N'$qualifiedName'"

        try {
            $text = Invoke-Sqlcmd -ServerInstance $server -Database $database -TrustServerCertificate -Query $sql | ForEach-Object { $_.Text }
            if ($text) {
                $filePath = Join-Path $typeFolder "$schema.$name.sql"
                $text += "GO`r`n"
                $text | Out-File -Encoding UTF8 -FilePath $filePath
                Write-Host "Exported $type: $qualifiedName"
            }
        } catch {
            Write-Error "Error exporting $type $qualifiedName - $_"
        }
    }
}

# === Export Stored Procedures ===
Export-TextObject -query @"
SELECT SCHEMA_NAME(schema_id) AS [Schema], name 
FROM sys.procedures
ORDER BY name;
"@ -type "Stored Procedure" -subFolder "StoredProcedures"

# === Export User Defined Functions ===
Export-TextObject -query @"
SELECT SCHEMA_NAME(schema_id) AS [Schema], name 
FROM sys.objects 
WHERE type IN ('FN', 'IF', 'TF') 
ORDER BY name;
"@ -type "Function" -subFolder "Functions"

# === Export Tables ===
$tableFolder = Join-Path $outputFolder "Tables"
if (-Not (Test-Path $tableFolder)) {
    New-Item -Path $tableFolder -ItemType Directory | Out-Null
}

foreach ($table in $db.Tables) {
    if (-not $table.IsSystemObject) {
        $schema = $table.Schema
        $name = $table.Name
        $scripter = New-Object Microsoft.SqlServer.Management.Smo.Scripter ($serverConn)
        $scripter.Options.ScriptDrops = $false
        $scripter.Options.WithDependencies = $false
        $scripter.Options.Indexes = $true
        $scripter.Options.DriAll = $true
        $scripter.Options.IncludeIfNotExists = $false
        $scripter.Options.ScriptSchema = $true
        $scripter.Options.ScriptData = $false
        $scripter.Options.ToFileOnly = $false
        $scripter.Options.NoCommandTerminator = $false
        $scripter.Options.AppendToFile = $false
        $scripter.Options.AnsiFile = $true
        $scripter.Options.FileName = ""

        $script = $scripter.Script($table)
        $filePath = Join-Path $tableFolder "$schema.$name.sql"
        $script += "GO`r`n"
        $script | Out-File -Encoding UTF8 -FilePath $filePath
        Write-Host "Exported Table: [$schema].[$name]"
    }
}

Write-Host "`n✅ All object scripts exported to: $outputFolder"
