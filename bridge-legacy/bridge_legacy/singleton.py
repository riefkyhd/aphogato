"""Single-instance helper — forward deep links to the running app."""

from __future__ import annotations

import os
import socket
import sys
import threading
from typing import Callable, List, Optional

DEFAULT_PORT = 38471
HOST = "127.0.0.1"


def _socket_path():
    # type: () -> str
    home = os.path.expanduser("~")
    support = os.path.join(home, "Library", "Application Support", "Aphogato Bridge Legacy")
    os.makedirs(support, exist_ok=True)
    return os.path.join(support, "instance.sock")


class SingleInstanceServer(object):
    def __init__(self, on_url):
        # type: (Callable[[str], None]) -> None
        self._on_url = on_url
        self._thread = None  # type: Optional[threading.Thread]
        self._socket = None  # type: Optional[socket.socket]
        self._running = False

    def start(self):
        # type: () -> bool
        """Return True if this process should keep running (primary instance)."""
        urls = _read_initial_urls_from_argv()
        try:
            client = socket.create_connection((HOST, DEFAULT_PORT), timeout=0.4)
        except (socket.error, OSError):
            return self._bind_primary()

        try:
            for url in urls:
                client.sendall((url + "\n").encode("utf-8"))
            client.close()
        except (socket.error, OSError):
            pass

        if urls:
            return False

        try:
            from bridge_legacy.support import show_alert

            show_alert(
                "Aphogato Bridge Legacy",
                "Another Bridge session is already running "
                "(for example bash scripts/debug-run.sh in Terminal).\n\n"
                "Quit that session first, then open the app again.",
            )
        except Exception:
            pass
        return False

    def _bind_primary(self):
        # type: () -> bool
        self._socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self._socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            self._socket.bind((HOST, DEFAULT_PORT))
        except (socket.error, OSError):
            # Port busy — still show the UI; deep-link forwarding may not work.
            self._socket = None
            return True
        self._socket.listen(5)
        self._running = True
        self._thread = threading.Thread(target=self._listen, name="bridge-singleton")
        self._thread.daemon = True
        self._thread.start()
        return True

    def _listen(self):
        # type: () -> None
        assert self._socket is not None
        while self._running:
            try:
                conn, _addr = self._socket.accept()
            except (socket.error, OSError):
                break
            try:
                data = conn.recv(8192).decode("utf-8", errors="replace")
                for line in data.splitlines():
                    line = line.strip()
                    if line.startswith("aphogato://"):
                        self._on_url(line)
            finally:
                conn.close()

    def stop(self):
        # type: () -> None
        self._running = False
        if not self._socket:
            return
        try:
            self._socket.close()
        except (socket.error, OSError):
            pass


def _read_initial_urls_from_argv():
    # type: () -> List[str]
    urls = []
    for arg in sys.argv[1:]:
        if arg.startswith("aphogato://"):
            urls.append(arg)
    return urls


def initial_deep_link_urls():
    # type: () -> List[str]
    return _read_initial_urls_from_argv()
