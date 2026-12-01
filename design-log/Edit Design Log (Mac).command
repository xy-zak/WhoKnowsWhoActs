#!/bin/bash
# Double-click in Finder to open the design log with its editor on. Close this window to stop it.
cd "$(dirname "$0")" || exit 1
if command -v python3 >/dev/null 2>&1; then
  python3 serve.py
else
  echo "Python 3 is needed: install it from https://www.python.org/downloads/ and double-click this again."
  read -r -p "Press Enter to close."
fi
