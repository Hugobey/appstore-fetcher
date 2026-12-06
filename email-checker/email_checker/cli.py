"""Command line for checking one or more addresses on the Clearout page."""

from __future__ import annotations

import json
import os
import sys

from email_checker.verify import check_address

USAGE = """Usage: check [--json] [--show] address [address ...]

Check each address, then open https://clearout.io/disposable-email-checker
in Chrome and read whether the page calls it disposable.
--show leaves the Chrome window visible.
"""


def main(argv: list[str] | None = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    as_json = False
    addresses: list[str] = []
    for arg in args:
        if arg == "--json":
            as_json = True
        elif arg == "--show":
            os.environ["EMAIL_CHECKER_HEADLESS"] = "0"
        elif arg in {"-h", "--help"}:
            print(USAGE.strip())
            return 0
        elif arg.startswith("-"):
            print(f"Unknown option {arg}.", file=sys.stderr)
            return 2
        else:
            addresses.append(arg.strip())
    if not addresses:
        print(USAGE.strip(), file=sys.stderr)
        return 2
    os.environ["EMAIL_CHECKER_PAGE"] = "1"
    rows = [_row(check_address(address)) for address in addresses]
    if as_json:
        print(json.dumps(rows, indent=2))
    else:
        for row in rows:
            print(f"{row['address']}\t{row['verdict']}\t{row['reason']}\t{row['detail']}")
    return 0 if all(row["ok"] for row in rows) else 1


def _row(result) -> dict:
    return {
        "address": result.address,
        "ok": result.ok,
        "verdict": "keep" if result.ok else "drop",
        "reason": result.reason,
        "detail": result.detail,
    }
