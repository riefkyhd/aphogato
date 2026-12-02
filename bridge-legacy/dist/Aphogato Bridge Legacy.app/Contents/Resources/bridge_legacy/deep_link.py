"""Parse aphogato:// deep links (same format as the Tauri Bridge)."""

from __future__ import annotations

from typing import Dict, Optional
from urllib.parse import parse_qs, urlparse


def parse_deep_link(url):
    # type: (str) -> Dict[str, Optional[str]]
    if not url or not url.strip():
        return {"project_id": None, "token": None, "host": None}

    normalized = url.strip()
    if normalized.lower().startswith("aphogato:"):
        normalized = "http:" + normalized[9:]

    parsed = urlparse(normalized)
    query = parse_qs(parsed.query)

    def first(key):
        values = query.get(key)
        if not values:
            return None
        return values[0]

    return {
        "project_id": first("project_id"),
        "token": first("token"),
        "host": first("host"),
    }
