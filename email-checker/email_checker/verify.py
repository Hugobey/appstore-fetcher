"""Decide whether an address is usable on a prospect list.

A search drops an address when the syntax is unusable, the domain is disposable,
the domain does not accept mail, or Proton reports the mailbox as invalid. The
mailbox check sends a short delivery check through Proton Mail Bridge. A timeout
is not proof the mailbox is bad, so that address stays. Documentation domains
(.example, .test, .invalid, .localhost) stay as well and are not sent.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from email_checker.disposable import is_disposable
from email_checker.dns_lookup import lookup_mail

_EMAIL = re.compile(r"^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$")
_RESERVED_TLDS = frozenset({"example", "invalid", "test", "localhost"})
_REJECT_DNS = frozenset({"nxdomain", "no_mail", "null_mx"})
_ROLES = frozenset({
    "admin",
    "administrator",
    "billing",
    "contact",
    "hello",
    "help",
    "info",
    "marketing",
    "no-reply",
    "noreply",
    "office",
    "postmaster",
    "sales",
    "security",
    "support",
    "team",
    "webmaster",
})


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
    proton=None,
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
    if proton is False or (proton is None and _proton_mode() == "off"):
        return local
    if proton is None and _proton_mode() == "missing":
        return EmailCheck(
            address,
            True,
            "proton_unconfigured",
            "Proton is not connected, so no delivery check was sent. The address was kept.",
        )
    if proton is None and _bridge_ready() is False:
        if _saved_login():
            _tell(progress, "Sending a delivery check through Proton Mail.")
        else:
            _tell(progress, "Opening Proton Mail. Sign in if the window asks.")
    else:
        _tell(progress, "Sending a delivery check through Proton.")
    try:
        verdict = _proton_status(address, proton)
    except Exception as exc:
        return EmailCheck(address, True, "proton_unchecked", _unchecked(str(exc)))
    return _from_proton(address, verdict)


def _tell(progress, message: str) -> None:
    if progress is not None:
        progress(message)


def _proton_mode() -> str:
    from email_checker.proton_check import mode
    return mode()


def _bridge_ready() -> bool:
    from email_checker.proton_check import bridge_listening
    return bridge_listening()


def _saved_login() -> bool:
    from email_checker.proton_check import load_config
    return load_config() is not None


def _proton_status(address: str, proton) -> str:
    checker = proton
    if checker is None:
        from email_checker.proton_check import probe_address
        checker = probe_address
    verdict = checker(address)
    text = str(getattr(verdict, "status", verdict) or "").strip().lower()
    if text in {"ok", "reject", "signin", "signin_rejected", "signin_challenge", "unknown"}:
        return text
    return "unknown"


def _from_proton(address: str, status: str) -> EmailCheck:
    role = _role_note(address)
    if status == "ok":
        return EmailCheck(
            address,
            True,
            "proton",
            "Proton did not report this address as invalid. The address was kept." + role,
        )
    if status == "reject":
        return EmailCheck(address, False, "proton_reject", "Proton reported that this mailbox does not exist.")
    if status == "signin":
        return EmailCheck(
            address,
            True,
            "proton_signin",
            "Sign in to Proton Mail in the browser window. The address was kept.",
        )
    if status == "signin_rejected":
        return EmailCheck(
            address,
            True,
            "proton_signin",
            "Proton did not accept the saved password. Sign in in the browser window. The address was kept.",
        )
    if status == "signin_challenge":
        return EmailCheck(
            address,
            True,
            "proton_signin",
            "Proton is waiting for a verification code in the browser window. The address was kept.",
        )
    return EmailCheck(address, True, "proton_unchecked", "Proton did not answer. The address was kept.")


def _unchecked(problem: str) -> str:
    text = (problem or "").strip()
    if text:
        return f"Proton did not answer ({text}). The address was kept."
    return "Proton did not answer. The address was kept."


def _role_note(address: str) -> str:
    local = address.split("@", 1)[0]
    if local in _ROLES:
        return " It is a role mailbox."
    return ""


def _from_dns(address: str, status: str) -> EmailCheck:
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
