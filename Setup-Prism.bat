@echo off
setlocal DisableDelayedExpansion
set "PRISM_WINDOWS_START="
cd /d "%~dp0" || goto missing
echo Prism setup uses this folder and Playwright's browser cache.
echo It replaces this project's node_modules. Close previous Prism windows first.
if not exist package-lock.json goto missing
if not exist package.json goto missing
if not exist browser.mjs goto missing
if not exist public\index.html goto missing
if not exist server.mjs goto missing
if not exist scripts\self-test.mjs goto missing
if not exist Verify-Prism.bat goto missing
echo Step 1 of 3. Checking prerequisites.
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" || goto neednode
call npm.cmd --version || goto neednode
node browser.mjs --setup-check || goto failed
echo Step 2 of 3. Installing project packages.
call npm.cmd ci --ignore-scripts --no-audit --no-fund --prefer-offline
if not errorlevel 1 goto installbrowser
echo Install failed. Trying cached packages without a network connection.
call npm.cmd ci --ignore-scripts --no-audit --no-fund --offline
if errorlevel 1 goto packages
:installbrowser
echo Step 3 of 3. Preparing Chromium and checking an offline screenshot.
if defined CHROME_PATH goto checkbrowser
node node_modules\playwright\cli.js install chromium
if errorlevel 1 echo Download failed. Trying compatible browsers already installed.
:checkbrowser
node browser.mjs || goto failed
echo Setup complete. Use Verify-Prism.bat for a sample scan or Start-Prism.bat to open Prism.
pause
exit /b 0
:missing
echo Extract the complete ZIP to a local folder such as Documents, then try again.
goto failed
:packages
echo Could not install packages. Check your internet connection and free disk space.
echo If you see Access denied, extract Prism to a fresh folder in Documents.
goto failed
:neednode
echo Install Node.js 22 or newer with npm from https://nodejs.org/ then reopen this file.
:failed
echo Setup did not finish. See SETUP.md for repair instructions.
pause
exit /b 1
