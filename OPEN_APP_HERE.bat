@echo off
set "APP_ROOT=%~dp0"
set "SERVER_ROOT=%APP_ROOT%..\server"
set "PYTHON_EXE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
start "INHLANZEKO Server" /min "%PYTHON_EXE%" "%SERVER_ROOT%\src\server.py"
timeout /t 2 >nul
start "" "http://127.0.0.1:3000"
