"""macOS dialogs via osascript — no Tkinter (safe on Mojave when Tcl/Tk panics)."""

from __future__ import annotations

import subprocess
from typing import List, Optional, Tuple


class OsascriptCancelled(Exception):
    pass


def _run(script):
    # type: (str) -> str
    result = subprocess.run(
        ["osascript", "-e", script],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        universal_newlines=True,
    )
    if result.returncode != 0:
        err = (result.stderr or result.stdout or "").strip()
        if "User canceled" in err or "(-128)" in err:
            raise OsascriptCancelled()
        raise RuntimeError(err or "AppleScript failed ({0})".format(result.returncode))
    return (result.stdout or "").strip()


def _escape(text):
    # type: (str) -> str
    return text.replace("\\", "\\\\").replace('"', '\\"')


def activate_app():
    # type: () -> None
    """Bring AppleScript dialogs to the front when launched from a .app bundle."""
    try:
        _run('tell application "System Events" to activate')
    except (RuntimeError, OsascriptCancelled):
        pass


def alert(message, title="Aphogato Bridge Legacy", buttons=None, default_button=1):
    # type: (str, str, Optional[List[str]], int) -> str
    if buttons is None:
        buttons = ["OK"]
    btn_list = ", ".join('"{0}"'.format(_escape(b)) for b in buttons)
    script = (
        'display dialog "{msg}" with title "{title}" buttons {{{btns}}} '
        "default button {default_btn}"
    ).format(
        msg=_escape(message),
        title=_escape(title),
        btns=btn_list,
        default_btn=default_button,
    )
    out = _run(script)
    prefix = "button returned:"
    if out.startswith(prefix):
        return out[len(prefix) :].strip()
    return out


def choose_folder(prompt="Select the folder that contains your photo files"):
    # type: (str) -> str
    script = (
        'set chosenFolder to choose folder with prompt "{prompt}"\n'
        "return POSIX path of chosenFolder"
    ).format(prompt=_escape(prompt))
    return _run(script)


def choose_txt_file():
    # type: () -> str
    script = (
        'set chosenFile to choose file of type {"txt", "public.text"} '
        'with prompt "Select the client selection .txt file"\n'
        "return POSIX path of chosenFile"
    )
    return _run(script)


def notify(title, message):
    # type: (str, str) -> None
    script = 'display notification "{msg}" with title "{title}"'.format(
        msg=_escape(message), title=_escape(title)
    )
    try:
        _run(script)
    except (RuntimeError, OsascriptCancelled):
        pass


def pick_file_type():
    # type: () -> str
    choice = alert(
        "Which files should be copied from the source folder?",
        buttons=["RAW", "JPEG", "Both"],
        default_button=1,
    )
    mapping = {"RAW": "raw", "JPEG": "jpeg", "Both": "both"}
    return mapping.get(choice, "raw")
