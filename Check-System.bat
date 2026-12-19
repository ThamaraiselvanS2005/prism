@echo off
setlocal DisableDelayedExpansion
set "PRISM_WINDOWS_START="
cd /d "%~dp0" || goto missing
if not exist browser.mjs goto missing
echo Checking Node.js, npm, project folder, packages and browser.
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" || goto neednode
call npm.cmd --version || goto neednode
node browser.mjs --setup-check || goto failed
node browser.mjs || goto failed
echo Checks passed. Start-Prism.bat opens the local workspace.
pause
exit /b 0
:missing
echo Extract the complete ZIP to a local folder and run Setup-Prism.bat.
goto failed
:neednode
echo Install Node.js 22 or newer with npm from https://nodejs.org/ and reopen this file.
:failed
echo Check failed. See SETUP.md.
pause
exit /b 1
