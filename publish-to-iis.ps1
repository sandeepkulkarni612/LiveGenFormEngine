$projectPath = "E:\LiveGenFormEngineServer"
$publishPath = "$projectPath\publish"
$sitePath = "C:\inetpub\wwwroot\LiveGenFormEngineServer"

# Build & Publish
dotnet publish "$projectPath\LiveGenFormEngineServer.csproj" -c Release -o $publishPath

# Copy to IIS directory
Write-Host "Copying to IIS folder..."
Remove-Item -Recurse -Force "$sitePath\*" -ErrorAction SilentlyContinue
Copy-Item -Recurse -Force "$publishPath\*" $sitePath

Write-Host "✔️ Published and copied to IIS site folder successfully.
