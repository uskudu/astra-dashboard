@echo off
title Astra
set ASTRA_OPEN=1
:run
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" >> "%TEMP%\astra_server.log" 2>&1
set ASTRA_OPEN=0
echo %date% %time% server stopped, restarting >> "%TEMP%\astra_server.log"
timeout /t 2 /nobreak >nul
goto run
