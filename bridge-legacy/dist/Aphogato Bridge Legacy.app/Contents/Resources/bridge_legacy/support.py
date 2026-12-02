"""Logging and user-visible errors when the GUI cannot start."""

from __future__ import annotations

import os
import sys
import traceback
from datetime import datetime
from typing import Optional


def support_dir():
    # type: () -> str
    path = os.path.join(
        os.path.expanduser("~"),
        "Library",
        "Application Support",
        "Aphogato Bridge Legacy",
    )
    os.makedirs(path, exist_ok=True)
    return path


def log_path():
    # type: () -> str
    return os.path.join(support_dir(), "bridge-legacy.log")


def write_log(message):
    # type: (str) -> None
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    line = "[{0}] {1}\n".format(stamp, message)
    try:
        with open(log_path(), "a", encoding="utf-8") as handle:
            handle.write(line)
    except (IOError, OSError):
        pass


def show_alert(title, message):
    # type: (str, str) -> None
    write_log("{0}: {1}".format(title, message))
    if sys.platform != "darwin":
        return
    try:
        import subprocess

        safe_title = title.replace('"', '\\"')
        safe_message = message.replace('"', '\\"')
        script = 'display dialog "{0}" with title "{1}" buttons {{"OK"}} default button 1'.format(
            safe_message, safe_title
        )
        subprocess.Popen(["osascript", "-e", script])
    except Exception:
        pass


def report_fatal_error(exc):
    # type: (BaseException) -> None
    details = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
    write_log("FATAL\n" + details)
    show_alert(
        "Aphogato Bridge Legacy",
        "The app could not start. Open this log file for details:\n\n{0}".format(log_path()),
    )
