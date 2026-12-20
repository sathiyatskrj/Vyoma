@echo off
cd /d "%~dp0"
echo Starting VYOMA Astrodynamics HD Local Server (NASA GMAT Textures Enabled)...
start "" "http://localhost:8000/index.html"
py -m http.server 8000
if errorlevel 1 python -m http.server 8000
pause
