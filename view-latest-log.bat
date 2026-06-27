@echo off
set "LOGDIR=%~dp0logs"
if not exist "%LOGDIR%" (
  echo No logs found yet.
  pause
  exit /b
)
for /f "delims=" %%F in ('dir /b /a-d /o-d "%LOGDIR%\*.log" 2^>nul') do (
  type "%LOGDIR%\%%F"
  goto :done
)
echo No logs found yet.
:done
echo.
echo Press any key to close this window.
pause >nul
