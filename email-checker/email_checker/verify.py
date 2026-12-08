"""Decide whether an address is usable on a prospect list.

Syntax, disposable domains, and DNS run first. A domain that accepts mail is
then checked with SMTP RCPT TO. The checker does not send a message. A timeout,
a blocked probe, or a server that accepts every recipient is not treated as a
confirmed mailbox. Documentation domains stay so sample data is left intact.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass

from email_checker.disposable import is_disposable
from email_checker.dns_lookup import lookup_mail, lookup_mx_hosts

_EMAIL = re.compile(r"^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$")
_RESERVED_TLDS = frozenset({"example", "invalid", "test", "localhost"})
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
    result: str = ""
    steps: tuple = ()
    note: str = ""


def check_address(
    value: str,
    *,
    lookup=None,
    domains: frozenset[str] | None = None,
    smtp=None,
    progress=None,
) -> EmailCheck:
    """Return ok=False only when the address should leave the final list."""
    address = (value or "").strip().lower()
    _tell(progress, "Checking the address format.")
    if not _syntax_ok(address):
        return _done(
            address,
            False,
            "syntax",
            "INVALID",
            "Address is malformed",
            (("bad", "Syntax", "Invalid"),),
        )
    syntax = ("ok", "Syntax", "Valid")
    domain = address.rsplit("@", 1)[1]
    tld = domain.rsplit(".", 1)[-1]
    if tld in _RESERVED_TLDS:
        return _done(
            address,
            True,
            "reserved",
            "UNKNOWN",
            "Reserved domain is not probed",
            (syntax, ("unknown", "Domain", "Reserved")),
            _role_note(address),
        )
    _tell(progress, "Checking the disposable-domain list.")
    if is_disposable(domain, domains):
        return _done(
            address,
            False,
            "disposable",
            "INVALID",
            "Disposable mailbox provider",
            (syntax, ("bad", "Domain", "Disposable")),
        )
    _tell(progress, "Checking whether the domain accepts mail.")
    status = (lookup or lookup_mail)(domain)
    dns_result = _from_dns(address, status, syntax)
    if dns_result is not None:
        return dns_result
    if not _smtp_on(smtp):
        return _done(
            address,
            True,
            "unchecked",
            "UNKNOWN",
            "Mailbox was not checked",
            (syntax, ("ok", "Domain", "Exists"), _mx_step(status), ("unknown", "Recipient", "Cannot be determined")),
            _role_note(address),
        )
    _tell(progress, "Checking the recipient with the mail server.")
    hosts = _hosts(domain, status, lookup)
    try:
        verdict = _smtp_verdict(address, hosts, smtp)
    except Exception:
        verdict = _unknown_verdict("failed", "Mail server did not accept a connection")
    return _from_smtp(address, status, syntax, verdict)


def _done(address, ok, reason, result, detail, steps, note="") -> EmailCheck:
    return EmailCheck(address, ok, reason, detail, result, tuple(steps), note)


def _tell(progress, message: str) -> None:
    if progress is not None:
        progress(message)


def _smtp_on(smtp) -> bool:
    if smtp is False:
        return False
    if smtp is not None:
        return True
    from email_checker.smtp_check import enabled
    return enabled()


def _hosts(domain: str, status: str, lookup) -> list[str]:
    if lookup is None and status == "mx":
        return lookup_mx_hosts(domain) or [domain]
    if status == "a":
        return [domain]
    return [domain]


def _smtp_verdict(address: str, hosts: list[str], smtp):
    if smtp is None:
        from email_checker.smtp_check import probe
        return probe(address, hosts)
    try:
        return smtp(address, hosts)
    except TypeError:
        return smtp(address)


def _unknown_verdict(connection: str, detail: str):
    from email_checker.smtp_check import SmtpVerdict
    return SmtpVerdict(connection, "skipped", "unknown", detail)


def _from_smtp(address: str, status: str, syntax, verdict) -> EmailCheck:
    steps = [syntax, ("ok", "Domain", "Exists"), _mx_step(status)]
    connection = getattr(verdict, "connection", "failed")
    recipient = getattr(verdict, "recipient", "skipped")
    catchall = getattr(verdict, "catchall", "unknown")
    detail = getattr(verdict, "detail", "") or ""
    if status == "a" and connection != "ok":
        steps.append(("bad", "SMTP Connection", "No mail server"))
        return _done(
            address,
            False,
            "no_mail",
            "INVALID",
            "Domain does not accept mail",
            steps,
        )
    if connection == "ok":
        steps.append(("ok", "SMTP Connection", "Successful"))
    elif connection == "timeout":
        steps.append(("unknown", "SMTP Connection", "Timed out"))
    elif connection == "refused":
        steps.append(("bad", "SMTP Connection", "Refused"))
    elif connection == "skipped":
        steps.append(("unknown", "SMTP Connection", "Not attempted"))
    else:
        steps.append(("bad", "SMTP Connection", "Failed"))
    if recipient == "accepted" and catchall == "no":
        steps.append(("ok", "Recipient", "Accepted"))
        return _done(address, True, "valid", "VALID", "", steps, _role_note(address))
    if recipient == "accepted" and catchall == "yes":
        steps.append(("unknown", "Recipient", "Catch-all"))
        return _done(
            address,
            True,
            "catch_all",
            "CATCH-ALL",
            detail or "Domain accepts arbitrary recipients",
            steps,
            _role_note(address),
        )
    if recipient == "rejected":
        steps.append(("bad", "Recipient", "Rejected"))
        return _done(
            address,
            False,
            "invalid",
            "INVALID",
            detail or "Mail server rejected this recipient",
            steps,
        )
    if recipient == "policy":
        drop = _policy_drops()
        steps.append(("bad" if drop else "unknown", "Recipient", "Rejected by policy"))
        return _done(
            address,
            not drop,
            "policy",
            "INVALID" if drop else "UNKNOWN",
            detail or "Mail server rejected delivery by local policy",
            steps,
            "" if drop else _role_note(address),
        )
    steps.append(("unknown", "Recipient", "Cannot be determined"))
    return _done(
        address,
        True,
        "unknown",
        "UNKNOWN",
        detail or "Server does not disclose mailbox validity",
        steps,
        _role_note(address),
    )


def _mx_step(status: str) -> tuple[str, str, str]:
    if status == "a":
        return ("ok", "MX Records", "Implicit")
    return ("ok", "MX Records", "Found")


def _from_dns(address: str, status: str, syntax) -> EmailCheck | None:
    domain_ok = ("ok", "Domain", "Exists")
    if status in {"mx", "a"}:
        return None
    if status == "unknown":
        return _done(
            address,
            True,
            "dns_unchecked",
            "UNKNOWN",
            "DNS lookup timed out",
            (syntax, ("unknown", "Domain", "DNS did not answer")),
            _role_note(address),
        )
    if status == "nxdomain":
        return _done(
            address,
            False,
            "nxdomain",
            "INVALID",
            "Domain does not exist",
            (syntax, ("bad", "Domain", "Does not exist"), ("bad", "MX Records", "Not found")),
        )
    if status == "null_mx":
        return _done(
            address,
            False,
            "null_mx",
            "INVALID",
            "Domain does not accept mail",
            (syntax, domain_ok, ("bad", "MX Records", "Null MX")),
        )
    return _done(
        address,
        False,
        "no_mail",
        "INVALID",
        "Domain does not accept mail",
        (syntax, domain_ok, ("bad", "MX Records", "Not found")),
    )


def _policy_drops() -> bool:
    """Drop a sender-policy rejection only when that control is turned on."""
    return os.environ.get("EMAIL_CHECKER_POLICY", "").strip().lower() == "drop"


def _role_note(address: str) -> str:
    local = address.split("@", 1)[0]
    if local in _ROLES:
        return "Role mailbox"
    return ""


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
