"""Ask a domain's mail server whether it will accept one recipient.

The checker opens SMTP, sends EHLO, MAIL FROM, and RCPT TO, then quits.
It never sends DATA and never uses an account password. A timeout, a refused
connection, or a server that hides the mailbox is not proof that it is missing.
A delivery rejection such as Apple's 554 5.7.1 local policy is reported on its
own. EMAIL_CHECKER_POLICY=drop removes those addresses from the prospect list.
"""

from __future__ import annotations

import os
import secrets
import smtplib
import socket
import ssl
import sys
import threading
import time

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
# A server refusing the message. Distinct from "relay access denied", which
# only means the server will not say whether the mailbox exists.
_POLICY = (
    "message rejected",
    "local policy",
    "hm08",
    "ht204137",
)


class TlsRetry(Exception):
    """STARTTLS failed. The caller opens a clear connection and tries once more."""


class SmtpReply(Exception):
    """The server answered before the recipient check, usually on the greeting."""

    def __init__(self, code: int, text: str) -> None:
        self.code = code
        self.text = text
        super().__init__(f"{code} {text}")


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
    """Return accepted, rejected, policy, temporary, or blocked."""
    if code in (250, 251):
        return "accepted"
    if code < 500:
        return "temporary"
    text = (message or "").lower()
    if any(phrase in text for phrase in _STRONG):
        return "rejected"
    if any(phrase in text for phrase in _WEAK) and "sender" not in text:
        return "rejected"
    if any(phrase in text for phrase in _POLICY):
        return "policy"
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
    """Connect to the MX hosts in order. Stop when one answers or the budget ends."""
    domain = address.rsplit("@", 1)[1].lower()
    if _is_blocked(domain):
        return SmtpVerdict("skipped", "blocked", "unknown", "Server does not disclose mailbox validity")
    opener = connect or _connect
    deadline = time.monotonic() + _timeout()
    last = "failed"
    for host in list(hosts)[:3]:
        remaining = deadline - time.monotonic()
        if remaining < 0.5:
            last = "timeout"
            break
        try:
            recipient, catchall = _speak(opener, host, address, remaining)
        except SmtpReply as exc:
            kind = classify_reply(exc.code, exc.text)
            if kind in {"blocked", "policy"}:
                _block(domain)
            return SmtpVerdict("ok", kind, "unknown", _recipient_reason(kind, "unknown"))
        except TimeoutError:
            last = "timeout"
            continue
        except ConnectionRefusedError:
            last = "refused"
            continue
        except OSError:
            last = "failed"
            continue
        if recipient in {"blocked", "policy"}:
            _block(domain)
        return SmtpVerdict("ok", recipient, catchall, _recipient_reason(recipient, catchall))
    return SmtpVerdict(last, "skipped", "unknown", _connection_reason(last))


def _speak(opener, host: str, address: str, timeout: float) -> tuple[str, str]:
    session = opener(host, _port(), timeout, tls=True)
    try:
        try:
            return run_dialogue(session, address)
        except TlsRetry as exc:
            cause = exc.__cause__
            if isinstance(cause, (TimeoutError, socket.timeout)):
                raise TimeoutError("timed out") from exc
            session.close()
            session = opener(host, _port(), timeout, tls=False)
            return run_dialogue(session, address)
    finally:
        session.close()


def _connect(host: str, port: int, timeout: float, tls: bool = True):
    try:
        sock = _first_socket(host, port, timeout)
    except socket.timeout as exc:
        raise TimeoutError(str(exc)) from exc
    client = smtplib.SMTP(timeout=timeout)
    client.sock = sock
    client.file = sock.makefile("rb")
    try:
        code, message = client.getreply()
    except (TimeoutError, socket.timeout) as exc:
        client.close()
        raise TimeoutError(str(exc)) from exc
    except smtplib.SMTPServerDisconnected as exc:
        client.close()
        if "timed out" in str(exc).lower():
            raise TimeoutError(str(exc)) from exc
        raise
    except Exception:
        client.close()
        raise
    if code != 220:
        text = _text(message)
        client.close()
        raise SmtpReply(code, text)
    return _LiveSession(client, tls=tls)


def _first_socket(host: str, port: int, timeout: float, connect_to=None, resolve=None):
    """Open one address inside the host budget. Do not give every address the full timeout."""
    deadline = time.monotonic() + timeout
    lookup = resolve or socket.getaddrinfo
    try:
        found = lookup(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise OSError(str(exc)) from exc
    if connect_to is not None:
        return _try_in_order(found, deadline, timeout, connect_to)
    return _race_connections(found, timeout, _open_socket)


def _try_in_order(found, deadline, timeout, connect_to):
    """Sequential hook used by tests. Each address shares the host budget."""
    last: Exception = TimeoutError("timed out")
    for _family, _socktype, _proto, _canon, sockaddr in found:
        remaining = deadline - time.monotonic()
        if remaining < 0.5:
            break
        per_try = min(remaining, max(timeout / 2, 1.0))
        try:
            return connect_to(sockaddr, per_try)
        except (TimeoutError, socket.timeout) as exc:
            last = TimeoutError(str(exc) or "timed out")
        except OSError as exc:
            last = exc
    if isinstance(last, TimeoutError):
        raise TimeoutError("timed out")
    raise last


def _both_families(records):
    """A couple of IPv6 addresses and a couple of IPv4 addresses."""
    ipv4 = [item for item in records if item[0] == socket.AF_INET][:2]
    ipv6 = [item for item in records if item[0] == socket.AF_INET6][:2]
    if ipv4 or ipv6:
        return ipv6 + ipv4
    return list(records)[:4]


def _race_connections(records, timeout, open_socket):
    """Open IPv4 and IPv6 together. Use whichever answers first."""
    chosen = _both_families(records)
    if not chosen:
        raise TimeoutError("timed out")
    deadline = time.monotonic() + timeout
    winner = []
    errors = []
    lock = threading.Lock()
    finished = threading.Event()

    def attempt(family, socktype, proto, sockaddr):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return
        try:
            sock = open_socket(family, socktype, proto, sockaddr, remaining)
        except Exception as exc:
            with lock:
                errors.append(exc)
                if len(errors) >= len(chosen):
                    finished.set()
            return
        with lock:
            if winner:
                _close_quietly(sock)
                return
            winner.append(sock)
            finished.set()

    threads = [
        threading.Thread(
            target=attempt,
            args=(family, socktype, proto, sockaddr),
            daemon=True,
        )
        for family, socktype, proto, _canon, sockaddr in chosen
    ]
    for thread in threads:
        thread.start()
    finished.wait(max(0.0, deadline - time.monotonic()))
    for thread in threads:
        thread.join(0.05)
    if winner:
        return winner[0]
    if not errors or any(isinstance(exc, (TimeoutError, socket.timeout)) for exc in errors):
        raise TimeoutError("timed out")
    if all(isinstance(exc, ConnectionRefusedError) for exc in errors):
        raise ConnectionRefusedError("refused")
    raise errors[-1]


def _close_quietly(sock) -> None:
    try:
        sock.close()
    except Exception:
        return


def _open_socket(family, socktype, proto, sockaddr, timeout):
    sock = socket.socket(family, socktype, proto)
    try:
        sock.settimeout(timeout)
        sock.connect(sockaddr)
    except Exception:
        sock.close()
        raise
    return sock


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
        sock = getattr(self.client, "sock", None)
        try:
            if sock is not None:
                sock.settimeout(1)
            self.client.quit()
        except Exception:
            try:
                self.client.close()
            except Exception:
                return


def _recipient_reason(recipient: str, catchall: str) -> str:
    if recipient == "rejected":
        return "Mail server rejected this recipient"
    if recipient == "policy":
        return "Mail server rejected delivery by local policy"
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
