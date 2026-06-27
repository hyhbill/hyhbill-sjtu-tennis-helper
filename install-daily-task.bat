@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-daily-task.ps1" %*
echo.
echo Press any key to close this window.
pause >nul
