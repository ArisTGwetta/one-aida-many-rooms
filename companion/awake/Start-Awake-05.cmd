@echo off
setlocal
cd /d "%~dp0"
echo Awake 05 - keep this window open. Ctrl+C stops the server.
node server05.mjs
if errorlevel 1 pause
