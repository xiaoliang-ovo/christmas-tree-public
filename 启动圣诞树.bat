@echo off
chcp 65001 >nul
title Christmas Tree - local server
cd /d "%~dp0"
set "NOEL_OPEN="
if "%CHRISTMAS_NO_OPEN%"=="1" set "NOEL_OPEN=-NoOpen"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve-local.ps1" %NOEL_OPEN%
echo.
pause