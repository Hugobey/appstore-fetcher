"""Decide whether an address is usable on a prospect list.

A search drops addresses that are malformed, disposable, or hosted on a domain
that does not accept mail. Disposable addresses the local list does not already
know are checked on https://clearout.io/disposable-email-checker in Chrome.
A DNS timeout is not proof the address is bad, so that address stays.
Documentation domains (.example, .test, .invalid, .localhost) stay as well.
"""

from __future__ import annotations

import os
import re
import sys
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


def use_page() -> bool:
    """The search and the CLI open the Clearout page. Unit tests do not."""
    flag = os.environ.get("EMAIL_CHECKER_PAGE", "").strip()
    if flag == "0":
        return False
    if flag == "1":
        return True
    return "unittest" not in sys.modules


def check_address(
    value: str,
    *,
    lookup=None,
    domains: frozenset[str] | None = None,
    page=None,
    progress=None,
) -> EmailCheck:
    """Return ok=False when the address should leave the final list."""
    address = (value or "").strip().lower()
    _tell(progress, "Checking the address format.")
    if not _syntax_ok(address):
        return EmailCheck(address, False, "syntax", "The address is not a usable email.")
    domain = address.rsplit("@", 1)[1]
    tld = domain.rsplit(".", 1)[-1]
    if tld in _RESERVED_TLDS:
        return EmailCheck(address, True, "reserved", "Documentation domain. Kept for sample data.")
    _tell(progress, "Checking the disposable-domain list.")
    if is_disposable(domain, domains):
        return EmailCheck(address, False, "disposable", "The domain is a disposable mailbox provider.")
    _tell(progress, "Checking whether the domain accepts mail.")
    status = (lookup or lookup_mail)(domain)
    local = _from_dns(address, status)
    if not local.ok:
        return local
    _tell(progress, "Opening Clearout's disposable checker in Chrome.")
    verdict, problem = _page_verdict(address, page, progress)
    if verdict == "yes":
        return EmailCheck(address, False, "disposable", "Clearout's disposable email checker says this address is disposable.")
    if verdict == "no":
        return EmailCheck(address, True, "clearout_page", "Clearout's disposable email checker says this address is not disposable.")
    if verdict == "limit":
        return EmailCheck(address, True, "clearout_limit", "Clearout's disposable email checker reached its daily limit. The address was kept.")
    if verdict == "error":
        return EmailCheck(address, True, "clearout_unavailable", _page_problem(problem))
    return local


def _tell(progress, message: str) -> None:
    if progress is not None:
        progress(message)


def _page_problem(problem: str) -> str:
    text = (problem or "").strip()
    if "invalid input" in text.lower():
        return "Clearout's page could not check this address. The address was kept."
    return text or "The Clearout page did not return a result. The address was kept."


def _from_dns(address: str, status: str) -> EmailCheck:
    if status in {"mx", "a"}:
        return EmailCheck(address, True, status, "The domain accepts mail.")
    if status == "unknown":
        return EmailCheck(address, True, "dns_unchecked", "DNS did not answer. The address was kept.")
    if status in _REJECT_DNS:
        return EmailCheck(address, False, status, "The domain does not accept mail.")
    return EmailCheck(address, False, "no_mail", "The domain does not accept mail.")


def _page_verdict(address: str, page, progress=None) -> tuple[str | None, str]:
    if page is False:
        return None, ""
    checker = page
    if checker is None:
        if not use_page():
            return None, ""
        from email_checker.page import ask_page
        checker = ask_page
    try:
        try:
            verdict = checker(address, progress=progress)
        except TypeError:
            verdict = checker(address)
    except Exception as exc:
        return "error", str(exc)
    if verdict in {"yes", "no", "limit", "error"}:
        return verdict, ""
    return "error", "The Clearout page returned an unexpected result."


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
