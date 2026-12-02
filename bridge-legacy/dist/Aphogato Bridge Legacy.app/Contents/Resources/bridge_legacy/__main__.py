#!/usr/bin/env python3
"""Entry point for Aphogato Bridge Legacy."""

from __future__ import print_function

import sys


def main():
    try:
        from bridge_legacy.support import report_fatal_error, write_log

        write_log("Starting Bridge Legacy (python {0})".format(sys.version.replace("\n", " ")))
        write_log("argv: {0}".format(sys.argv))

        from bridge_legacy.singleton import SingleInstanceServer, initial_deep_link_urls
        from bridge_legacy.workflow import run_workflow

        pending_urls = initial_deep_link_urls()

        def on_url(url):
            write_log("Deep link received while running: {0}".format(url))
            # AppleScript flow is modal; queue for next launch is enough on Mojave.
            pending_urls.append(url)

        server = SingleInstanceServer(on_url)
        if not server.start():
            write_log("Forwarded deep link to an existing instance; exiting.")
            return 0

        try:
            code = run_workflow(pending_urls)
        finally:
            server.stop()

        write_log("Bridge Legacy exited with code {0}".format(code))
        return code
    except Exception as exc:
        try:
            from bridge_legacy.support import report_fatal_error

            report_fatal_error(exc)
        except Exception:
            raise
        return 1


if __name__ == "__main__":
    sys.exit(main())
