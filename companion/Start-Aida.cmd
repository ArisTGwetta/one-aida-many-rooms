@echo off
setlocal
cd /d "%~dp0"
echo Aida on Sparks. Close this window to stop the local session.
echo Opening http://127.0.0.1:8796/companion/ when ready.
set "AIDA_OPENAI_MODEL="
set "AIDA_LOCAL_MODEL="
node server.mjs --open
if errorlevel 1 pause
