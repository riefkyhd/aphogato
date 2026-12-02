"""Bridge Legacy workflow using AppleScript UI (no Tkinter)."""

from __future__ import annotations

import os
import sys
from typing import List, Optional

from bridge_legacy.api import fetch_project_selection
from bridge_legacy.copy_files import (
    copy_selected_files,
    get_default_output_folder,
    open_folder,
    parse_txt_file,
)
from bridge_legacy.deep_link import parse_deep_link
from bridge_legacy.osascript_ui import (
    OsascriptCancelled,
    alert,
    choose_folder,
    choose_txt_file,
    notify,
    pick_file_type,
)
from bridge_legacy.support import write_log


def _preview_names(names, limit=8):
    # type: (List[str], int) -> str
    lines = names[:limit]
    text = "\n".join(lines)
    if len(names) > limit:
        text += "\n… and {0} more".format(len(names) - limit)
    return text


def _load_from_deep_link(url):
    # type: (str) -> dict
    parsed = parse_deep_link(url)
    project_id = parsed.get("project_id")
    token = parsed.get("token")
    host = parsed.get("host")
    if not project_id or not token or not host:
        raise ValueError("Invalid deep link — missing project_id, token, or host.")
    write_log("Fetching selection for project {0}".format(project_id))
    return fetch_project_selection(host, project_id, token)


def _load_selection_interactively():
    # type: () -> dict
    choice = alert(
        "How do you want to load the client selection?",
        buttons=["Open .txt file", "Cancel"],
        default_button=1,
    )
    if choice != "Open .txt file":
        raise OsascriptCancelled()

    path = choose_txt_file()
    basenames = parse_txt_file(path)
    label = os.path.basename(path)
    return {
        "project_name": label,
        "client_name": "",
        "selected_count": len(basenames),
        "filenames": basenames,
    }


def run_workflow(initial_urls=None):
    # type: (Optional[List[str]]) -> int
    activate_app()
    urls = list(initial_urls or [])
    selection = None  # type: Optional[dict]

    if urls:
        try:
            selection = _load_from_deep_link(urls[-1])
        except Exception as err:
            alert(
                "Could not load selection from aphogato:\n\n{0}\n\n"
                "You can load a .txt file instead.".format(err),
                buttons=["Continue", "Cancel"],
            )
            selection = None

    if selection is None:
        try:
            selection = _load_selection_interactively()
        except OsascriptCancelled:
            write_log("User cancelled at selection step")
            return 0

    project_name = selection.get("project_name") or "Project"
    client_name = selection.get("client_name") or ""
    filenames = selection.get("filenames") or []
    count = int(selection.get("selected_count") or len(filenames))

    if not filenames:
        alert("No photos in this selection.")
        return 1

    intro = (
        "{0}\n{1}\n\n{2} photo{3} selected:\n\n{4}\n\n"
        "Next: choose the local folder that contains these files."
    ).format(
        project_name,
        client_name or "Client",
        count,
        "" if count == 1 else "s",
        _preview_names(filenames),
    )
    try:
        alert(intro, buttons=["Continue", "Cancel"], default_button=1)
    except OsascriptCancelled:
        return 0

    try:
        source_folder = choose_folder()
    except OsascriptCancelled:
        return 0

    file_type = pick_file_type()
    output_folder = get_default_output_folder(source_folder)

    use_default = alert(
        "Output folder:\n\n{0}\n\nUse this folder?".format(output_folder),
        buttons=["Use this folder", "Choose another", "Cancel"],
        default_button=1,
    )
    if use_default == "Cancel":
        return 0
    if use_default == "Choose another":
        try:
            output_folder = choose_folder()
        except OsascriptCancelled:
            return 0

    notify("Aphogato Bridge", "Copying photos…")

    def on_progress(current, total, filename):
        if total and current % max(1, total // 5) == 0:
            notify("Copying…", "{0} ({1}/{2})".format(filename, current, total))

    try:
        result = copy_selected_files(
            source_folder,
            filenames,
            file_type,
            output_folder,
            on_progress=on_progress,
        )
    except Exception as err:
        alert("Copy failed:\n\n{0}".format(err))
        return 1

    copied = result.get("copied") or []
    missing = result.get("not_found") or []
    out_path = str(result.get("output_folder") or output_folder)

    summary = "{0} photo{1} copied to:\n\n{2}".format(
        len(copied),
        "" if len(copied) == 1 else "s",
        out_path,
    )
    if missing:
        summary += "\n\n{0} not found:\n{1}".format(
            len(missing), _preview_names(missing, 12)
        )

    action = alert(
        summary,
        buttons=["Open folder", "Done"],
        default_button=1,
    )
    if action == "Open folder":
        try:
            open_folder(out_path)
        except Exception as err:
            alert("Copied, but could not open folder:\n\n{0}".format(err))

    write_log("Copy complete: {0} copied, {1} missing".format(len(copied), len(missing)))
    return 0
