@echo off
setlocal
cd /d "%~dp0"
echo Awake 04 - local synthetic rehearsal. Keep this window open.
echo Open http://127.0.0.1:8798/ when ready. Ctrl+C stops the server.
node server04.mjs
if errorlevel 1 pause
