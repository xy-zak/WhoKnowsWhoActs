#!/bin/sh
# Run (or double-click and choose Run) to open the design log with its editor on. Ctrl+C stops it.
cd "$(dirname "$0")" || exit 1
if command -v python3 >/dev/null 2>&1; then
  exec python3 serve.py
fi
echo "Python 3 is needed: install it with your package manager (e.g. sudo apt install python3) and run this again."
