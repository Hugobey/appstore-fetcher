"""Command line for checking one or more addresses."""

from __future__ import annotations

import json
import sys

from email_checker.clearout import interpret, verify
from email_checker.verify import EmailCheck, check_address

USAGE = """Usage: check [--json] [--clearout] address [address ...]

Check each address locally: syntax, disposable domain, and mail DNS.
--clearout also asks Clearout instant verify when CLEAROUT_API_TOKEN is set.
A search run does not call Clearout.
"""


def main(argv: list[str] | None = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    as_json = False
    use_clearout = False
    addresses: list[str] = []
    for arg in args:
        if arg == "--json":
            as_json = True
        elif arg == "--clearout":
            use_clearout = True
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
    rows = [_row(address, use_clearout) for address in addresses]
    if as_json:
        print(json.dumps(rows, indent=2))
    else:
        for row in rows:
            print(f"{row['address']}\t{row['verdict']}\t{row['reason']}\t{row['detail']}")
    return 0 if all(row["ok"] for row in rows) else 1


def _row(address: str, use_clearout: bool) -> dict:
    result = check_address(address)
    if use_clearout and result.ok and result.reason != "reserved":
        result = _with_clearout(result)
    return {
        "address": result.address or address,
        "ok": result.ok,
        "verdict": "keep" if result.ok else "drop",
        "reason": result.reason,
        "detail": result.detail,
    }


def _with_clearout(result: EmailCheck) -> EmailCheck:
    try:
        payload = verify(result.address)
    except RuntimeError as exc:
        return EmailCheck(result.address, result.ok, result.reason, f"{result.detail} Clearout: {exc}")
    decision = interpret(payload)
    if decision == "reject":
        return EmailCheck(result.address, False, "clearout", "Clearout says this address is not safe to send.")
    if decision == "accept":
        return EmailCheck(result.address, True, "clearout", "Clearout says this address is safe to send.")
    return result
