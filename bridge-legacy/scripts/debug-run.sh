#!/usr/bin/env bash
# Run Bridge Legacy in Terminal (AppleScript UI — no Tkinter).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PYTHONPATH="$ROOT:${PYTHONPATH:-}"

pick_python() {
  for candidate in python3 pythonw3 pythonw; do
    if command -v "$candidate" >/dev/null 2>&1; then
      echo "$candidate"
      return 0
    fi
  done
  for candidate in \
    /Library/Frameworks/Python.framework/Versions/3.7/bin/python3 \
    /usr/local/bin/python3; do
    if [[ -x "$candidate" ]]; then
      echo "$candidate"
      return 0
    fi
  done
  return 1
}

PY="$(pick_python)"
echo "Using: $PY"
echo "Python: $($PY --version 2>&1)"
echo "Starting Bridge Legacy (AppleScript dialogs)..."
exec "$PY" -m bridge_legacy "$@"
