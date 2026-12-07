"""Command line for checking whether one address can receive mail."""

from __future__ import annotations

import inspect
import json
import sys

from email_checker.ui import Loader, ask_prompt, color_on, header, report_lines
from email_checker.verify import check_address

USAGE = """Usage: check-email [--json] [address]

Asks for an address, then checks syntax, DNS, and the recipient's mail server.
The mail check uses SMTP and does not send a message.
--json prints one JSON object and skips the question when an address is given.
Set EMAIL_CHECKER_SMTP_DEBUG=1 to print SMTP replies.
"""


def main(
    argv: list[str] | None = None,
    *,
    input_fn=None,
    isatty: bool | None = None,
    check=None,
    show_status: bool | None = None,
) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    as_json = False
    addresses: list[str] = []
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
            addresses.append(arg.strip())
    interactive = sys.stdin.isatty() and sys.stdout.isatty() if isatty is None else isatty
    colored = color_on(interactive) and not as_json
    if not addresses:
        if not interactive:
            print(USAGE.strip(), file=sys.stderr)
            return 2
        if not as_json:
            print(header(colored))
            print()
        typed = (input_fn or input)(ask_prompt(colored)).strip()
        if not typed:
            print("Enter an email address.", file=sys.stderr)
            return 2
        addresses.append(typed)
    elif interactive and not as_json:
        print(header(colored))
        print()
    checker = check or check_address
    status_on = (interactive and not as_json) if show_status is None else show_status
    rows = []
    exit_code = 0
    try:
        for address in addresses:
            result = _check(checker, address, status_on)
            row = _row(result)
            rows.append(row)
            if row["result"] == "INVALID" or (not row["result"] and not row["ok"]):
                exit_code = 1
            if not as_json:
                print("\n".join(report_lines(result, colored=colored)))
                print()
    except KeyboardInterrupt:
        print("\nStopped.")
        return 130
    if as_json:
        payload = rows[0] if len(rows) == 1 else rows
        print(json.dumps(payload, indent=2))
    return exit_code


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
