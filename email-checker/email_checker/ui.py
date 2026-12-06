"""Terminal presentation for the email checker.

Colors follow the MobileGems mark: ice, paper, and mist. A pipe gets plain text.
"""

from __future__ import annotations

import os
import sys
import threading

ICE = (155, 184, 201)
MIST = (163, 158, 150)
PAPER = (236, 234, 230)
KEEP = (125, 168, 146)
DROP = (196, 122, 92)

_FRAMES = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"


def color_on(isatty: bool) -> bool:
    if not isatty:
        return False
    if os.environ.get("NO_COLOR", "").strip():
        return False
    return True


def paint(text: str, rgb: tuple[int, int, int], enabled: bool) -> str:
    if not enabled or not text:
        return text
    red, green, blue = rgb
    return f"\033[38;2;{red};{green};{blue}m{text}\033[0m"


def header(colored: bool) -> str:
    return f"{paint('◈', ICE, colored)} {paint('Email checker', PAPER, colored)}"


def ask_prompt(colored: bool) -> str:
    return f"{paint('◈', ICE, colored)} What's the email address to check? "


class Loader:
    """A one-line status that explains the step currently running."""

    def __init__(self, message: str, *, enabled: bool) -> None:
        self.message = message
        self.enabled = enabled
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def update(self, message: str) -> None:
        text = (message or "").strip()
        if text:
            self.message = text

    def __enter__(self) -> "Loader":
        if not self.enabled:
            return self
        self._paint(0)
        self._thread = threading.Thread(target=self._spin, daemon=True)
        self._thread.start()
        return self

    def __exit__(self, *exc: object) -> bool:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=1)
        if self.enabled:
            sys.stdout.write("\r\x1b[2K")
            sys.stdout.flush()
        return False

    def _paint(self, index: int) -> None:
        frame = paint(_FRAMES[index % len(_FRAMES)], ICE, True)
        sys.stdout.write(f"\r\x1b[2K{frame} {self.message}")
        sys.stdout.flush()

    def _spin(self) -> None:
        index = 1
        while not self._stop.wait(0.08):
            self._paint(index)
            index += 1


def verdict_lines(result, *, colored: bool) -> list[str]:
    word, label = _labels(result)
    tone = KEEP if result.ok else DROP
    lines = [
        paint(result.address, PAPER, colored),
        paint(f"{word} · {label}", tone, colored),
    ]
    if result.detail:
        lines.append(paint(result.detail, MIST, colored))
    return lines


def _labels(result) -> tuple[str, str]:
    reason = result.reason
    if reason == "syntax":
        return "Dropped", "not an email"
    if reason == "disposable":
        return "Dropped", "disposable"
    if reason in {"nxdomain", "no_mail", "null_mx"}:
        return "Dropped", "no mail server"
    if reason == "reserved":
        return "Kept", "sample address"
    if reason in {"mx", "a"}:
        return "Kept", "accepts mail"
    if reason == "dns_unchecked":
        return "Kept", "DNS did not answer"
    if reason == "proton":
        return "Kept", "no invalid reply"
    if reason == "proton_unchecked":
        return "Kept", "could not check"
    if reason == "proton_unconfigured":
        return "Kept", "Proton is not connected"
    if reason == "proton_signin":
        return "Kept", "sign in to Proton"
    if reason == "proton_reject":
        return "Dropped", "no mailbox"
    if result.ok:
        return "Kept", reason or "kept"
    return "Dropped", reason or "dropped"
