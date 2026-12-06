"""Mail-server lookup. Returns a short status, never raises for a bad domain."""

from __future__ import annotations

import threading

_CACHE: dict[str, tuple[str, tuple[str, ...]]] = {}
_LOCK = threading.Lock()
_TIMEOUT = 2.0
_LIFETIME = 5.0


def lookup_mail(domain: str) -> str:
    """Return mx, a, null_mx, nxdomain, no_mail, or unknown."""
    return _route(domain)[0]


def lookup_mx_hosts(domain: str) -> list[str]:
    """MX hostnames in preference order. Empty when the domain has no usable MX."""
    return list(_route(domain)[1])


def _route(domain: str) -> tuple[str, tuple[str, ...]]:
    host = domain.lower().strip(".")
    with _LOCK:
        cached = _CACHE.get(host)
    if cached:
        return cached
    found = _query(host)
    with _LOCK:
        _CACHE[host] = found
    return found


def _query(domain: str) -> tuple[str, tuple[str, ...]]:
    try:
        import dns.exception
        import dns.resolver
    except ImportError as exc:
        raise RuntimeError("Install dnspython to check whether a domain accepts mail.") from exc

    resolver = dns.resolver.Resolver()
    resolver.lifetime = _LIFETIME
    resolver.timeout = _TIMEOUT
    try:
        answers = resolver.resolve(domain, "MX")
    except dns.resolver.NXDOMAIN:
        return "nxdomain", ()
    except dns.resolver.NoAnswer:
        answers = None
    except (dns.exception.Timeout, dns.resolver.NoNameservers):
        return "unknown", ()
    except Exception:
        return "unknown", ()
    if answers is not None:
        ordered = sorted(answers, key=lambda record: record.preference)
        hosts = []
        for record in ordered:
            exchange = str(record.exchange).rstrip(".").lower()
            if exchange and exchange != ".":
                hosts.append(exchange)
        if not hosts:
            return "null_mx", ()
        return "mx", tuple(hosts)
    for kind in ("A", "AAAA"):
        try:
            resolver.resolve(domain, kind)
            return "a", ()
        except dns.resolver.NXDOMAIN:
            return "nxdomain", ()
        except dns.resolver.NoAnswer:
            continue
        except (dns.exception.Timeout, dns.resolver.NoNameservers):
            return "unknown", ()
        except Exception:
            return "unknown", ()
    return "no_mail", ()
