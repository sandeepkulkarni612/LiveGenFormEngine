Start-Process "dotnet" -ArgumentList "run --IIS Express ..\LiveGenFormEngineServer\LiveGenFormEngineServer.csproj"
#Start-Process "cmd" -ArgumentList "/c cd /d ..\LiveGenFormEngineServer\ClientApplicationV3 && ng serve"



# Start the .NET Web API in Production profile
#Start-Process "dotnet" -ArgumentList 'run --launch-profile "Production" ..\LiveGenFormEngineServer\LiveGenFormEngineServer.csproj'

# Start the Angular application
#Start-Process "cmd.exe" -ArgumentList '/c cd /d ..\LiveGenFormEngineServer\ClientApplicationV3 && ng serve'