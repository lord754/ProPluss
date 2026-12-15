@echo off
title PRO+ Installer
color 0D

echo.
echo  =========================================
echo   PRO+  Advanced Discord Selfbot v2.2.3a
echo  =========================================
echo.

:: Check Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo  [!] Node.js not found.
    echo  [i] Opening nodejs.org download page...
    start https://nodejs.org/en/download
    echo.
    echo  Install Node.js LTS then run this installer again.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node --version') do set NODE_VER=%%v
echo  [+] Node.js %NODE_VER% found.

:: Check npm
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo  [!] npm not found. Reinstall Node.js.
    pause
    exit /b 1
)

echo  [+] Installing dependencies...
echo.
call npm install --omit=dev
if %errorlevel% neq 0 (
    echo  [!] npm install failed. Check your internet connection.
    pause
    exit /b 1
)

echo.
echo  [+] Dependencies installed.

:: Create .env from example if missing
if not exist ".env" (
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
        echo  [+] Created .env from .env.example
        echo.
        echo  =============================================
        echo   ACTION REQUIRED: Edit .env before starting
        echo  =============================================
        echo.
        echo  Open .env in Notepad and set:
        echo    APP_USER  - your dashboard username
        echo    APP_PASS  - your dashboard password
        echo    PREFIX    - command prefix  (e.g. .)
        echo.
        start notepad ".env"
    )
) else (
    echo  [+] .env already exists, skipping.
)

echo.
echo  =========================================
echo   Installation complete!
echo.
echo   To start PRO+:   npm start
echo   Dashboard:       http://localhost:3000
echo  =========================================
echo.
pause
