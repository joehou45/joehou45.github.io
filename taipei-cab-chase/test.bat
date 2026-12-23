@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0film.ps1" -Test %*
pause
