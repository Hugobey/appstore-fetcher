"""Optional Clearout instant-verify client.

Search does not call this. The CLI uses it only with --clearout and
CLEAROUT_API_TOKEN. Instant verify spends Clearout credits and is rate limited,
so it is a one-address debug tool, not the search filter.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

INSTANT_URL = "https://api.clearout.io/v2/email_verify/instant"


def interpret(payload: dict) -> str | None:
    """Return reject, accept, or None when the payload should not override a local keep."""
    data = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(data, dict):
        return None
    if str(data.get("disposable") or "").lower() == "yes":
        return "reject"
    safe = str(data.get("safe_to_send") or "").lower()
    if safe == "no":
        return "reject"
    if safe == "yes":
        return "accept"
    return None


def verify(address: str, token: str | None = None, *, timeout: float = 20.0) -> dict:
    secret = (token if token is not None else os.environ.get("CLEAROUT_API_TOKEN", "")).strip()
    if not secret:
        raise RuntimeError("Set CLEAROUT_API_TOKEN to use Clearout.")
    body = json.dumps({"email": address, "timeout": int(timeout * 1000)}).encode("utf-8")
    header = secret if secret.lower().startswith("bearer ") else f"Bearer {secret}"
    request = urllib.request.Request(
        INSTANT_URL,
        data=body,
        headers={"Authorization": header, "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout + 2) as response:
            raw = response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:300]
        raise RuntimeError(f"Clearout returned HTTP {exc.code}. {detail}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Clearout could not be reached. {exc.reason}") from exc
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise RuntimeError("Clearout returned a response that was not JSON.") from exc
    if not isinstance(payload, dict):
        raise RuntimeError("Clearout returned an unexpected response.")
    return payload
