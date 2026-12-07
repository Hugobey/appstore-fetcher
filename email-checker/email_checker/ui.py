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


UNKNOWN = (196, 164, 92)
_MARKS = {"ok": "✓", "bad": "✗", "unknown": "?"}
_TONES = {"ok": KEEP, "bad": DROP, "unknown": UNKNOWN}
_RESULTS = {"VALID": KEEP, "INVALID": DROP, "CATCH-ALL": UNKNOWN, "UNKNOWN": UNKNOWN}


def report_lines(result, *, colored: bool) -> list[str]:
    """The check report. One line per step, then the classification."""
    lines = [paint(f"EMAIL: {result.address}", PAPER, colored), ""]
    for mark, name, value in getattr(result, "steps", ()) or ():
        symbol = _MARKS.get(mark, "?")
        lines.append(paint(f"[{symbol}] {name}: {value}", _TONES.get(mark, MIST), colored))
    lines.append("")
    label = result.result or ("INVALID" if not result.ok else "UNKNOWN")
    lines.append(paint(f"RESULT: {label}", _RESULTS.get(label, MIST), colored))
    if label != "VALID" and result.detail:
        lines.append(paint(f"REASON: {result.detail}", MIST, colored))
    note = getattr(result, "note", "")
    if note:
        lines.append(paint(f"NOTE: {note}", MIST, colored))
    return lines


def verdict_lines(result, *, colored: bool) -> list[str]:
    return report_lines(result, colored=colored)
