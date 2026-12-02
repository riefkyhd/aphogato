"""Copy selected photos from a local source folder (matches Tauri Bridge logic)."""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
from typing import Callable, Dict, List, Optional

RAW_EXTENSIONS = frozenset(["arw", "cr2", "cr3", "nef", "orf", "rw2", "dng"])
JPEG_EXTENSIONS = frozenset(["jpg", "jpeg"])


def basename_without_extension(name):
    # type: (str) -> str
    base = os.path.basename(name.strip())
    stem, _ext = os.path.splitext(base)
    return stem.lower()


def parse_txt_file(path):
    # type: (str) -> List[str]
    with open(path, "r", encoding="utf-8", errors="replace") as handle:
        content = handle.read()

    basenames = []  # type: List[str]
    for line in content.splitlines():
        trimmed = line.strip()
        if not trimmed or trimmed.startswith("#"):
            continue
        base = basename_without_extension(trimmed)
        if base:
            basenames.append(base)
    return basenames


def _matches_file_type(ext, file_type):
    # type: (str, str) -> bool
    ext = ext.lower()
    if file_type == "raw":
        return ext in RAW_EXTENSIONS
    if file_type == "jpeg":
        return ext in JPEG_EXTENSIONS
    if file_type == "both":
        return ext in RAW_EXTENSIONS or ext in JPEG_EXTENSIONS
    return False


def build_source_index(folder):
    # type: (str) -> Dict[str, List[str]]
    index = {}  # type: Dict[str, List[str]]
    for entry in os.listdir(folder):
        path = os.path.join(folder, entry)
        if not os.path.isfile(path):
            continue
        base = basename_without_extension(entry)
        index.setdefault(base, []).append(path)
    return index


def get_default_output_folder(source_folder):
    # type: (str) -> str
    return os.path.join(source_folder, "to-edit")


def copy_selected_files(
    source_folder,
    selected_basenames,
    file_type,
    output_folder,
    on_progress=None,
):
    # type: (str, List[str], str, str, Optional[Callable[[int, int, str], None]]) -> Dict[str, object]
    if not selected_basenames:
        raise ValueError("No photos in selection")

    if file_type not in ("raw", "jpeg", "both"):
        raise ValueError("Invalid file type: {0}".format(file_type))

    if not os.path.isdir(source_folder):
        raise ValueError("Source folder does not exist")

    os.makedirs(output_folder, exist_ok=True)
    index = build_source_index(source_folder)

    total_files = 0
    for basename in selected_basenames:
        paths = index.get(basename.lower(), [])
        for path in paths:
            ext = os.path.splitext(path)[1].lstrip(".").lower()
            if _matches_file_type(ext, file_type):
                total_files += 1

    copied = []  # type: List[str]
    not_found = []  # type: List[str]
    progress_index = 0

    for basename in selected_basenames:
        key = basename.lower()
        paths = index.get(key, [])
        if not paths:
            not_found.append(basename)
            continue

        matching = []
        for path in paths:
            ext = os.path.splitext(path)[1].lstrip(".").lower()
            if _matches_file_type(ext, file_type):
                matching.append(path)

        if not matching:
            not_found.append(basename)
            continue

        for src in matching:
            name = os.path.basename(src)
            dest = os.path.join(output_folder, name)
            progress_index += 1
            if on_progress:
                on_progress(progress_index, max(total_files, progress_index), name)
            shutil.copy2(src, dest)
            copied.append(name)

    return {
        "copied": copied,
        "not_found": not_found,
        "output_folder": output_folder,
        "total_requested": len(selected_basenames),
    }


def open_folder(path):
    # type: (str) -> None
    if not os.path.isdir(path):
        raise ValueError("Folder does not exist: {0}".format(path))
    if sys.platform == "darwin":
        subprocess.Popen(["open", path])
    else:
        subprocess.Popen(["xdg-open", path])
