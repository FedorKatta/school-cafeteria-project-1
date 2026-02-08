@echo off
setlocal enabledelayedexpansion

echo === Starting project ===

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js is not installed.
  echo Please install Node.js LTS: https://nodejs.org/
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if %errorlevel% neq 0 (
    echo npm install failed
    pause
    exit /b 1
  )
)

echo Launching dev server...
start "" http://localhost:5173
call npm run dev
pause
