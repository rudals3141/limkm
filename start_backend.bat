@echo off
cd /d "%~dp0backend"
call .venv\Scripts\activate.bat 2>nul || python -m venv .venv && call .venv\Scripts\activate.bat
uvicorn main:app --host 0.0.0.0 --port 5176 --reload
