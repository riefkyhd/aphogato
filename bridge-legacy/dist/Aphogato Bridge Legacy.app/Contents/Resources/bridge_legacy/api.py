"""Fetch client selection from the aphogato Bridge API."""

from __future__ import annotations

import json
import ssl
from typing import Any, Dict
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def api_base_url(host):
    # type: (str) -> str
    trimmed = host.strip().rstrip("/")
    if trimmed.startswith("http://") or trimmed.startswith("https://"):
        return trimmed
    if trimmed.startswith("localhost") or trimmed.startswith("127.0.0.1"):
        return "http://{0}".format(trimmed)
    return "https://{0}".format(trimmed)


def fetch_project_selection(host, project_id, token, timeout=60):
    # type: (str, str, str, int) -> Dict[str, Any]
    base = api_base_url(host)
    query = urlencode({"project_id": project_id, "token": token})
    url = "{0}/api/bridge/selection?{1}".format(base, query)

    request = Request(url, headers={"Accept": "application/json"})
    context = ssl.create_default_context()

    try:
        with urlopen(request, timeout=timeout, context=context) as response:
            body = response.read().decode("utf-8")
    except HTTPError as err:
        message = err.read().decode("utf-8", errors="replace")
        try:
            payload = json.loads(message)
            if isinstance(payload, dict) and payload.get("error"):
                raise RuntimeError(str(payload["error"]))
        except (ValueError, TypeError):
            pass
        raise RuntimeError("Request failed ({0})".format(err.code))
    except URLError as err:
        raise RuntimeError("Network error: {0}".format(err.reason))

    try:
        data = json.loads(body)
    except ValueError as err:
        raise RuntimeError("Invalid response from server: {0}".format(err))

    if not isinstance(data, dict):
        raise RuntimeError("Invalid response from server")

    filenames = data.get("filenames") or []
    if not isinstance(filenames, list):
        filenames = []

    return {
        "project_name": data.get("project_name") or "Untitled project",
        "client_name": data.get("client_name") or "",
        "selected_count": data.get("selected_count") or len(filenames),
        "filenames": [str(name) for name in filenames],
    }
