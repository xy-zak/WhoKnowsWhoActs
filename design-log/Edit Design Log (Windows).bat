@echo off
rem Double-click to open the design log with its editor on. Close this window to stop it.
cd /d "%~dp0"
set PYTHONUTF8=1
py -3 --version >nul 2>&1
if not errorlevel 1 (
  py -3 serve.py
  goto done
)
python --version >nul 2>&1
if not errorlevel 1 (
  python serve.py
  goto done
)
echo Python 3 is needed: install it from https://www.python.org/downloads/ and double-click this again.
:done
pause
