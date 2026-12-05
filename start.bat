@echo off
chcp 65001 >nul
cd /d "%~dp0"

if exist "node_modules\electron\dist\electron.exe" goto check_build
echo [PRTS] First launch: preparing Electron runtime...
if not exist "node_modules" (
    call npm install --no-audit --no-fund
    if errorlevel 1 goto err_npm
)
if exist "node_modules\electron\install.js" (
    if "%ELECTRON_MIRROR%"=="" set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
    node "node_modules\electron\install.js"
    if errorlevel 1 goto err_electron
)

:check_build
if exist "dist\main\main.js" goto launch
echo [PRTS] Building Arknights Bee Pet...
call npm run build
if errorlevel 1 goto err_build

:launch
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0." %*
exit /b 0

:err_npm
echo [PRTS] npm install failed. Please install Node.js 22+ and retry.
pause
exit /b 1

:err_electron
echo [PRTS] Electron binary download failed. Please check network and retry.
pause
exit /b 1

:err_build
echo [PRTS] Build failed.
pause
exit /b 1
