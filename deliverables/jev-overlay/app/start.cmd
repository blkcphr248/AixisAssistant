@echo off
rem Runs the overlay from node_modules. Do not repackage electron.exe (CrowdStrike may block a new exe).
cd /d "%~dp0"
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0"
