"""Open the signed-in Proton Mail window when Bridge is not configured."""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import time
from pathlib import Path

_CHECKER = Path(__file__).resolve().parents[1]
_SESSION = _CHECKER / ".proton-session"
_PORT = _SESSION / "port"
_CHROME = (
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
)


def chrome_path() -> str | None:
    for candidate in _CHROME:
        if os.path.isfile(candidate) and os.access(candidate, os.X_OK):
            return candidate
    return None


def check_address(address: str, token: str, wait: float) -> str:
    """Return ok, reject, signin, signin_rejected, signin_challenge, or unknown."""
    payload = _request({"op": "check", "address": address, "token": token, "wait": wait}, timeout=wait + 90)
    return _status(payload)


def sign_in() -> str:
    """Sign in with the saved Proton login. Return inbox, login, rejected, or challenge."""
    payload = _request({"op": "login"}, timeout=70)
    if payload.get("error"):
        raise RuntimeError(payload["error"])
    step = str(payload.get("step") or "login")
    if step in {"inbox", "login", "rejected", "challenge"}:
        return step
    return "login"


def _status(payload: dict) -> str:
    if payload.get("error") and payload.get("status") != "signin":
        raise RuntimeError(payload["error"])
    status = str(payload.get("status") or "unknown")
    if status == "signin":
        step = str(payload.get("step") or "")
        if step == "rejected":
            return "signin_rejected"
        if step == "challenge":
            return "signin_challenge"
        return "signin"
    if status in {"ok", "reject", "unknown"}:
        return status
    return "unknown"


def clear_messages(token: str) -> int:
    if not token or chrome_path() is None:
        return 0
    payload = _request({"op": "clear", "token": token}, timeout=40)
    return int(payload.get("removed") or 0)


def _request(payload: dict, *, timeout: float) -> dict:
    port = _ensure_server()
    with socket.create_connection(("127.0.0.1", port), timeout=min(10, timeout)) as sock:
        sock.settimeout(timeout)
        sock.sendall(json.dumps(payload).encode("utf-8") + b"\n")
        data = b""
        while b"\n" not in data:
            chunk = sock.recv(65536)
            if not chunk:
                break
            data += chunk
    if not data:
        raise RuntimeError("Proton Mail closed before it answered.")
    return json.loads(data.split(b"\n", 1)[0].decode("utf-8"))


def _ensure_server() -> int:
    chrome = chrome_path()
    if chrome is None:
        raise RuntimeError("Google Chrome is not installed.")
    node = shutil.which("node")
    if node is None:
        raise RuntimeError("Node.js is not installed.")
    port = _live_port()
    if port:
        return port
    _SESSION.mkdir(mode=0o700, exist_ok=True)
    if _PORT.exists():
        _PORT.unlink()
    log = open(_SESSION / "server.log", "ab")
    subprocess.Popen(
        [node, str(_CHECKER / "proton.mjs"), str(_SESSION), chrome],
        cwd=str(_CHECKER),
        stdin=subprocess.DEVNULL,
        stdout=log,
        stderr=log,
        start_new_session=True,
    )
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        port = _live_port()
        if port:
            return port
        time.sleep(0.2)
    raise RuntimeError("Proton Mail did not open.")


def _live_port() -> int | None:
    if not _PORT.is_file():
        return None
    try:
        port = int(_PORT.read_text(encoding="utf-8").strip())
    except ValueError:
        return None
    try:
        sock = socket.create_connection(("127.0.0.1", port), timeout=0.3)
    except OSError:
        return None
    sock.close()
    return port
