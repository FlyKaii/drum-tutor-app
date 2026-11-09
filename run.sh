#!/usr/bin/env bash
# Start DrumTutor at http://localhost:8000  (Mac / Linux. Windows: use the installer.)
set -e
cd "$(dirname "$0")"
if [ ! -d .venv ]; then
  python3 -m venv .venv
  .venv/bin/pip install -q --upgrade pip
  .venv/bin/pip install -q -r requirements.txt
  if [ "${WITH_DEMUCS:-0}" = "1" ]; then
    echo "Installing Demucs (optional, ~1 GB)..."
    .venv/bin/pip install -q demucs || echo "Demucs install failed - the built-in MDX-Net separator will be used."
  fi
fi
echo "DrumTutor running on http://localhost:${PORT:-8000}"
cd backend && exec ../.venv/bin/uvicorn server:app --host "${HOST:-0.0.0.0}" --port "${PORT:-8000}"
