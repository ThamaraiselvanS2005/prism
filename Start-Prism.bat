@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || goto missing
if not exist browser.mjs goto missing
if not exist server.mjs goto missing
if not exist public\index.html goto missing
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" || goto neednode
echo Checking a browser before opening Prism. Keep this window open.
set "PRISM_WINDOWS_START=1"
node browser.mjs || goto failed
exit /b 0
:missing
echo Extract the complete ZIP to a local folder and run Setup-Prism.bat.
goto failed
:neednode
echo Install Node.js 22 or newer with npm from https://nodejs.org/
:failed
echo Could not start Prism. See the message above and run Check-System.bat for help.
pause
exit /b 1
