@echo off
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar.ps1"
set "rc=%errorlevel%"
echo.
if not "%rc%"=="0" echo A instalacao nao terminou. Leia a mensagem acima.
pause
exit /b %rc%
