@echo off
rem Starts Oinkcast on your laptop: the Django backend and the Vite frontend, each in its own window.
rem Run "dev" from the project folder (or double-click this file). Close a window to stop that server.

set "PROJECT_FOLDER=%~dp0"

rem The backend runs migrate first, so pulling new code never leaves the local database behind.
rem If migrate fails, uvicorn doesn't start and the window stays open showing the error.
start "Oinkcast backend" /D "%PROJECT_FOLDER%backend" cmd /k ".venv\Scripts\python manage.py migrate && .venv\Scripts\uvicorn config.asgi:application --reload"

start "Oinkcast frontend" /D "%PROJECT_FOLDER%frontend" cmd /k "npm run dev"

echo Backend:  http://localhost:8000
echo Frontend: http://localhost:5173 (open this one)
