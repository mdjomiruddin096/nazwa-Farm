@echo off
title Nazwa Farm - Local Server
cd /d "%~dp0"

rem If the server is already running, just open the app.
netstat -ano | findstr /r ":5173 .*LISTENING" >nul 2>&1
if not errorlevel 1 (
  echo Server already running on port 5173 - opening the app.
  start "" "http://localhost:5173"
  exit /b 0
)

echo Starting Nazwa Farm local server...
echo.
echo   Keep this window OPEN while using the app.
echo   Close this window to stop the app.
echo.

rem Open the browser once the server is up.
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:5173"

where python >nul 2>&1
if errorlevel 1 (
  py -m http.server 5173
) else (
  python -m http.server 5173
)

pause
