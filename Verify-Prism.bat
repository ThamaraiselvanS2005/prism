@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || goto missing
if not exist scripts\self-test.mjs goto missing
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" || goto neednode
echo Checking a sample checkout in a temporary browser. This can take a few minutes.
node scripts\self-test.mjs
if errorlevel 1 goto failed
echo Verification complete. You can now open Start-Prism.bat.
pause
exit /b 0
:missing
echo Extract the full Prism ZIP into a local folder and run Setup-Prism.bat.
goto failed
:neednode
echo Install Node.js 22 or newer with npm from https://nodejs.org/
:failed
echo Verification failed. See SETUP.md and try Check-System.bat.
pause
exit /b 1
