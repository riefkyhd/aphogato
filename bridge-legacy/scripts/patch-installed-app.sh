#!/usr/bin/env bash
# Copy latest Python files into an installed .app (no full rebuild).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="${1:-/Applications/Aphogato Bridge Legacy.app}"
DEST="$APP/Contents/Resources/bridge_legacy"

if [[ ! -d "$DEST" ]]; then
  echo "App not found: $APP" >&2
  echo "Usage: bash scripts/patch-installed-app.sh [\"/path/to/Aphogato Bridge Legacy.app\"]" >&2
  exit 1
fi

cp "$ROOT/bridge_legacy/"*.py "$DEST/"
echo "Patched: $DEST"
echo "Open the app again from Applications."
