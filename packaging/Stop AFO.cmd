@echo off
setlocal
echo All for One - stop active AFO servers on Windows
echo Stops streaming immediately. For a graceful exit use Power in the admin console.
echo Run with -CheckOnly to inspect AFO ports.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Stop AFO.ps1" %*
set "result=%errorlevel%"
if not defined AFO_NO_PAUSE pause
exit /b %result%
