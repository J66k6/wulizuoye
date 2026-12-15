@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Angular Momentum Lab - Local Server

rem Prefer Node.js: tools/serve.mjs picks a free port and opens the browser.
where node >nul 2>nul
if not errorlevel 1 (
  node tools\serve.mjs %*
  exit /b %errorlevel%
)

rem Fallback: Python 3 built-in HTTP server.
set "PORT=8080"
:find_port
if %PORT% GTR 8090 (
  echo No free port found in 8080-8090.
  pause
  exit /b 1
)
netstat -ano | findstr /R /C:":%PORT% " | findstr /I "LISTENING" >nul
if not errorlevel 1 (
  set /a PORT+=1
  goto :find_port
)

set "PY="
where python >nul 2>nul
if not errorlevel 1 (
  python -c "import http.server" >nul 2>nul
  if not errorlevel 1 set "PY=python"
)
if not defined PY (
  where py >nul 2>nul
  if not errorlevel 1 (
    py -3 -c "import http.server" >nul 2>nul
    if not errorlevel 1 set "PY=py -3"
  )
)
if not defined PY (
  echo Node.js and Python 3 were not found.
  echo Please install one of them, then run this script again.
  pause
  exit /b 1
)

echo Starting local server on http://127.0.0.1:%PORT%/
echo Press Ctrl+C to stop the server.
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Milliseconds 1200; Start-Process 'http://127.0.0.1:%PORT%/'"
%PY% -m http.server %PORT% --bind 127.0.0.1
exit /b %errorlevel%
