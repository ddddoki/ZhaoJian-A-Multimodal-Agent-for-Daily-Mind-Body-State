@echo off
cd /d "%~dp0"
python server.py --demo-class --port 8768 --open
pause
