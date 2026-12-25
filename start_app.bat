@echo off
setlocal
set "ROOT_DIR=%~dp0"

echo Starting AI Travel Planner Backend and Frontend...
start "AI Travel Planner - Backend" /D "%ROOT_DIR%backend" cmd /k "venv\Scripts\python.exe run.py"
start "AI Travel Planner - Frontend" /D "%ROOT_DIR%frontend" cmd /k "npm run dev"
