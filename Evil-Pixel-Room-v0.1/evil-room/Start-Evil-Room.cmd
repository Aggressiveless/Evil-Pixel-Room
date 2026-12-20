@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install Node.js 22 or newer from https://nodejs.org/
  pause
  exit /b 1
)
start "" /b cmd /d /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8765"
node server.mjs
pause
