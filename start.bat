@echo off
title ClipForge AI - Unified Server Runner
echo Starting ClipForge AI Platform...
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
    .venv\Scripts\python.exe start.py
) else (
    python start.py
)
pause
