"""Ask a domain's mail server whether it will accept one recipient.

The checker opens SMTP, sends EHLO, MAIL FROM, and RCPT TO, then quits.
It never sends DATA and never uses an account password. A timeout, a refused
connection, or a policy rejection is not proof that the mailbox is missing.
"""

from __future__ import annotations

import os
import secrets
import smtplib
import socket
import ssl
import sys
import threading

_LOCK = threading.Lock()
_FORCED: bool | None = None
_BLOCKED: set[str] = set()
_CATCHALL: dict[str, str] = {}
_STRONG = (
    "5.1.1",
    "5.1.10",
    "user unknown",
    "unknown user",
    "no such user",
    "no such mailbox",
    "mailbox not found",
    "no mailbox",
    "recipient not found",
    "user not found",
    "account does not exist",
    "account not found",
    "invalid mailbox",
)
_WEAK = (
    "does not exist",
    "doesn't exist",
    "doesn’t exist",
    "n'existe pas",
    "n’existe pas",
    "address does not exist",
)


class TlsRetry(Exception):
    """STARTTLS failed. The caller opens a clear connection and tries once more."""


class SmtpVerdict:
    def __init__(self, connection: str, recipient: str, catchall: str, detail: str = "") -> None:
        self.connection = connection
        self.recipient = recipient
        self.catchall = catchall
        self.detail = detail


def set_enabled(enabled: bool | None) -> None:
    """Force SMTP probing on or off. None follows the environment."""
    global _FORCED
    _FORCED = enabled


def enabled() -> bool:
    """False during unit tests and demo runs, unless a test turns it on."""
    if _FORCED is False or os.environ.get("EMAIL_CHECKER_SMTP", "").strip() == "0":
        return False
    flag = os.environ.get("EMAIL_CHECKER_SMTP", "").strip()
    if "unittest" in sys.modules and _FORCED is not True and flag != "1":
        return False
    return _FORCED is not False


def reset_limits() -> None:
    """Forget per-domain blocks. Tests use this so one case cannot affect the next."""
    with _LOCK:
        _BLOCKED.clear()
        _CATCHALL.clear()


def classify_reply(code: int, message: str) -> str:
    """Return accepted, rejected, temporary, or blocked."""
    if code in (250, 251):
        return "accepted"
    if 400 <= code < 500:
        return "temporary"
    if code < 500:
        return "temporary"
    text = (message or "").lower()
    if any(phrase in text for phrase in _STRONG):
        return "rejected"
    if any(phrase in text for phrase in _WEAK) and "sender" not in text:
        return "rejected"
    return "blocked"


def run_dialogue(session, address: str) -> tuple[str, str]:
    """Return recipient status and catch-all status. The session is already open."""
    code, _text, extensions = session.ehlo()
    if code >= 400:
        code, _text, extensions = session.helo()
    if code >= 400:
        return "blocked", "unknown"
    if "starttls" in extensions:
        try:
            session.starttls()
            code, _text, _extensions = session.ehlo()
        except TlsRetry:
            raise
        except Exception as exc:
            raise TlsRetry from exc
        if code >= 400:
            return "blocked", "unknown"
    code, text = session.mail_from("<>")
    if code >= 400:
        _debug(f"MAIL FROM {code} {text}")
        return "blocked", "unknown"
    code, text = session.rcpt(address)
    _debug(f"RCPT {code} {text}")
    kind = classify_reply(code, text)
    if kind != "accepted":
        return kind, "unknown"
    domain = address.rsplit("@", 1)[1]
    cached = _cached_catchall(domain)
    if cached:
        return "accepted", cached
    probe = f"mg{secrets.token_hex(8)}@{domain}"
    try:
        code, text = session.rcpt(probe)
    except Exception:
        _remember_catchall(domain, "unknown")
        return "accepted", "unknown"
    _debug(f"RCPT random {code} {text}")
    other = classify_reply(code, text)
    if other == "rejected":
        _remember_catchall(domain, "no")
        return "accepted", "no"
    if other == "accepted":
        _remember_catchall(domain, "yes")
        return "accepted", "yes"
    _remember_catchall(domain, "unknown")
    return "accepted", "unknown"


def probe(address: str, hosts: list[str], *, connect=None) -> SmtpVerdict:
    """Connect to the MX hosts in order. Stop when one answers or blocks probing."""
    domain = address.rsplit("@", 1)[1].lower()
    if _is_blocked(domain):
        return SmtpVerdict("skipped", "blocked", "unknown", "Server does not disclose mailbox validity")
    opener = connect or _connect
    last = "failed"
    for host in list(hosts)[:3]:
        try:
            recipient, catchall = _speak(opener, host, address)
        except TimeoutError:
            last = "timeout"
            continue
        except ConnectionRefusedError:
            last = "refused"
            continue
        except OSError:
            last = "failed"
            continue
        if recipient == "blocked":
            _block(domain)
        return SmtpVerdict("ok", recipient, catchall, _recipient_reason(recipient, catchall))
    return SmtpVerdict(last, "skipped", "unknown", _connection_reason(last))


def _speak(opener, host: str, address: str) -> tuple[str, str]:
    session = opener(host, _port(), _timeout(), tls=True)
    try:
        try:
            return run_dialogue(session, address)
        except TlsRetry:
            session.close()
            session = opener(host, _port(), _timeout(), tls=False)
            return run_dialogue(session, address)
    finally:
        session.close()


def _connect(host: str, port: int, timeout: float, tls: bool = True):
    client = smtplib.SMTP(timeout=timeout)
    try:
        client.connect(host, port)
    except socket.timeout as exc:
        client.close()
        raise TimeoutError(str(exc)) from exc
    except ConnectionRefusedError:
        client.close()
        raise
    except OSError:
        client.close()
        raise
    return _LiveSession(client, tls=tls)


class _LiveSession:
    def __init__(self, client: smtplib.SMTP, *, tls: bool) -> None:
        self.client = client
        self.tls = tls
        self._closed = False

    def ehlo(self) -> tuple[int, str, set[str]]:
        code, message = self.client.ehlo("localhost")
        text = _text(message)
        extensions = {item.split()[0].lower() for item in self.client.esmtp_features} if code < 400 else set()
        if self.tls and "starttls" in extensions:
            return code, text, extensions
        return code, text, set()

    def helo(self) -> tuple[int, str, set[str]]:
        code, message = self.client.helo("localhost")
        return code, _text(message), set()

    def starttls(self) -> None:
        context = ssl.create_default_context()
        self.client.starttls(context=context)
        self.tls = False

    def mail_from(self, sender: str) -> tuple[int, str]:
        code, message = self.client.docmd("MAIL FROM:", sender)
        return code, _text(message)

    def rcpt(self, address: str) -> tuple[int, str]:
        code, message = self.client.docmd("RCPT TO:", f"<{address}>")
        return code, _text(message)

    def close(self) -> None:
        if self._closed:
            return
        self._closed = True
        try:
            self.client.quit()
        except Exception:
            try:
                self.client.close()
            except Exception:
                return


def _recipient_reason(recipient: str, catchall: str) -> str:
    if recipient == "rejected":
        return "Mail server rejected this recipient"
    if recipient == "accepted" and catchall == "yes":
        return "Domain accepts arbitrary recipients"
    if recipient == "accepted" and catchall == "no":
        return ""
    if recipient == "temporary":
        return "Mail server returned a temporary error"
    return "Server does not disclose mailbox validity"


def _connection_reason(kind: str) -> str:
    if kind == "timeout":
        return "Mail server timed out"
    if kind == "refused":
        return "Mail server refused the connection"
    return "Mail server did not accept a connection"


def _cached_catchall(domain: str) -> str:
    with _LOCK:
        return _CATCHALL.get(domain, "")


def _remember_catchall(domain: str, status: str) -> None:
    with _LOCK:
        _CATCHALL[domain] = status


def _is_blocked(domain: str) -> bool:
    with _LOCK:
        return domain in _BLOCKED


def _block(domain: str) -> None:
    with _LOCK:
        _BLOCKED.add(domain)


def _port() -> int:
    raw = os.environ.get("EMAIL_CHECKER_SMTP_PORT", "").strip()
    if not raw:
        return 25
    try:
        return int(raw)
    except ValueError:
        return 25


def _timeout() -> float:
    raw = os.environ.get("EMAIL_CHECKER_SMTP_TIMEOUT", "").strip()
    if not raw:
        return 8.0
    try:
        return max(1.0, float(raw))
    except ValueError:
        return 8.0


def _text(message) -> str:
    if isinstance(message, bytes):
        return message.decode("utf-8", "replace").strip()
    return str(message or "").strip()


def _debug(line: str) -> None:
    if os.environ.get("EMAIL_CHECKER_SMTP_DEBUG", "").strip() == "1":
        print(line[:400], file=sys.stderr)
