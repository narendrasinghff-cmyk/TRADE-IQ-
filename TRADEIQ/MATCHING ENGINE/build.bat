@echo off
cd /d "%~dp0"
mkdir output 2>nul
gcc -Wall -Wextra -g3 MAIN.C ORDER.C MATCHING.C -o output\MAIN.exe
if errorlevel 1 (
    echo Build failed.
    exit /b %errorlevel%
)

echo Build succeeded: output\MAIN.exe
