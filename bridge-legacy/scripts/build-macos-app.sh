#!/usr/bin/env bash
# Build Aphogato Bridge Legacy.app for macOS 10.14+ (run on Mojave or set MACOSX_DEPLOYMENT_TARGET=10.14).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="Aphogato Bridge Legacy"
APP_DIR="$ROOT/dist/${APP_NAME}.app"
IDENTIFIER="com.aphogato.bridge.legacy"
VERSION="1.0.3"

rm -rf "$APP_DIR"
mkdir -p "$APP_DIR/Contents/MacOS" "$APP_DIR/Contents/Resources/bridge_legacy"

cp -R "$ROOT/bridge_legacy/"*.py "$APP_DIR/Contents/Resources/bridge_legacy/"

# Remember whichever python3 works on the build machine (usually the Mojave machine).
BUILD_PY=""
for candidate in python3 \
  /Library/Frameworks/Python.framework/Versions/3.7/bin/python3 \
  /Library/Frameworks/Python.framework/Versions/Current/bin/python3 \
  /usr/local/bin/python3; do
  resolved="$(command -v "$candidate" 2>/dev/null || true)"
  if [[ -n "$resolved" && -x "$resolved" ]]; then
    BUILD_PY="$resolved"
    break
  fi
  if [[ -x "$candidate" ]]; then
    BUILD_PY="$candidate"
    break
  fi
done
if [[ -n "$BUILD_PY" ]]; then
  echo "$BUILD_PY" >"$APP_DIR/Contents/Resources/python3-path.txt"
  echo "Recorded Python for .app: $BUILD_PY"
fi

cat > "$APP_DIR/Contents/MacOS/aphogato-bridge-legacy" <<'LAUNCHER'
#!/usr/bin/env bash
DIR="$(cd "$(dirname "$0")/../Resources" && pwd)"
export PYTHONPATH="$DIR:${PYTHONPATH:-}"
export PYTHONUNBUFFERED=1
export PATH="/Library/Frameworks/Python.framework/Versions/3.7/bin:/Library/Frameworks/Python.framework/Versions/Current/bin:/usr/local/bin:/opt/local/bin:/usr/bin:/bin:$PATH"

LOG_DIR="$HOME/Library/Application Support/Aphogato Bridge Legacy"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/launcher.log"

alert() {
  /usr/bin/osascript -e "display dialog \"$1\" with title \"Aphogato Bridge Legacy\" buttons {\"OK\"} default button 1" 2>/dev/null || true
}

pick_python() {
  local candidate resolved
  if [[ -f "$DIR/python3-path.txt" ]]; then
    candidate="$(tr -d '\r\n' <"$DIR/python3-path.txt")"
    if [[ -n "$candidate" && -x "$candidate" ]]; then
      echo "$candidate"
      return 0
    fi
  fi
  for candidate in \
    /Library/Frameworks/Python.framework/Versions/3.7/bin/python3 \
    /Library/Frameworks/Python.framework/Versions/Current/bin/python3 \
    /usr/local/bin/python3 \
    /opt/local/bin/python3 \
    python3; do
    if [[ -x "$candidate" ]]; then
      echo "$candidate"
      return 0
    fi
    resolved="$(command -v "$candidate" 2>/dev/null || true)"
    if [[ -n "$resolved" && -x "$resolved" ]]; then
      echo "$resolved"
      return 0
    fi
  done
  return 1
}

PY="$(pick_python)" || true
if [[ -z "${PY:-}" ]]; then
  MSG="Python 3.7+ not found. Install from python.org/downloads/macos/ then rebuild the .app on this Mac."
  echo "$(date '+%F %T') ERROR: $MSG" >>"$LOG_FILE"
  alert "$MSG"
  exit 1
fi

echo "$(date '+%F %T') launch: $PY $*" >>"$LOG_FILE"
"$PY" -c "import sys; print(sys.version)" >>"$LOG_FILE" 2>&1 || true

"$PY" -m bridge_legacy "$@" >>"$LOG_FILE" 2>&1
EXIT=$?
if [[ $EXIT -ne 0 ]]; then
  echo "$(date '+%F %T') exit code: $EXIT" >>"$LOG_FILE"
  alert "Bridge exited with an error. See launcher.log in Application Support/Aphogato Bridge Legacy."
fi
exit $EXIT
LAUNCHER
chmod +x "$APP_DIR/Contents/MacOS/aphogato-bridge-legacy"

cat > "$APP_DIR/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleDisplayName</key>
  <string>${APP_NAME}</string>
  <key>CFBundleExecutable</key>
  <string>aphogato-bridge-legacy</string>
  <key>CFBundleIdentifier</key>
  <string>${IDENTIFIER}</string>
  <key>CFBundleName</key>
  <string>${APP_NAME}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>${VERSION}</string>
  <key>CFBundleVersion</key>
  <string>${VERSION}</string>
  <key>LSMinimumSystemVersion</key>
  <string>10.14</string>
  <key>LSUIElement</key>
  <false/>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>CFBundleURLTypes</key>
  <array>
    <dict>
      <key>CFBundleURLName</key>
      <string>${IDENTIFIER}</string>
      <key>CFBundleURLSchemes</key>
      <array>
        <string>aphogato</string>
      </array>
    </dict>
  </array>
</dict>
</plist>
PLIST

ICON_SRC="$ROOT/../bridge/src-tauri/icons/icon.icns"
if [[ -f "$ICON_SRC" ]]; then
  mkdir -p "$APP_DIR/Contents/Resources"
  cp "$ICON_SRC" "$APP_DIR/Contents/Resources/AppIcon.icns"
  /usr/libexec/PlistBuddy -c "Add :CFBundleIconFile string AppIcon" "$APP_DIR/Contents/Info.plist" 2>/dev/null \
    || /usr/libexec/PlistBuddy -c "Set :CFBundleIconFile AppIcon" "$APP_DIR/Contents/Info.plist"
fi

echo "Built: $APP_DIR"
echo "If the window does not appear, read:"
echo "  ~/Library/Application Support/Aphogato Bridge Legacy/launcher.log"
echo "  ~/Library/Application Support/Aphogato Bridge Legacy/bridge-legacy.log"
