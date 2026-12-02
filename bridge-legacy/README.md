# Aphogato Bridge Legacy

Desktop companion for **macOS Mojave 10.14.6** (and newer). Same workflow as [../bridge/README.md](../bridge/README.md): load a client photo selection and copy matching RAW/JPEG files from a local folder into `to-edit/` for Lightroom.

Built with **Python 3.7+** and **native macOS dialogs** (AppleScript) — no Rust, no Tauri, no Tkinter.

## Requirements (Mojave machine)

- macOS **10.14.6** or later
- **Python 3.7+** — stdlib only (**no Tkinter**; the UI uses native AppleScript dialogs)
  - Install from [python.org 3.7.4](https://www.python.org/downloads/release/python-374/) if needed
  - Verify: `python3 --version`
  - **Do not run `python -m tkinter`** on this machine if it caused a restart — that indicates a broken Tcl/Tk build; this app does not use Tkinter anymore.
- Network access to your aphogato site (for **Open in Bridge** / deep links)

No pip packages required — stdlib only.

## Run from Terminal (if `./scripts/debug-run.sh` says Permission denied)

You do **not** need execute permission on the script. Use either:

```bash
cd bridge-legacy
bash scripts/debug-run.sh
```

Or run Python directly (simplest):

```bash
cd bridge-legacy
PYTHONPATH=. python3 -m bridge_legacy
```

If `python3` is not found, try the python.org path:

```bash
cd bridge-legacy
PYTHONPATH=. /Library/Frameworks/Python.framework/Versions/3.7/bin/python3 -m bridge_legacy
```

## If the app opens but nothing happens

1. Read the log files:
   ```bash
   cat ~/Library/Application\ Support/Aphogato\ Bridge\ Legacy/launcher.log
   cat ~/Library/Application\ Support/Aphogato\ Bridge\ Legacy/bridge-legacy.log
   ```
2. Run from Terminal:
   ```bash
   cd bridge-legacy
   bash scripts/debug-run.sh
   ```
   You should see **native macOS dialogs** (not a separate app window).

Deep link test:

```bash
open "aphogato://import?project_id=YOUR_ID&token=YOUR_TOKEN&host=aphogato.vercel.app"
```

(Use your real host — same as the dashboard **Open in Bridge** button.)

Or patch an already-installed app after pulling fixes (no rebuild):

```bash
cd bridge-legacy
bash scripts/patch-installed-app.sh
open "/Applications/Aphogato Bridge Legacy.app"
```

## Build the .app (on Mojave recommended)

**Build on the same Mac where `bash scripts/debug-run.sh` works** — the build records that Python path inside the app.

```bash
cd bridge-legacy
bash scripts/build-macos-app.sh
```

Before opening the `.app`, **quit any Terminal session** still running Bridge (`debug-run.sh`). Otherwise the app may exit immediately because one copy is already running.

Output: `bridge-legacy/dist/Aphogato Bridge Legacy.app`

1. Drag to **Applications** (don’t run from inside `dist/` — macOS translocation can break paths)
2. Clear quarantine and open once:
   ```bash
   xattr -dr com.apple.quarantine "/Applications/Aphogato Bridge Legacy.app"
   open "/Applications/Aphogato Bridge Legacy.app"
   ```
3. You should see a **macOS dialog** (not a separate window). Then use **Open in Bridge** from the dashboard.

The app registers the **`aphogato://`** URL scheme (same as the modern Tauri Bridge).

### Only one Bridge at a time

macOS allows one handler per custom URL scheme. If both **Aphogato Bridge** (Tauri) and **Aphogato Bridge Legacy** are installed, remove or stop using one of them so `aphogato://` opens the app you want.

## Features

| Feature | Supported |
|---------|-----------|
| `aphogato://import?...` deep link | Yes |
| Second click while app is open | Yes (single-instance socket) |
| Fetch selection from `/api/bridge/selection` | Yes |
| Load `.txt` export manually | Yes |
| RAW / JPEG / both | Yes |
| Default output `[source]/to-edit/` | Yes |
| Offline copy (after selection loaded) | Yes |

## Differences from Tauri Bridge

- Simpler Tkinter UI (no drag-and-drop zone)
- Unsigned by default (see [../bridge/SIGNING.md](../bridge/SIGNING.md) if you want notarization later)
- Must be **built on or for 10.14** (`LSMinimumSystemVersion` = 10.14)

## Development on a newer Mac

You can develop with Python 3.7+ locally:

```bash
cd bridge-legacy
PYTHONPATH=. python3 -m bridge_legacy
```

For a Mojave-compatible `.app`, run `scripts/build-macos-app.sh` on the Mojave machine (or set `MACOSX_DEPLOYMENT_TARGET=10.14` when packaging).

## Selection API

Same endpoint as the Tauri app:

`GET /api/bridge/selection?project_id=…&token=…`

Authenticated by `gallery_token` — no admin login required on the Mac.
