"""Ask the Clearout disposable checker page, through a local Chrome window.

The page is https://clearout.io/disposable-email-checker. Puppeteer types the
address and reads the result. The Clearout API is not called from this code.
"""

from __future__ import annotations

import atexit
import json
import os
import shutil
import subprocess
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE_SCRIPT = ROOT / "page.mjs"
_LOCK = threading.Lock()
_WORKER: subprocess.Popen[str] | None = None
_LIMITED = False
_ERR: list[str] = []
_PROGRESS = None


def chrome_path() -> str:
    chosen = os.environ.get("CHROME_PATH", "").strip()
    if chosen:
        return chosen
    for candidate in (
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
        shutil.which("google-chrome") or "",
        shutil.which("chromium") or "",
        shutil.which("chromium-browser") or "",
    ):
        if candidate and Path(candidate).exists():
            return candidate
    raise RuntimeError("Install Google Chrome or set CHROME_PATH to use the Clearout page.")


def ask_page(address: str, progress=None) -> str:
    """Return yes, no, or limit. A page failure raises RuntimeError."""
    global _LIMITED, _PROGRESS
    with _LOCK:
        _PROGRESS = progress
        if progress is not None:
            progress("Opening Clearout's disposable checker in Chrome.")
        if _LIMITED:
            return "limit"
        worker = _worker()
        assert worker.stdin is not None and worker.stdout is not None
        worker.stdin.write(json.dumps({"email": address}) + "\n")
        worker.stdin.flush()
        line = worker.stdout.readline()
        if not line:
            detail = "".join(_ERR)[-500:].strip()
            raise RuntimeError(detail or "The Clearout page checker stopped.")
        payload = json.loads(line)
    status = str(payload.get("status") or "")
    if status == "limit":
        with _LOCK:
            _LIMITED = True
        return "limit"
    if status == "ok":
        disposable = str(payload.get("disposable") or "").lower()
        if disposable in {"yes", "no"}:
            return disposable
    detail = str(payload.get("detail") or "").strip()
    raise RuntimeError(detail or "The Clearout page did not return a disposable result.")


def _worker() -> subprocess.Popen[str]:
    global _WORKER
    if _WORKER is not None and _WORKER.poll() is None:
        return _WORKER
    if shutil.which("node") is None:
        raise RuntimeError("Install Node.js, then run npm install in email-checker.")
    if not (ROOT / "node_modules" / "puppeteer-core").exists():
        raise RuntimeError("Run npm install in email-checker before checking the Clearout page.")
    env = os.environ.copy()
    env["CHROME_PATH"] = chrome_path()
    env.setdefault("EMAIL_CHECKER_HEADLESS", "1")
    _ERR.clear()
    _WORKER = subprocess.Popen(
        ["node", str(PAGE_SCRIPT)],
        cwd=ROOT,
        env=env,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
    )
    if _WORKER.stderr is not None:
        threading.Thread(target=_drain, args=(_WORKER.stderr,), daemon=True).start()
    return _WORKER


def _drain(pipe) -> None:
    for line in pipe:
        if line.startswith("STATUS "):
            callback = _PROGRESS
            if callback is not None:
                callback(line[7:].strip())
            continue
        _ERR.append(line)
        del _ERR[:-20]


def _close() -> None:
    global _WORKER
    worker = _WORKER
    if worker is not None and worker.poll() is None:
        worker.kill()
    _WORKER = None


atexit.register(_close)
