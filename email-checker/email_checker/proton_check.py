"""Send a delivery check through Proton Mail Bridge and read the reply.

Proton Mail Bridge is the local mail client for the account. This module does
not open port 25. A missing mailbox is one Proton reports as invalid. The
messages from this run are deleted from the account when the selection ends.
"""

from __future__ import annotations

import atexit
import imaplib
import json
import os
import smtplib
import socket
import ssl
import sys
import threading
import time
from email.message import EmailMessage
from pathlib import Path

_LOCK = threading.Lock()
_RESULTS: dict[str, str] = {}
_TOKEN = ""
_FORCED: bool | None = None
_HARD = (
    "5.1.1",
    "5.1.10",
    "user unknown",
    "unknown user",
    "no such user",
    "no such mailbox",
    "does not exist",
    "doesn't exist",
    "recipient not found",
    "recipientnotfound",
    "mailbox not found",
)
_SOFT = (
    "action: failed",
    "undelivered",
    "delivery failed",
    "returned to sender",
    "mailbox unavailable",
)
_POLICY = (
    "relay access",
    "access denied",
    "sender address rejected",
    "5.7.1",
    "spam",
    "policy rejection",
)
_FOLDERS = ("INBOX", "Sent", "Sent Items", "Spam")
_LOOPBACK = {"127.0.0.1", "localhost", "::1"}


class RecipientRejected(Exception):
    def __init__(self, code: int, message) -> None:
        super().__init__(code)
        self.code = code
        self.message = message


def set_enabled(enabled: bool | None) -> None:
    """Force the Proton check on or off. None follows the environment."""
    global _FORCED
    _FORCED = enabled


def mode() -> str:
    """Return off, on, or missing."""
    if _FORCED is False or os.environ.get("EMAIL_CHECKER_PROTON", "").strip() == "0":
        return "off"
    flag = os.environ.get("EMAIL_CHECKER_PROTON", "").strip()
    if "unittest" in sys.modules and _FORCED is not True and flag != "1":
        return "off"
    if load_config() is None and _chrome_path() is None:
        return "missing"
    return "on"


def _chrome_path() -> str | None:
    from email_checker.proton_web import chrome_path
    return chrome_path()


def load_config() -> dict | None:
    path = _config_path()
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError, TypeError):
        return None
    if not isinstance(data, dict):
        return None
    user = str(data.get("user") or "").strip()
    password = str(data.get("password") or "")
    if not user or not password or password == "bridge-password":
        return None
    try:
        return {
            "user": user,
            "password": password,
            "smtp_host": str(data.get("smtp_host") or "127.0.0.1").strip() or "127.0.0.1",
            "smtp_port": int(data.get("smtp_port") or 1025),
            "imap_host": str(data.get("imap_host") or "127.0.0.1").strip() or "127.0.0.1",
            "imap_port": int(data.get("imap_port") or 1143),
            "wait_seconds": float(data.get("wait_seconds") or 30),
        }
    except (TypeError, ValueError):
        return None


def bridge_listening(config: dict | None = None) -> bool:
    """True when Proton Mail Bridge accepts a local SMTP connection."""
    cfg = config if config is not None else load_config()
    if not cfg:
        return False
    host = str(cfg.get("smtp_host") or "")
    if host.strip("[]").lower() not in _LOOPBACK:
        return True
    try:
        sock = socket.create_connection((host, int(cfg["smtp_port"])), timeout=0.4)
    except (OSError, TypeError, ValueError):
        return False
    sock.close()
    return True


def probe_address(
    address: str,
    *,
    sender=None,
    reader=None,
    wait: float | None = None,
    config: dict | None = None,
) -> str:
    """Return ok, reject, or unknown."""
    mailbox = address.strip().lower()
    with _LOCK:
        cached = _RESULTS.get(mailbox)
        if cached:
            return cached
        status = _probe(mailbox, sender, reader, wait, config)
        _RESULTS[mailbox] = status
        return status


def clear_checks(*, deleter=None) -> int:
    """Delete this run's delivery checks and bounce notices. Return how many."""
    global _TOKEN
    with _LOCK:
        token = _TOKEN
    if not token:
        return 0
    if deleter is None and mode() != "on":
        return 0
    try:
        if deleter is not None:
            removed = int(deleter(token) or 0)
        else:
            config = load_config()
            if config is not None and bridge_listening(config):
                removed = _imap_delete(config, token)
            else:
                from email_checker.proton_web import clear_messages
                removed = clear_messages(token)
    except Exception:
        raise
    else:
        with _LOCK:
            if _TOKEN == token:
                _TOKEN = ""
    return removed


def _clear_on_exit() -> None:
    try:
        clear_checks()
    except Exception:
        return


atexit.register(_clear_on_exit)


def notice_rejects(raw: bytes, token: str, address: str) -> bool:
    """True when this mailbox notice says the address is invalid."""
    text = raw.decode("utf-8", "replace").lower()
    target = address.strip().lower()
    if target not in text:
        return False
    if token.lower() not in text and "delivery check" not in text:
        return False
    return _invalid_mailbox(text)


def _probe(address: str, sender, reader, wait: float | None, config: dict | None) -> str:
    global _TOKEN
    cfg = config if config is not None else load_config()
    if sender is None and not bridge_listening(cfg):
        if _chrome_path() is None:
            raise RuntimeError("Proton Mail Bridge is not running.")
        if not _TOKEN:
            _TOKEN = _new_token()
        from email_checker.proton_web import check_address
        return check_address(address, _TOKEN, _wait_seconds(None, wait))
    if not _TOKEN:
        _TOKEN = _new_token()
    token = _TOKEN
    message = _message((cfg or {"user": "checker@proton.me"})["user"], address, token)
    try:
        if sender is not None:
            sender(message)
        else:
            _smtp_send(cfg, message)
    except RecipientRejected as exc:
        return "reject" if _invalid_mailbox(_reply_text(exc.code, exc.message)) else "unknown"
    pause = _wait_seconds(cfg, wait)
    deadline = time.monotonic() + max(0.0, pause)
    saw_inbox = False
    while True:
        try:
            notices = reader() if reader is not None else _read_recent(cfg)
            saw_inbox = True
        except (OSError, imaplib.IMAP4.error):
            notices = []
        if any(notice_rejects(raw, token, address) for raw in notices):
            return "reject"
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return "ok" if saw_inbox else "unknown"
        time.sleep(min(2.0, remaining))


def _message(sender: str, address: str, token: str) -> EmailMessage:
    message = EmailMessage()
    message["From"] = sender
    message["To"] = address
    message["Subject"] = "Delivery check"
    message["X-MobileGems-Check"] = token
    message.set_content(
        f"Delivery check {token}\n"
        f"Address: {address}\n\n"
        "This message checks whether the address can receive mail. No reply is needed.\n"
    )
    return message


def _smtp_send(config: dict, message: EmailMessage) -> None:
    host = config["smtp_host"]
    client = smtplib.SMTP(host, int(config["smtp_port"]), timeout=30)
    try:
        client.ehlo("mobilegems.local")
        client.starttls(context=_tls_context(host))
        client.ehlo("mobilegems.local")
        client.login(config["user"], config["password"])
        try:
            client.send_message(message)
        except smtplib.SMTPRecipientsRefused as exc:
            code, reply = next(iter(exc.recipients.values()))
            raise RecipientRejected(int(code), reply) from exc
        except smtplib.SMTPResponseException as exc:
            raise RecipientRejected(int(exc.smtp_code), exc.smtp_error) from exc
    finally:
        _close_smtp(client)


def _read_recent(config: dict) -> list[bytes]:
    imap = _connect_imap(config)
    try:
        notices = []
        for folder in ("INBOX", "Spam"):
            notices.extend(raw for _uid, raw in _fetch_folder(imap, folder, readonly=True))
        return notices
    finally:
        _logout(imap)


def _imap_delete(config: dict, token: str) -> int:
    needle = token.lower()
    removed = 0
    imap = _connect_imap(config)
    try:
        for folder in _FOLDERS:
            messages = _fetch_folder(imap, folder, readonly=False)
            marked = False
            for uid, raw in messages:
                if needle not in raw.decode("utf-8", "replace").lower():
                    continue
                imap.uid("store", uid, "+FLAGS", "(\\Deleted)")
                removed += 1
                marked = True
            if marked:
                imap.expunge()
    finally:
        _logout(imap)
    return removed


def _fetch_folder(imap, folder: str, *, readonly: bool) -> list[tuple[bytes, bytes]]:
    try:
        status, _data = imap.select(folder, readonly=readonly)
    except imaplib.IMAP4.error:
        return []
    if status != "OK":
        return []
    since = time.strftime("%d-%b-%Y")
    try:
        status, data = imap.uid("search", None, "SINCE", since)
    except imaplib.IMAP4.error:
        return []
    if status != "OK" or not data or not data[0]:
        return []
    found = []
    for uid in data[0].split()[-40:]:
        try:
            status, fetched = imap.uid("fetch", uid, "(BODY.PEEK[])")
        except imaplib.IMAP4.error:
            continue
        if status != "OK":
            continue
        for item in fetched or []:
            if isinstance(item, tuple) and len(item) >= 2 and item[1]:
                found.append((uid, item[1]))
    return found


def _connect_imap(config: dict):
    host = config["imap_host"]
    imap = imaplib.IMAP4(host, int(config["imap_port"]), timeout=20)
    imap.starttls(_tls_context(host))
    imap.login(config["user"], config["password"])
    return imap


def _tls_context(host: str) -> ssl.SSLContext:
    # Bridge presents its own certificate on localhost.
    if host.strip("[]").lower() in {"127.0.0.1", "localhost", "::1"}:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
        return context
    return ssl.create_default_context()


def _wait_seconds(config: dict | None, explicit: float | None) -> float:
    if explicit is not None:
        return max(0.0, float(explicit))
    env = os.environ.get("EMAIL_CHECKER_PROTON_WAIT", "").strip()
    if env:
        try:
            return max(0.0, float(env))
        except ValueError:
            pass
    if config is None:
        return 30.0
    try:
        return max(0.0, float(config.get("wait_seconds") or 30))
    except (TypeError, ValueError):
        return 30.0


def _invalid_mailbox(text: str) -> bool:
    folded = text.lower()
    hard = any(phrase in folded for phrase in _HARD)
    if any(phrase in folded for phrase in _POLICY) and not hard:
        return False
    if hard:
        return True
    return any(phrase in folded for phrase in _SOFT)


def _reply_text(code: int, message) -> str:
    raw = message.decode("utf-8", "replace") if isinstance(message, bytes) else str(message or "")
    return f"{code} {raw}"


def _new_token() -> str:
    import secrets
    return secrets.token_hex(8)


def _config_path() -> Path:
    override = os.environ.get("EMAIL_CHECKER_PROTON_FILE", "").strip()
    if override:
        return Path(override)
    return Path(__file__).resolve().parents[2] / "credentials" / "proton-bridge.json"


def _close_smtp(client) -> None:
    try:
        client.quit()
    except Exception:
        try:
            client.close()
        except Exception:
            return


def _logout(imap) -> None:
    try:
        imap.logout()
    except Exception:
        return
