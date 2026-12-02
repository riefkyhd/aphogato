"""Tkinter UI for Bridge Legacy (Python 3.7 / macOS Mojave)."""

from __future__ import annotations

import os
import threading
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from typing import Any, Callable, Dict, List, Optional

from bridge_legacy.api import fetch_project_selection
from bridge_legacy.copy_files import (
    copy_selected_files,
    get_default_output_folder,
    open_folder,
    parse_txt_file,
)
from bridge_legacy.deep_link import parse_deep_link


class BridgeApp(object):
    def __init__(self, root):
        # type: (tk.Tk) -> None
        self.root = root
        self.root.title("APHOGATO BRIDGE")
        self.root.resizable(False, False)
        self.root.geometry("640x560")

        self.basenames = []  # type: List[str]
        self.selection_label = ""
        self.source_folder = ""
        self.output_folder = ""
        self.output_custom = False
        self.file_type = tk.StringVar(value="raw")
        self.api_context = None  # type: Optional[Dict[str, str]]
        self.last_result = None  # type: Optional[Dict[str, Any]]

        self._container = ttk.Frame(root, padding=16)
        self._container.pack(fill=tk.BOTH, expand=True)

        self._form_frame = ttk.Frame(self._container)
        self._progress_frame = ttk.Frame(self._container)
        self._results_frame = ttk.Frame(self._container)

        self._build_form()
        self._build_progress()
        self._build_results()
        self.show_form()

    def _build_form(self):
        title = ttk.Label(self._form_frame, text="APHOGATO BRIDGE", font=("Helvetica", 16))
        title.pack(anchor=tk.W)

        subtitle = ttk.Label(
            self._form_frame,
            text="Copy client-selected photos from a local folder for Lightroom.",
            wraplength=580,
        )
        subtitle.pack(anchor=tk.W, pady=(4, 16))

        step1 = ttk.Label(self._form_frame, text="1. SELECTION", font=("Helvetica", 11, "bold"))
        step1.pack(anchor=tk.W)

        self._step1_panel = ttk.Frame(self._form_frame)
        self._step1_panel.pack(fill=tk.X, pady=(8, 16))

        self._selection_default = ttk.Label(
            self._step1_panel,
            text="Use Open in Bridge from the dashboard, or load a .txt export.",
            wraplength=560,
        )
        self._selection_default.pack(anchor=tk.W)

        btn_row = ttk.Frame(self._step1_panel)
        btn_row.pack(anchor=tk.W, pady=(8, 0))
        ttk.Button(btn_row, text="Load .txt file…", command=self._pick_txt).pack(side=tk.LEFT)

        self._selection_loaded = ttk.Frame(self._step1_panel)
        self._selection_title = ttk.Label(self._selection_loaded, text="", font=("Helvetica", 12))
        self._selection_title.pack(anchor=tk.W)
        self._selection_meta = ttk.Label(self._selection_loaded, text="")
        self._selection_meta.pack(anchor=tk.W, pady=(4, 0))
        self._selection_preview = ttk.Label(self._selection_loaded, text="", wraplength=560)
        self._selection_preview.pack(anchor=tk.W, pady=(4, 0))
        ttk.Button(self._selection_loaded, text="Clear selection", command=self._clear_selection).pack(
            anchor=tk.W, pady=(8, 0)
        )

        self._selection_loading = ttk.Label(self._step1_panel, text="Loading selection from aphogato…")
        self._selection_error = ttk.Frame(self._step1_panel)
        self._selection_error_msg = ttk.Label(self._selection_error, text="", wraplength=560, foreground="#c44")
        self._selection_error_msg.pack(anchor=tk.W)
        err_btns = ttk.Frame(self._selection_error)
        err_btns.pack(anchor=tk.W, pady=(8, 0))
        ttk.Button(err_btns, text="Retry", command=self._retry_api).pack(side=tk.LEFT, padx=(0, 8))
        ttk.Button(err_btns, text="Load .txt instead", command=self._clear_selection).pack(side=tk.LEFT)

        step2 = ttk.Label(self._form_frame, text="2. SOURCE FOLDER", font=("Helvetica", 11, "bold"))
        step2.pack(anchor=tk.W)

        source_row = ttk.Frame(self._form_frame)
        source_row.pack(fill=tk.X, pady=(8, 16))
        self._source_var = tk.StringVar()
        ttk.Entry(source_row, textvariable=self._source_var, width=58).pack(side=tk.LEFT, fill=tk.X, expand=True)
        ttk.Button(source_row, text="Browse…", command=self._pick_source).pack(side=tk.LEFT, padx=(8, 0))

        step3 = ttk.Label(self._form_frame, text="3. FILE TYPE", font=("Helvetica", 11, "bold"))
        step3.pack(anchor=tk.W)

        type_row = ttk.Frame(self._form_frame)
        type_row.pack(anchor=tk.W, pady=(8, 8))
        for label, value in [("RAW", "raw"), ("JPEG", "jpeg"), ("Both", "both")]:
            ttk.Radiobutton(type_row, text=label, value=value, variable=self.file_type).pack(
                side=tk.LEFT, padx=(0, 12)
            )

        step4 = ttk.Label(self._form_frame, text="4. OUTPUT", font=("Helvetica", 11, "bold"))
        step4.pack(anchor=tk.W)

        output_row = ttk.Frame(self._form_frame)
        output_row.pack(fill=tk.X, pady=(8, 4))
        self._output_var = tk.StringVar()
        ttk.Entry(output_row, textvariable=self._output_var, width=58).pack(
            side=tk.LEFT, fill=tk.X, expand=True
        )
        ttk.Button(output_row, text="Browse…", command=self._pick_output).pack(side=tk.LEFT, padx=(8, 0))
        self._output_helper = ttk.Label(
            self._form_frame, text="Default: [source folder]/to-edit/", foreground="#666"
        )
        self._output_helper.pack(anchor=tk.W, pady=(0, 16))

        self._copy_btn = ttk.Button(self._form_frame, text="COPY SELECTED PHOTOS", command=self._run_copy)
        self._copy_btn.pack(anchor=tk.W)
        self._update_copy_button()

    def _build_progress(self):
        ttk.Label(self._progress_frame, text="Copying photos…", font=("Helvetica", 14)).pack(anchor=tk.W)
        self._progress = ttk.Progressbar(self._progress_frame, length=560, mode="determinate")
        self._progress.pack(anchor=tk.W, pady=(16, 8))
        self._progress_status = ttk.Label(self._progress_frame, text="Preparing…")
        self._progress_status.pack(anchor=tk.W)

    def _build_results(self):
        ttk.Label(self._results_frame, text="Done", font=("Helvetica", 14)).pack(anchor=tk.W)
        self._results_copied = ttk.Label(self._results_frame, text="")
        self._results_copied.pack(anchor=tk.W, pady=(12, 4))
        self._results_missing = ttk.Label(self._results_frame, text="")
        self._results_missing.pack(anchor=tk.W)
        self._results_path = ttk.Label(self._results_frame, text="", wraplength=560)
        self._results_path.pack(anchor=tk.W, pady=(8, 16))

        btn_row = ttk.Frame(self._results_frame)
        btn_row.pack(anchor=tk.W)
        ttk.Button(btn_row, text="Open output folder", command=self._open_output).pack(side=tk.LEFT, padx=(0, 8))
        ttk.Button(btn_row, text="Start over", command=self._start_over).pack(side=tk.LEFT)

    def show_form(self):
        self._progress_frame.pack_forget()
        self._results_frame.pack_forget()
        self._form_frame.pack(fill=tk.BOTH, expand=True)

    def show_progress(self):
        self._form_frame.pack_forget()
        self._results_frame.pack_forget()
        self._progress_frame.pack(fill=tk.BOTH, expand=True)

    def show_results(self):
        self._form_frame.pack_forget()
        self._progress_frame.pack_forget()
        self._results_frame.pack(fill=tk.BOTH, expand=True)

    def _set_step1_default(self):
        self._selection_default.pack(anchor=tk.W)
        self._selection_loaded.pack_forget()
        self._selection_loading.pack_forget()
        self._selection_error.pack_forget()

    def _set_step1_loaded(self):
        self._selection_default.pack_forget()
        self._selection_loading.pack_forget()
        self._selection_error.pack_forget()
        self._selection_loaded.pack(anchor=tk.W)

    def _set_step1_loading(self):
        self._selection_default.pack_forget()
        self._selection_loaded.pack_forget()
        self._selection_error.pack_forget()
        self._selection_loading.pack(anchor=tk.W)

    def _set_step1_error(self, message):
        self._selection_error_msg.config(text=message)
        self._selection_default.pack_forget()
        self._selection_loaded.pack_forget()
        self._selection_loading.pack_forget()
        self._selection_error.pack(anchor=tk.W)

    def _update_copy_button(self):
        state = tk.NORMAL if self.basenames and self.source_folder else tk.DISABLED
        self._copy_btn.config(state=state)

    def _preview_text(self, names):
        # type: (List[str]) -> str
        preview = names[:5]
        lines = "\n".join(preview)
        if len(names) > 5:
            lines += "\n…"
        return lines

    def _apply_selection(self, project_name, client_name, count, filenames):
        self.basenames = filenames
        self.selection_label = project_name
        self.api_context = None
        self._selection_title.config(text=project_name)
        meta = client_name or "Client"
        self._selection_meta.config(
            text="{0} · {1} photo{2} selected".format(
                meta, count, "" if count == 1 else "s"
            )
        )
        self._selection_preview.config(text=self._preview_text(filenames))
        self._set_step1_loaded()
        self._update_copy_button()

    def _clear_selection(self):
        self.basenames = []
        self.selection_label = ""
        self.api_context = None
        self._set_step1_default()
        self._update_copy_button()

    def _pick_txt(self):
        path = filedialog.askopenfilename(
            title="Select selection file",
            filetypes=[("Text files", "*.txt"), ("All files", "*.*")],
        )
        if not path:
            return
        try:
            basenames = parse_txt_file(path)
            label = os.path.basename(path)
            self._apply_selection(label, "", len(basenames), basenames)
        except (IOError, OSError, ValueError) as err:
            messagebox.showerror("Selection file", str(err))

    def handle_deep_link(self, url):
        # type: (str) -> None
        parsed = parse_deep_link(url)
        project_id = parsed.get("project_id")
        token = parsed.get("token")
        host = parsed.get("host")
        if not project_id or not token or not host:
            messagebox.showerror("Deep link", "Invalid link — missing project_id, token, or host.")
            return

        self.api_context = {
            "project_id": project_id,
            "token": token,
            "host": host,
        }
        self._fetch_api()

    def _retry_api(self):
        if not self.api_context:
            self._clear_selection()
            return
        self._fetch_api()

    def _fetch_api(self):
        if not self.api_context:
            return
        self._set_step1_loading()
        ctx = dict(self.api_context)

        def worker():
            try:
                data = fetch_project_selection(ctx["host"], ctx["project_id"], ctx["token"])
                self.root.after(
                    0,
                    lambda: self._apply_selection(
                        data["project_name"],
                        data["client_name"],
                        int(data["selected_count"]),
                        data["filenames"],
                    ),
                )
            except Exception as err:
                message = str(err)
                self.root.after(0, lambda: self._set_step1_error(message))

        threading.Thread(target=worker, name="bridge-fetch", daemon=True).start()

    def _pick_source(self):
        folder = filedialog.askdirectory(title="Select source folder")
        if not folder:
            return
        self.source_folder = folder
        self._source_var.set(folder)
        if not self.output_custom:
            default = get_default_output_folder(folder)
            self._output_var.set("")
            self._output_helper.config(text="Default: {0}".format(default))
        self._update_copy_button()

    def _pick_output(self):
        folder = filedialog.askdirectory(title="Select output folder")
        if not folder:
            return
        self.output_folder = folder
        self.output_custom = True
        self._output_var.set(folder)
        self._output_helper.config(text="Using custom output folder")

    def _resolve_output(self):
        if self.output_custom and self.output_folder:
            return self.output_folder
        if self._output_var.get().strip():
            return self._output_var.get().strip()
        if not self.source_folder:
            raise ValueError("Source folder is required")
        return get_default_output_folder(self.source_folder)

    def _run_copy(self):
        if not self.basenames or not self.source_folder:
            return
        self.show_progress()
        self._progress["value"] = 0
        self._progress_status.config(text="Preparing…")

        basenames = list(self.basenames)
        source = self.source_folder
        file_type = self.file_type.get()

        def worker():
            try:
                output = self._resolve_output()

                def on_progress(current, total, filename):
                    pct = int((current / float(total)) * 100) if total else 0

                    def update():
                        self._progress["value"] = pct
                        self._progress_status.config(
                            text="Copying {0}… ({1} of {2})".format(filename, current, total)
                        )

                    self.root.after(0, update)

                result = copy_selected_files(
                    source, basenames, file_type, output, on_progress=on_progress
                )
                self.root.after(0, lambda: self._show_results(result))
            except Exception as err:
                message = str(err)

                def show_err():
                    self.show_form()
                    messagebox.showerror("Copy failed", message)

                self.root.after(0, show_err)

        threading.Thread(target=worker, name="bridge-copy", daemon=True).start()

    def _show_results(self, result):
        self.last_result = result
        copied = result.get("copied") or []
        missing = result.get("not_found") or []
        self._results_copied.config(
            text="{0} photo{1} copied".format(len(copied), "" if len(copied) == 1 else "s")
        )
        if missing:
            self._results_missing.config(
                text="{0} photo{1} not found".format(len(missing), "" if len(missing) == 1 else "s")
            )
        else:
            self._results_missing.config(text="")
        self._results_path.config(text=str(result.get("output_folder") or ""))
        self.show_results()
        output = result.get("output_folder")
        if output:
            self.root.after(500, lambda: open_folder(str(output)))

    def _open_output(self):
        if not self.last_result:
            return
        path = self.last_result.get("output_folder")
        if not path:
            return
        try:
            open_folder(str(path))
        except (IOError, OSError, ValueError) as err:
            messagebox.showerror("Open folder", str(err))

    def _start_over(self):
        self._clear_selection()
        self.source_folder = ""
        self.output_folder = ""
        self.output_custom = False
        self.last_result = None
        self._source_var.set("")
        self._output_var.set("")
        self._output_helper.config(text="Default: [source folder]/to-edit/")
        self.file_type.set("raw")
        self.show_form()
        self._update_copy_button()


def run_app(on_ready=None):
    # type: (Optional[Callable[[BridgeApp], None]]) -> None
    root = tk.Tk()
    # Mojave: use bundled aqua theme when available
    try:
        style = ttk.Style()
        if "aqua" in style.theme_names():
            style.theme_use("aqua")
    except tk.TclError:
        pass

    app = BridgeApp(root)
    if on_ready:
        on_ready(app)

    root.lift()
    root.attributes("-topmost", True)
    root.after(200, lambda: root.attributes("-topmost", False))
    root.deiconify()
    root.update_idletasks()
    root.mainloop()
