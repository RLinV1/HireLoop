"""The one way this package makes an HTTP request.

Every request carries our User-Agent, and none follows a redirect to another
origin: robots.txt is checked per origin, so a redirect elsewhere would land us
somewhere we never asked permission to be. Almost everything is a GET; Workday's
careers pages list a board with a POST of a JSON search (`post`), so that is here
too, under the same rules.
"""

from __future__ import annotations

import json
import ssl
import sys
import threading
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit

USER_AGENT = "hireloop-scraper/0.1 (+https://github.com/RLinV1/HireLoop)"

MAX_BODY = 50 * 1024 * 1024  # 50 MB; a normal page is under 1 MB
_CHUNK = 64 * 1024


def origin(url: str) -> str:
    parts = urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}"


class _SameOriginRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if origin(newurl) != origin(req.full_url):
            raise urllib.error.HTTPError(
                newurl, code, f"refused cross-origin redirect to {newurl}", headers, fp
            )
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _context() -> ssl.SSLContext:
    """Python's default certificate checks, without the expired roots Windows
    keeps: OpenSSL picks one of those over a good root of the same name, and then
    refuses a site whose own certificate is fine (every Workday board, 2026-12-27)."""
    context = ssl.create_default_context()
    if sys.platform != "win32":
        return context
    roots = zip(context.get_ca_certs(), context.get_ca_certs(binary_form=True), strict=True)
    now = time.time()
    good = [der for root, der in roots if ssl.cert_time_to_seconds(root["notAfter"]) > now]
    return ssl.create_default_context(cadata=b"".join(good))


_TLS = _context()
_OPENER = urllib.request.build_opener(
    _SameOriginRedirects, urllib.request.HTTPSHandler(context=_TLS)
)

_lock = threading.Lock()
_requests = 0
_received_bytes = 0


def stats() -> dict[str, int]:
    """Thread-safe snapshot of request and byte counters since import. `requests`
    counts every request sent, failed ones (429, 5xx, 404, timeouts) included;
    `received_bytes` counts the bodies of the ones that succeeded."""
    with _lock:
        return {"requests": _requests, "received_bytes": _received_bytes}


def cookie_opener() -> urllib.request.OpenerDirector:
    """An opener that keeps one board read's cookies, for a list that answers only
    within the session its search page started (BrassRing). Same redirect rule."""
    return urllib.request.build_opener(
        _SameOriginRedirects,
        urllib.request.HTTPSHandler(context=_TLS),
        urllib.request.HTTPCookieProcessor(),
    )


def _send(
    request: urllib.request.Request,
    timeout: float,
    opener: urllib.request.OpenerDirector | None = None,
) -> bytes:
    """Open `request` and return the body, counting it before it is sent, so a
    request that raises is still counted."""
    global _requests, _received_bytes
    with _lock:
        _requests += 1
    with (opener or _OPENER).open(request, timeout=timeout) as response:
        chunks: list[bytes] = []
        total = 0
        while True:
            chunk = response.read(_CHUNK)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_BODY:
                raise ValueError(f"response body exceeds {MAX_BODY} bytes")
            chunks.append(chunk)
        body = b"".join(chunks)
    with _lock:
        _received_bytes += len(body)
    return body


def get(
    url: str,
    *,
    timeout: float,
    headers: dict[str, str] | None = None,
    opener: urllib.request.OpenerDirector | None = None,
) -> bytes:
    """GET `url` and return the body. HTTP errors propagate as `HTTPError`."""
    request = urllib.request.Request(url, headers={**(headers or {}), "User-Agent": USER_AGENT})
    return _send(request, timeout, opener)


def landed(url: str, *, timeout: float) -> str:
    """GET `url` and return the address it ended at, without reading the body."""
    global _requests
    with _lock:
        _requests += 1
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with _OPENER.open(request, timeout=timeout) as response:
        return response.geturl()


def post(
    url: str,
    payload: object,
    *,
    timeout: float,
    headers: dict[str, str] | None = None,
    opener: urllib.request.OpenerDirector | None = None,
) -> bytes:
    """POST `payload` as JSON to `url` and return the body. HTTP errors propagate
    as `HTTPError`. Same User-Agent and same-origin rule as `get`; `headers` adds
    any a provider's search needs (TikTok's `website-path`)."""
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        method="POST",
        headers={
            "User-Agent": USER_AGENT,
            "Content-Type": "application/json",
            "Accept": "application/json",
            **(headers or {}),
        },
    )
    return _send(request, timeout, opener)
