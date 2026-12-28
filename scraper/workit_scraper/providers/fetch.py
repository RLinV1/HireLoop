"""The requests a reader makes, through `web`, and the dates they carry. Readers
call these through the module (`fetch._get_json`), so a test that swaps one
swaps it for every reader."""

from __future__ import annotations

import json
import sys
import threading
import time
import urllib.error
from collections.abc import Callable
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit
from urllib.request import OpenerDirector

from workit_scraper import web
from workit_scraper.providers.model import BoardNotFound, Provider, Refused

TIMEOUT_S = 25
#: A 429 holds every request to its host (`_hold`): for its Retry-After, else
#: HOLD_FIRST seconds, doubling on each 429 after the hold is up, to HOLD_LONGEST.
HOLD_FIRST = 1.0
HOLD_LONGEST = 60.0

#: Keyed by `polite._pace_key`: when each held host may be asked again, on
#: `time.monotonic`, and how long its last hold was.
_holds: dict[str, tuple[float, float]] = {}
_holding = threading.Lock()
_refusals: dict[str, int] = {}
_challenged: set[str] = set()
_slots: dict[str, float] = {}

_retries = 0
_retries_lock = threading.Lock()


def retry_count() -> int:
    """Total retries (429 + 5xx) since import."""
    with _retries_lock:
        return _retries


def _get_json(url: str) -> object:
    """GET and parse JSON, with one retry on a 5xx, a 429 or an explicit Retry-After.
    A 429 also holds every request to its host for a while (`_hold`), and a
    provider with `refusal_waits` asks again once for each of them.

    A 404 becomes `BoardNotFound`; every other failure propagates, because a board
    we could not read is not a board we know anything about. A paged reader turns
    one after its first request into `Incomplete`: a page that is not there says
    nothing about the board.
    """
    return _json(url, lambda: web.get(url, timeout=TIMEOUT_S))


def _post_json(
    url: str,
    payload: object,
    headers: dict[str, str] | None = None,
    opener: OpenerDirector | None = None,
) -> object:
    """`_get_json` for a POST: Workday's and TikTok's lists. `headers` adds any a
    search needs (TikTok's `website-path`), `opener` a session's cookies."""
    extra = {"opener": opener} if opener else {}
    return _json(url, lambda: web.post(url, payload, timeout=TIMEOUT_S, headers=headers, **extra))


def _get_text(url: str, opener: OpenerDirector | None = None) -> str:
    """`_get_json` for a page that is not JSON: iCIMS's sitemap and job pages,
    SuccessFactors' search and job pages."""
    extra = {"opener": opener} if opener else {}
    body = _fetched(url, lambda: web.get(url, timeout=TIMEOUT_S, **extra))
    return body.decode("utf-8", "replace")


def _json(url: str, fetch: Callable[[], bytes]) -> object:
    return json.loads(_fetched(url, fetch))


def _fetched(url: str, fetch: Callable[[], bytes]) -> bytes:
    global _retries
    host = _host(url)
    servers = _servers(url)
    origin = web.origin(url)
    provider = _provider(host)
    waits = provider.refusal_waits if provider else ()
    attempt = 0
    while True:
        attempt += 1
        if attempt > 1:
            with _retries_lock:
                _retries += 1
        if origin in _challenged:
            raise Refused(f"{origin} returned a security challenge")
        _wait_out(host, provider.delay_s if provider else None)
        if origin in _challenged:
            raise Refused(f"{origin} returned a security challenge")
        if _refused_out(provider, servers):
            raise Refused(f"{servers} refused {_refusals[servers]} requests in a row")
        try:
            body = fetch()
        except urllib.error.HTTPError as error:
            with _holding:
                _refusals[servers] = _refusals.get(servers, 0) + 1 if error.code == 429 else 0
            if (error.headers or {}).get("cf-mitigated") == "challenge":
                _challenged.add(origin)
                raise Refused(f"{origin} returned a security challenge") from error
            if error.code == 404:
                raise BoardNotFound(url) from error
            retry_after = error.headers.get("Retry-After") if error.headers else None
            if error.code == 429 and waits:
                stated = _retry_delay(retry_after)
                if stated is not None:
                    _hold(host, retry_after)
                if attempt > len(waits):
                    raise Refused(f"{host} refused {attempt} times") from error
                if stated is None:
                    time.sleep(waits[attempt - 1])
                continue
            if error.code == 429:
                _hold(host, retry_after)
            if attempt >= 2 or (error.code < 500 and error.code != 429 and not retry_after):
                raise
            if error.code != 429:
                time.sleep(
                    min(float(retry_after), 30) if retry_after and retry_after.isdigit() else 2
                )
            continue
        with _holding:
            _refusals[servers] = 0
        _release(host)
        return body


def _provider(host: str) -> Provider | None:
    from workit_scraper.providers.registry import PROVIDERS

    return next((p for p in PROVIDERS.values() if p.subdomains == host), None)


def given_up(ats: str, token: str) -> bool:
    from workit_scraper.providers.registry import PROVIDERS, listing_url

    provider = PROVIDERS.get(ats)
    if provider is None or provider.refusal_limit is None:
        return False
    return _refused_out(provider, _servers(listing_url(ats, token)))


def _refused_out(provider: Provider | None, servers: str) -> bool:
    limit = provider.refusal_limit if provider else None
    return limit is not None and _refusals.get(servers, 0) >= limit


def _servers(url: str) -> str:
    return (urlsplit(url).hostname or "").partition(".")[2]


def reset_refusals() -> None:
    _refusals.clear()
    _challenged.clear()


def _host(url: str) -> str:
    # Imported here: polite reads PROVIDERS, which is still being built when this
    # module is first imported.
    from workit_scraper.polite import _pace_key

    return _pace_key(web.origin(url))


def _retry_delay(value: str | None) -> float | None:
    if not value:
        return None
    if value.isascii() and value.isdecimal():
        return float(value)
    try:
        retry_at = parsedate_to_datetime(value)
    except (ValueError, OverflowError):
        return None
    if retry_at.tzinfo is None:
        retry_at = retry_at.replace(tzinfo=UTC)
    return max(0, (retry_at - datetime.now(UTC)).total_seconds())


def _hold(host: str, retry_after: str | None) -> None:
    """Hold every request to `host` after it answered 429, as Freehire does.

    One 429 used to cost only the board that got it: its one retry, two seconds
    later, while the lane's other workers kept asking the same host. A Workday
    tenant's 429 now holds all of myworkdayjobs.com, which shares one pace
    (`polite.SHARED_PACE`). A 429 during a hold is the same burst, so it counts
    once and does not lengthen it. A provider that names its waits
    (`Provider.refusal_waits`) holds its host only for a Retry-After.
    """
    now = time.monotonic()
    with _holding:
        until, length = _holds.get(host, (0.0, 0.0))
        if until > now:
            return
        if (stated := _retry_delay(retry_after)) is not None:
            length = stated
        else:
            length = min(length * 2, HOLD_LONGEST) if length else HOLD_FIRST
        _holds[host] = (now + length, length)
    print(f"  ~  {host}: 429, every request there waits {length:.0f}s", file=sys.stderr)


def _wait_out(host: str, delay: float | None = None) -> None:
    while True:
        with _holding:
            now = time.monotonic()
            at = _holds.get(host, (0.0, 0.0))[0]
            if at - now > HOLD_LONGEST:
                raise Refused(f"{host} requested a longer pause")
            if at <= now:
                if not delay:
                    return
                at = _slots.get(host, 0.0)
                if at <= now:
                    _slots[host] = now + delay
                    return
        time.sleep(at - now)


def _release(host: str) -> None:
    """A success after the hold is up starts the next hold at HOLD_FIRST again. One
    from a request sent before the hold began leaves the hold alone."""
    with _holding:
        if (held := _holds.get(host)) and held[0] <= time.monotonic():
            del _holds[host]


def _iso(value: object) -> str | None:
    """Normalise a provider timestamp to an ISO 8601 UTC string, or None.

    Greenhouse and Ashby send ISO strings. Lever sends epoch milliseconds, and sends
    them as an int in some records and a numeric string in others -- so this accepts
    `object` and narrows, rather than trusting either provider's type discipline.
    Workable and BambooHR send a bare date ("2026-05-29") and Recruitee
    "2026-10-08 10:34:56 UTC": a time with no zone is UTC, never this machine's.
    """
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return None
    # A timestamp out of range (or NaN) is one bad record, not a failed board.
    try:
        if isinstance(value, int | float):
            return datetime.fromtimestamp(value / 1000, UTC).isoformat()
        if not isinstance(value, str):
            return None
        if value.isdigit():
            return datetime.fromtimestamp(int(value) / 1000, UTC).isoformat()
    except (OSError, OverflowError, ValueError):
        return None
    try:
        parsed = datetime.fromisoformat(value.removesuffix(" UTC"))
    except ValueError:
        return None
    return (parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)).astimezone(UTC).isoformat()
