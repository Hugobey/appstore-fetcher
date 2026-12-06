"""Disposable-domain list.

The bundled file is the public-domain blocklist from
https://github.com/disposable-email-domains/disposable-email-domains
(CC0 1.0). Well-known mailbox providers are never treated as disposable.
"""

from __future__ import annotations

import os
from pathlib import Path

_LIST_PATH = Path(__file__).with_name("disposable_domains.txt")
_NEVER_DISPOSABLE = frozenset({
    "aol.com",
    "fastmail.com",
    "gmail.com",
    "gmx.com",
    "gmx.net",
    "google.com",
    "googlemail.com",
    "hey.com",
    "hotmail.com",
    "icloud.com",
    "live.com",
    "mac.com",
    "me.com",
    "msn.com",
    "outlook.com",
    "pm.me",
    "proton.me",
    "protonmail.com",
    "yahoo.com",
    "yahoo.co.uk",
    "zoho.com",
})
_DOMAINS: frozenset[str] | None = None


def _read_domains(path: Path) -> set[str]:
    if not path.is_file():
        return set()
    found: set[str] = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        domain = line.strip().lower().strip(".")
        if not domain or domain.startswith("#") or "." not in domain:
            continue
        found.add(domain)
    return found


def disposable_domains() -> frozenset[str]:
    global _DOMAINS
    if _DOMAINS is None:
        found = _read_domains(_LIST_PATH)
        extra = os.environ.get("EMAIL_CHECKER_EXTRA_DOMAINS", "").strip()
        if extra:
            found.update(_read_domains(Path(extra)))
        _DOMAINS = frozenset(found)
    return _DOMAINS


def is_disposable(domain: str, domains: frozenset[str] | None = None) -> bool:
    """True when the domain or a parent domain is on the disposable list."""
    host = domain.lower().strip(".")
    blocked = disposable_domains() if domains is None else domains
    labels = [part for part in host.split(".") if part]
    if len(labels) < 2:
        return False
    for index in range(len(labels) - 1):
        suffix = ".".join(labels[index:])
        if suffix in _NEVER_DISPOSABLE:
            return False
        if suffix in blocked:
            return True
    return False
