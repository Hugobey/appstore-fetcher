"""Command line for checking whether addresses can receive mail."""

from __future__ import annotations

import inspect
import json
import re
import select
import sys
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from email_checker.ui import Loader, ask_prompt, color_on, header, paint, report_lines, MIST
from email_checker.verify import check_address

_SPLIT = re.compile(r"[\s,;]+")
_WORKERS = 4
_DOMAIN_GUARD = threading.Lock()
_DOMAIN_LOCKS: dict[str, threading.Lock] = {}

USAGE = """Usage: check-email [--json] [address or file ...]

Asks for an address, then checks syntax, DNS, and the recipient's mail server.
Several addresses can be separated by spaces, commas, or new lines.
A file is read as a list. A pipe is read the same way.
The mail check uses SMTP and does not send a message.
--json prints one JSON object, or a list when several addresses are given.
Set EMAIL_CHECKER_SMTP_DEBUG=1 to print SMTP replies.
"""


def main(
    argv: list[str] | None = None,
    *,
    input_fn=None,
    isatty: bool | None = None,
    check=None,
    show_status: bool | None = None,
    read_stdin=None,
) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    as_json = False
    raw_args: list[str] = []
    for arg in args:
        if arg == "--json":
            as_json = True
        elif arg in {"-h", "--help"}:
            print(USAGE.strip())
            return 0
        elif arg.startswith("-"):
            print(f"Unknown option {arg}.", file=sys.stderr)
            return 2
        else:
            raw_args.append(arg.strip())
    interactive = sys.stdin.isatty() and sys.stdout.isatty() if isatty is None else isatty
    colored = color_on(interactive) and not as_json
    try:
        addresses = _addresses_from_args(raw_args)
    except OSError as exc:
        print(str(exc), file=sys.stderr)
        return 2
    if not addresses and raw_args:
        print("Enter an email address.", file=sys.stderr)
        return 2
    if not addresses:
        if not interactive:
            if read_stdin is not None or (isatty is None and not sys.stdin.isatty()):
                source = read_stdin if read_stdin is not None else sys.stdin.read
                addresses = _addresses_in(source())
            if not addresses:
                print(USAGE.strip(), file=sys.stderr)
                return 2
        else:
            if not as_json:
                print(header(colored))
                print()
            typed = (input_fn or input)(ask_prompt(colored))
            extra = "" if input_fn is not None else _pending_lines()
            addresses = _addresses_in(f"{typed}\n{extra}")
            if not addresses:
                print("Enter an email address.", file=sys.stderr)
                return 2
    elif interactive and not as_json:
        print(header(colored))
        print()
    checker = check or check_address
    status_on = (interactive and not as_json) if show_status is None else show_status
    rows = []
    exit_code = 0
    try:
        if len(addresses) == 1:
            results = [_check(checker, addresses[0], status_on)]
        else:
            if status_on:
                print(paint(f"Checking {len(addresses)} addresses.", MIST, colored))
                print()
            results = _check_together(
                checker,
                addresses,
                None if as_json else lambda result: _print_report(result, colored),
            )
    except KeyboardInterrupt:
        print("\nStopped.")
        return 130
    for result in results:
        row = _row(result)
        rows.append(row)
        if row["result"] == "INVALID" or (not row["result"] and not row["ok"]):
            exit_code = 1
        if not as_json and len(addresses) == 1:
            _print_report(result, colored)
    if not as_json and len(rows) > 1:
        invalid = sum(1 for row in rows if row["result"] == "INVALID" or (not row["result"] and not row["ok"]))
        summary = f"Checked {len(rows)} addresses."
        if invalid:
            summary = f"{summary} {invalid} invalid."
        print(paint(summary, MIST, colored))
        print()
    if as_json:
        payload = rows[0] if len(rows) == 1 else rows
        print(json.dumps(payload, indent=2))
    return exit_code


def _addresses_from_args(args: list[str]) -> list[str]:
    found: list[str] = []
    seen: set[str] = set()
    for arg in args:
        path = Path(arg)
        if "@" not in arg and path.is_file():
            try:
                text = path.read_text()
            except OSError as exc:
                raise OSError(f"Could not read {arg}.") from exc
        else:
            text = arg
        _collect(found, seen, text)
    return found


def _addresses_in(text: str) -> list[str]:
    found: list[str] = []
    _collect(found, set(), text)
    return found


def _collect(found: list[str], seen: set[str], text: str) -> None:
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        for part in _SPLIT.split(stripped):
            address = part.strip().strip("<>\"'")
            if not address or address.startswith("#"):
                continue
            key = address.lower()
            if key in seen:
                continue
            seen.add(key)
            found.append(address)


def _pending_lines() -> str:
    """Read lines already pasted after the first answer, without waiting."""
    lines = []
    while True:
        ready, _, _ = select.select([sys.stdin], [], [], 0)
        if not ready:
            return "".join(lines)
        line = sys.stdin.readline()
        if not line:
            return "".join(lines)
        lines.append(line)


def _print_report(result, colored: bool) -> None:
    print("\n".join(report_lines(result, colored=colored)))
    print()


def _check_together(checker, addresses: list[str], on_result=None):
    """Check different domains at the same time. Print each report as it finishes."""
    results = [None] * len(addresses)
    workers = min(_WORKERS, len(addresses))
    pool = ThreadPoolExecutor(max_workers=workers)
    try:
        futures = {
            pool.submit(_check_domain, checker, address): index
            for index, address in enumerate(addresses)
        }
        for future in as_completed(futures):
            result = future.result()
            results[futures[future]] = result
            if on_result is not None:
                on_result(result)
    except KeyboardInterrupt:
        pool.shutdown(wait=False, cancel_futures=True)
        raise
    else:
        pool.shutdown(wait=True)
    return results


def _check_domain(checker, address: str):
    domain = address.rsplit("@", 1)[-1].lower() if "@" in address else address.lower()
    with _DOMAIN_GUARD:
        lock = _DOMAIN_LOCKS.setdefault(domain, threading.Lock())
    with lock:
        return _check(checker, address, False)


def _check(checker, address: str, status_on: bool):
    loader = Loader("Checking the address.", enabled=status_on)

    def progress(message: str) -> None:
        loader.update(message)

    with loader:
        if _accepts_progress(checker):
            return checker(address, progress=progress)
        return checker(address)


def _accepts_progress(checker) -> bool:
    try:
        signature = inspect.signature(checker)
    except (TypeError, ValueError):
        return False
    if any(param.kind is inspect.Parameter.VAR_KEYWORD for param in signature.parameters.values()):
        return True
    return "progress" in signature.parameters


def _row(result) -> dict:
    label = result.result or ("INVALID" if not result.ok else "UNKNOWN")
    return {
        "address": result.address,
        "ok": result.ok,
        "verdict": "keep" if result.ok else "drop",
        "result": label,
        "reason": result.reason,
        "detail": result.detail,
        "steps": [
            {"mark": mark, "name": name, "value": value}
            for mark, name, value in (result.steps or ())
        ],
    }
