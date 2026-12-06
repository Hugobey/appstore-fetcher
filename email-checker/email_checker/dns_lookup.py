"""Mail-server lookup. Returns a short status, never raises for a bad domain."""

from __future__ import annotations

import threading

_CACHE: dict[str, str] = {}
_LOCK = threading.Lock()
_TIMEOUT = 2.0


def lookup_mail(domain: str) -> str:
    """Return mx, a, null_mx, nxdomain, no_mail, or unknown."""
    host = domain.lower().strip(".")
    with _LOCK:
        cached = _CACHE.get(host)
    if cached:
        return cached
    status = _query(host)
    with _LOCK:
        _CACHE[host] = status
    return status


def _query(domain: str) -> str:
    try:
        import dns.exception
        import dns.resolver
    except ImportError as exc:
        raise RuntimeError("Install dnspython to check whether a domain accepts mail.") from exc

    resolver = dns.resolver.Resolver()
    resolver.lifetime = _TIMEOUT
    resolver.timeout = _TIMEOUT
    try:
        answers = resolver.resolve(domain, "MX")
    except dns.resolver.NXDOMAIN:
        return "nxdomain"
    except dns.resolver.NoAnswer:
        answers = None
    except (dns.exception.Timeout, dns.resolver.NoNameservers):
        return "unknown"
    except Exception:
        return "unknown"
    if answers is not None:
        exchanges = [str(record.exchange).rstrip(".").lower() for record in answers]
        if not exchanges or all(item in {"", "."} for item in exchanges):
            return "null_mx"
        return "mx"
    for kind in ("A", "AAAA"):
        try:
            resolver.resolve(domain, kind)
            return "a"
        except dns.resolver.NXDOMAIN:
            return "nxdomain"
        except dns.resolver.NoAnswer:
            continue
        except (dns.exception.Timeout, dns.resolver.NoNameservers):
            return "unknown"
        except Exception:
            return "unknown"
    return "no_mail"
