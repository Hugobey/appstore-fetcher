"""Decide whether an address is usable on a prospect list.

A search should drop addresses that are malformed, disposable, or hosted on a
domain that does not accept mail. A DNS timeout is not proof the address is
bad, so that address stays. Documentation domains (.example, .test, .invalid,
.localhost) stay as well, so sample runs do not need a public mailbox.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from email_checker.disposable import is_disposable
from email_checker.dns_lookup import lookup_mail

_EMAIL = re.compile(r"^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$")
_RESERVED_TLDS = frozenset({"example", "invalid", "test", "localhost"})
_REJECT_DNS = frozenset({"nxdomain", "no_mail", "null_mx"})


@dataclass(frozen=True)
class EmailCheck:
    address: str
    ok: bool
    reason: str
    detail: str = ""


def check_address(
    value: str,
    *,
    lookup=None,
    domains: frozenset[str] | None = None,
) -> EmailCheck:
    """Return ok=False when the address should leave the final list."""
    address = (value or "").strip().lower()
    if not _syntax_ok(address):
        return EmailCheck(address, False, "syntax", "The address is not a usable email.")
    domain = address.rsplit("@", 1)[1]
    tld = domain.rsplit(".", 1)[-1]
    if tld in _RESERVED_TLDS:
        return EmailCheck(address, True, "reserved", "Documentation domain. Kept for sample data.")
    if is_disposable(domain, domains):
        return EmailCheck(address, False, "disposable", "The domain is a disposable mailbox provider.")
    status = (lookup or lookup_mail)(domain)
    if status in {"mx", "a"}:
        return EmailCheck(address, True, status, "The domain accepts mail.")
    if status == "unknown":
        return EmailCheck(address, True, "dns_unchecked", "DNS did not answer. The address was kept.")
    if status in _REJECT_DNS:
        return EmailCheck(address, False, status, "The domain does not accept mail.")
    return EmailCheck(address, False, "no_mail", "The domain does not accept mail.")


def _syntax_ok(address: str) -> bool:
    if not address or len(address) > 254 or address.count("@") != 1:
        return False
    if not _EMAIL.fullmatch(address):
        return False
    local, domain = address.split("@", 1)
    if len(local) > 64 or local.startswith(".") or local.endswith(".") or ".." in local:
        return False
    if ".." in domain or domain.startswith(".") or domain.endswith("."):
        return False
    labels = domain.split(".")
    if any(not label or len(label) > 63 or label.startswith("-") or label.endswith("-") for label in labels):
        return False
    tld = labels[-1]
    if not tld.isalpha():
        return False
    try:
        domain.encode("idna")
    except UnicodeError:
        return False
    return True
