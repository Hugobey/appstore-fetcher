"""Ask a mail server whether a mailbox exists.

The dialogue stops before any message is sent. A server that does not answer,
or that accepts every address, is not treated as proof the mailbox is missing.
A refusal about relay or policy is the same: the mailbox was not shown to be
absent, so the address stays.
"""

from __future__ import annotations

import errno
import secrets
import smtplib
import socket
import ssl
import threading

from email_checker.dns_lookup import lookup_mx_hosts

_ACCEPT = frozenset({250, 251})
_LOCK = threading.Lock()
_ADDRESS: dict[str, str] = {}
_CATCH_ALL: dict[str, bool] = {}
_NETWORK_BLOCKED = False
_TIMEOUT = 8.0
_MISSING = (
    "5.1.1",
    "5.1.10",
    "user unknown",
    "unknown user",
    "user not found",
    "no such user",
    "no such mailbox",
    "no mailbox",
    "mailbox unavailable",
    "mailbox not found",
    "mailbox does not exist",
    "does not exist",
    "doesn't exist",
    "recipient not found",
    "recipientnotfound",
    "invalid recipient",
    "invalid mailbox",
    "recipient address rejected",
    "recipient rejected",
)
_POLICY = (
    "relay",
    "access denied",
    "not authorized",
    "authentication required",
    "blocked",
    "blacklist",
    "block list",
    "spam",
    "policy",
    "try again",
    "greylist",
    "graylist",
    "too many",
    "rate limit",
    "administratively",
    "administrative prohibition",
    "sender rejected",
    "sender address rejected",
)
_BLOCKED_ERRNOS = frozenset({
    errno.ETIMEDOUT,
    errno.ENETUNREACH,
    errno.EHOSTUNREACH,
    errno.ENETDOWN,
    errno.EACCES,
    errno.EPERM,
})


def probe_address(
    address: str,
    *,
    hosts: list[str] | None = None,
    timeout: float = _TIMEOUT,
    client_factory=None,
) -> str:
    """Return ok, reject, catch_all, or unknown."""
    mailbox = address.strip().lower()
    domain = mailbox.rsplit("@", 1)[1]
    with _LOCK:
        cached = _ADDRESS.get(mailbox)
        if cached:
            return cached
        if _NETWORK_BLOCKED:
            _ADDRESS[mailbox] = "unknown"
            return "unknown"
    targets = list(hosts) if hosts is not None else lookup_mx_hosts(domain)
    if not targets:
        targets = [domain]
    status = "unknown"
    factory = client_factory or smtplib.SMTP
    for host in targets[:3]:
        with _LOCK:
            if _NETWORK_BLOCKED:
                break
        status = _probe_host(host, mailbox, domain, timeout, factory)
        if status != "unknown":
            break
    with _LOCK:
        _ADDRESS[mailbox] = status
        if status == "catch_all":
            _CATCH_ALL[domain] = True
        elif status == "ok":
            _CATCH_ALL[domain] = False
    return status


def _probe_host(host: str, address: str, domain: str, timeout: float, factory) -> str:
    client = factory(timeout=timeout)
    try:
        if not _connect(client, host):
            return "unknown"
        _hello(client)
        try:
            mail_code, _mail_message = client.mail("")
        except smtplib.SMTPResponseException:
            return "unknown"
        if mail_code not in _ACCEPT:
            return "unknown"
        code, message = client.rcpt(address)
        if code == 552:
            return "ok"
        if _rejected(code, message):
            return "reject"
        if code not in _ACCEPT:
            return "unknown"
        with _LOCK:
            known = _CATCH_ALL.get(domain)
        if known is True:
            return "catch_all"
        if known is False:
            return "ok"
        random_address = f"co-{secrets.token_hex(8)}@{domain}"
        other_code, other_message = client.rcpt(random_address)
        if other_code in _ACCEPT:
            return "catch_all"
        if _rejected(other_code, other_message):
            return "ok"
        return "unknown"
    except (socket.timeout, TimeoutError, OSError, smtplib.SMTPException):
        return "unknown"
    finally:
        _close(client)


def _connect(client, host: str) -> bool:
    try:
        client.connect(host, 25)
        return True
    except (socket.timeout, TimeoutError):
        _mark_blocked()
        return False
    except OSError as exc:
        if exc.errno in _BLOCKED_ERRNOS:
            _mark_blocked()
        return False


def _mark_blocked() -> None:
    global _NETWORK_BLOCKED
    with _LOCK:
        _NETWORK_BLOCKED = True


def _hello(client) -> None:
    name = _helo_name()
    code = _greet(client, "ehlo", name)
    if code != 250:
        _greet(client, "helo", name)
        return
    if not getattr(client, "has_extn", lambda _name: False)("starttls"):
        return
    try:
        client.starttls(context=ssl.create_default_context())
        client.ehlo(name)
    except (OSError, smtplib.SMTPException, ssl.SSLError):
        return


def _greet(client, command: str, name: str) -> int:
    try:
        result = getattr(client, command)(name)
    except smtplib.SMTPException:
        return 0
    if isinstance(result, tuple) and result:
        try:
            return int(result[0])
        except (TypeError, ValueError):
            return 0
    return 0


def _helo_name() -> str:
    host = socket.getfqdn().strip().lower().rstrip(".")
    if "." in host and host not in {"localhost", "localhost.localdomain"}:
        return host
    return "email-checker.local"


def _rejected(code: int, message) -> bool:
    if code < 500:
        return False
    folded = _text(message)
    if any(phrase in folded for phrase in _POLICY):
        return False
    return any(phrase in folded for phrase in _MISSING)


def _text(message) -> str:
    raw = message.decode("utf-8", "replace") if isinstance(message, bytes) else str(message or "")
    return " ".join(raw.lower().split())


def _close(client) -> None:
    try:
        client.quit()
    except Exception:
        try:
            client.close()
        except Exception:
            return
