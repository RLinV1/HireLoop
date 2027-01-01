"""
A company website's own icon, read once and kept in the stack (`company_logos`).

The Jobs page shows the logo an employer uploaded to its job board when the
scraper found one. Otherwise it asks this API for the icon of the company's
own website, by the registered domain the scraper stored
(`job_postings.company_domain`). The first ask reads the site's home page,
keeps the largest icon it finds among its first few (`apple-touch-icon`, `<link rel=icon>`,
`/favicon.ico`, `/apple-touch-icon.png`), measured in pixels, stopping at `SHARP_PX`, and keeps the bytes; every later ask is served from the
table. When no home page can be read (a 403, or a bare domain whose robots.txt
redirects to www), it also tries `/favicon.ico` on `www.<domain>`, under that
host's own robots.txt. So a browser never asks Google, Brandfetch or anyone
else for a logo, and each website is read at most once a month (`HIT_DAYS`). A site with no
usable icon is remembered as a miss and tried again after `MISS_DAYS`; the
page shows the company's initials meanwhile. A miss stored before
`WWW_ICON_FROM` counts as stale, so it is read again once.

A read that could not reach the site (a timeout, a dropped connection, a 5xx,
an unreachable robots.txt, the whole read running past `DEADLINE_S`) is not a
miss: it raises `Unreachable`, nothing is stored, and the domain is tried again
after `RETRY_S`. Until 2026-12-12 such a read was stored as a miss, so one slow
first load (twenty cards each reading a website at once) left those companies
on initials for a week.

Safe to call from a request:

- **Only a domain the Jobs page knows.** The route checks the domain is a
  posting's `company_domain` before anything is read, so the API can't be
  pointed at an arbitrary host.
- **Only public addresses.** Every host, after each redirect, must resolve to
  global IP addresses only (no loopback, private, link-local or metadata
  address), so a domain that points inside the stack's network is refused.
  The request then goes to the address that was checked, with the host name
  kept for Host and TLS, so a DNS answer that changes in between (rebinding)
  reaches nothing.
- **Small, real images only.** At most `MAX_BYTES`, and the bytes must be a
  PNG, JPEG, GIF, WebP, ICO or SVG by their first bytes, whatever the server
  says. An SVG is served with a CSP that stops scripts.
- **robots.txt is honoured**, as every read the scraper makes is, with the
  same user agent (`workit_scraper.web.USER_AGENT`). robots.txt itself is read
  through the same checked, pinned connection (`_Reader.robots_txt`, handed to
  `Robots(get=...)`), never by the scraper's urllib fetch: that resolved the
  name again, so a rebinding domain could send it inside the network.

`COMPANY_LOGOS=0` turns all of it off: no board logo page and no website is
read, and the route answers 404 for every domain (`selfhost/NO-PHONE-HOME.md`).
"""

from __future__ import annotations

import asyncio
import contextlib
import datetime
import html
import io
import ipaddress
import logging
import os
import re
import socket
import struct
import time
import urllib.error
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlsplit

import httpx
from PIL import Image
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scraper.polite import Robots
from workit_scraper.web import USER_AGENT
from workit_scraper.web import origin as web_origin

from app.models.company_logos import Company_Logo
from app.services.page_fetch import _public

logger = logging.getLogger(__name__)

HIT_DAYS = 30
MISS_DAYS = 7
WWW_ICON_FROM = datetime.datetime(2026, 12, 17, 21, tzinfo=datetime.UTC)
SIZED_FROM = datetime.datetime(2026, 12, 24, 22, 21, tzinfo=datetime.UTC)
MIN_PX = 40
SHARP_PX = 128
MAX_PX = 4096
# A site we could not reach is asked again after this long, not after a week.
RETRY_S = 15 * 60
MAX_BYTES = 512 * 1024
MAX_PAGE_BYTES = 1024 * 1024
MAX_REDIRECTS = 4
TIMEOUT_S = 8.0
# The whole read of one website, so a slow site can't hold a request long:
# the web app's logo route waits 30 seconds.
DEADLINE_S = 20.0

# A registered domain as `job_postings.company_domain`'s CHECK allows it.
DOMAIN = re.compile(r"[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+")

_LINK = re.compile(r"<link\b[^>]*>", re.IGNORECASE)
_ATTR = re.compile(r'([a-zA-Z:-]+)\s*=\s*("([^"]*)"|\'([^\']*)\'|([^\s>]+))')


def logos_enabled() -> bool:
    """COMPANY_LOGOS (default on): "0", "off", "false" or "no" reads no logo."""
    return os.environ.get("COMPANY_LOGOS", "").strip().lower() not in {"0", "off", "false", "no"}


class Refused(Exception):
    """A host or answer this module won't read from."""


class Unreachable(Exception):
    """The site could not be read just now (timeout, network, 5xx, robots.txt
    unreachable): worth asking again soon, unlike a site with no icon."""


# Domain -> when (time.monotonic) it may be read again after an `Unreachable`.
# In memory: a restart is a fair moment to try again.
_retry_after: dict[str, float] = {}

#: Logo reads run in a pool of their own, at most this many at once, so a burst
#: of cache misses on the public logo route (each read can take `DEADLINE_S`)
#: never fills the default thread pool that uploads, resume parsing and PDF
#: rendering share. Requests for one domain share one read.
LOGO_READS_AT_ONCE = 4
#: Domains whose read may be waiting or running at once; past this a miss is
#: answered as unreachable (no icon this time, asked again on the next request).
MAX_LOGO_READS_WAITING = 32
_logo_pool = ThreadPoolExecutor(max_workers=LOGO_READS_AT_ONCE, thread_name_prefix="company-logo")
_reading: dict[str, asyncio.Future[tuple[bytes, str] | None]] = {}


def _check_host(host: str) -> str:
    """The address to connect to for `host`, once every address it resolves
    to is public (page_fetch's `_public`: no loopback, private, link-local,
    shared, reserved or multicast address, IPv4-mapped ones included). A bare
    address is refused: a website is read by its name."""
    try:
        ipaddress.ip_address(host)
    except ValueError:
        pass
    else:
        raise Refused(f"a bare address: {host}")
    try:
        infos = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    except OSError as error:
        raise Refused(f"no address: {host}") from error
    addresses = [str(info[4][0]) for info in infos]
    if not addresses or not all(_public(address) for address in addresses):
        raise Refused(f"not a public address: {host}")
    return addresses[0].split("%", 1)[0]


def sniff(data: bytes) -> str | None:
    """The image type of `data` by its first bytes, or None for anything else."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[:4] in (b"\x00\x00\x01\x00", b"\x00\x00\x02\x00"):
        return "image/x-icon"
    head = data[:512].lstrip().lower()
    if head.startswith(b"<svg") or (head.startswith(b"<?xml") and b"<svg" in data[:2048].lower()):
        return "image/svg+xml"
    return None


def largest_frame(content: bytes) -> tuple[bytes, int] | None:
    """An ICO holds one icon at several sizes and a browser may draw the
    smallest, so only its largest sound one is kept, as a PNG or a one-size
    ICO, with its shorter side. None when no frame is sound. Read from the
    headers alone: Pillow decodes a whole ICO just to open it."""
    try:
        frames = [
            struct.unpack_from("<BBBBHHII", content, 6 + 16 * i)
            for i in range(struct.unpack_from("<H", content, 4)[0])
        ]
    except struct.error:
        return None
    for frame in sorted(
        frames, key=lambda f: ((f[0] or 256) * (f[1] or 256), f[5]), reverse=True
    ):
        data = content[frame[7] : frame[7] + frame[6]]
        if len(data) != frame[6]:
            continue
        if sniff(data) == "image/png":
            if side := pixels(data):
                return data, side
            continue
        width, height = frame[0] or 256, frame[1] or 256
        if len(data) > 40 and struct.unpack_from("<Iii", data) == (40, width, 2 * height):
            one = struct.pack("<H", 1) + struct.pack("<BBBBHHII", *frame[:7], 22)
            return content[:4] + one + data, min(width, height)
    return None


def pixels(content: bytes) -> int | None:
    """The shorter side of a PNG, JPEG, GIF or WebP, read from its header, or
    the side it was drawn at when it is a tiny icon blown up."""
    try:
        with Image.open(io.BytesIO(content), formats=("PNG", "JPEG", "GIF", "WEBP")) as image:
            if max(image.size) > MAX_PX:
                return None
            return _blown_up_from(image) or min(image.size)
    except Exception:
        return None


def _blown_up_from(image: Image.Image) -> int | None:
    """16 or 32 when every pixel of the icon is a block of one that size, as
    in EA's 256 px icon. A drawing in a few flat colours can fit that grid and
    still be sharp, so only shaded ones count."""
    side = image.width
    if side != image.height or side > 512:
        return None
    drawn = None
    for tiny in (16, 32):
        if side <= tiny or side % tiny:
            continue
        drawn = drawn or image.convert("RGBA")
        small = drawn.resize((tiny, tiny), Image.Resampling.NEAREST)
        same = small.resize(drawn.size, Image.Resampling.NEAREST).tobytes() == drawn.tobytes()
        if same and len(small.getcolors(tiny * tiny)) > 16:
            return tiny
    return None


def drawable(content: bytes, kind: str) -> tuple[bytes, str, int] | None:
    """The icon as a page should draw it and its shorter side (an SVG counts
    as sharp), or None when it can't be read or is too small to be anything
    but a blur on a job card."""
    if kind == "image/svg+xml":
        return content, kind, SHARP_PX
    if kind == "image/x-icon":
        frame = largest_frame(content)
        if frame is None:
            return None
        content, side = frame
        kind = sniff(content) or kind
    else:
        side = pixels(content) or 0
    return (content, kind, side) if side >= MIN_PX else None


def icon_links(page: str, base: str) -> list[str]:
    """The page's icon links, best first: an apple-touch-icon (180px by
    convention), then `rel=icon` by its largest stated size, an SVG counted as
    large. `/favicon.ico` last, as every browser tries it."""
    found: list[tuple[int, str]] = []
    for tag in _LINK.findall(page):
        attrs = {
            m.group(1).lower(): html.unescape(m.group(3) or m.group(4) or m.group(5) or "")
            for m in _ATTR.finditer(tag)
        }
        rel = attrs.get("rel", "").lower().split()
        href = attrs.get("href", "").strip()
        if not href or href.startswith("data:"):
            continue
        if "apple-touch-icon" in rel or "apple-touch-icon-precomposed" in rel:
            score = 180
        elif "icon" in rel:
            sizes = [int(n) for n in re.findall(r"(\d+)x\d+", attrs.get("sizes", ""))]
            if "svg" in attrs.get("type", "") or href.lower().split("?")[0].endswith(".svg"):
                score = 150
            else:
                score = max(sizes, default=32)
        else:
            continue
        found.append((score, urljoin(base, href)))
    found.sort(key=lambda pair: -pair[0])
    links = [url for _, url in found]
    return [*links, urljoin(base, "/favicon.ico")]


class _Reader:
    """GETs that check every host they reach, connect only to the address
    checked, and honour robots.txt. robots.txt itself is read the same way
    (`robots_txt`), never through the scraper's own urllib fetch, which would
    resolve the name again and could be sent inside the network."""

    def __init__(self, client: httpx.Client, robots: Robots | None = None) -> None:
        self.client = client
        self.robots = robots if robots is not None else Robots(get=self.robots_txt)
        self.deadline = time.monotonic() + DEADLINE_S
        # Why the last read failed, when it failed only for now (a timeout, the
        # network, a 5xx): None when it got an answer, or a lasting refusal.
        self.trouble: str | None = None
        # Origins whose robots.txt could not be read (a 5xx, a refused redirect,
        # not reached): `Robots` then disallows them, a refusal that may pass.
        self.robots_down: set[str] = set()

    def _pinned(self, url: str) -> httpx.Request | None:
        """A GET of `url` sent to the address its host was checked to resolve
        to, or None (with `trouble` set when it may pass) when the address,
        scheme, port or deadline rules it out."""
        if time.monotonic() > self.deadline:
            self.trouble = f"took longer than {DEADLINE_S:.0f}s"
            return None
        parts = urlsplit(url)
        if parts.scheme not in ("http", "https") or not parts.hostname or parts.port not in (None, 80, 443):
            return None
        try:
            address = _check_host(parts.hostname)
        except Refused as why:
            logger.info("Company logo: %s", why)
            if str(why).startswith("no address"):
                self.trouble = str(why)
            return None
        # To the address just checked, with the name kept for Host and TLS
        # (as page_fetch does): a DNS answer that changes between the
        # check and the connect (rebinding) reaches nothing.
        return self.client.build_request(
            "GET",
            httpx.URL(url).copy_with(host=address),
            headers={"host": parts.netloc.rsplit("@", 1)[-1]},
            extensions={"sni_hostname": parts.hostname},
        )

    def get(self, url: str, limit: int) -> tuple[bytes, str] | None:
        """`(body, final url)`, or None for a refusal, an error or a non-200.
        A failure that may pass sets `trouble`; any other clears it."""
        self.trouble = None
        for _ in range(MAX_REDIRECTS + 1):
            request = self._pinned(url)
            if request is None:
                return None
            if not self.robots.allows(url):
                # robots.txt says no, or could not be read: only the second passes.
                if web_origin(url) in self.robots_down:
                    self.trouble = f"robots.txt unreachable for {urlsplit(url).hostname}"
                return None
            try:
                with contextlib.closing(self.client.send(request, stream=True)) as answer:
                    if answer.is_redirect and "location" in answer.headers:
                        url = urljoin(url, answer.headers["location"])
                        continue
                    if answer.status_code != 200:
                        if answer.status_code == 429 or answer.status_code >= 500:
                            self.trouble = f"HTTP {answer.status_code} from {urlsplit(url).hostname}"
                        return None
                    return _body(answer, limit), url
            except _TooBig:
                return None
            except httpx.HTTPError as error:
                self.trouble = f"{type(error).__name__} reading {urlsplit(url).hostname}"
                return None
        return None

    def robots_txt(self, url: str, timeout: float = TIMEOUT_S) -> bytes:
        """robots.txt for `Robots`, in `workit_scraper.web.get`'s shape: the
        body, `HTTPError` for an HTTP status (a 4xx reads as no rules), `OSError`
        when it could not be read (complete disallow). Pinned like `get`, and,
        like `web.get`, it follows a redirect only within the origin. `timeout`
        is the client's own (`TIMEOUT_S`); the read is inside `DEADLINE_S`."""
        origin = web_origin(url)
        try:
            for _ in range(MAX_REDIRECTS + 1):
                request = self._pinned(url)
                if request is None:
                    raise OSError(f"robots.txt not read from {urlsplit(url).hostname}")
                try:
                    with contextlib.closing(self.client.send(request, stream=True)) as answer:
                        if answer.is_redirect and "location" in answer.headers:
                            url = urljoin(url, answer.headers["location"])
                            if web_origin(url) != origin:
                                raise urllib.error.HTTPError(
                                    url, answer.status_code, "refused cross-origin redirect", None, None
                                )
                            continue
                        if not 200 <= answer.status_code < 300:
                            raise urllib.error.HTTPError(
                                url, answer.status_code, "robots.txt", None, None
                            )
                        return _body(answer, MAX_PAGE_BYTES)
                except (_TooBig, httpx.HTTPError) as error:
                    raise OSError(f"robots.txt not read from {urlsplit(url).hostname}") from error
            raise OSError(f"robots.txt redirected too often at {urlsplit(url).hostname}")
        except urllib.error.HTTPError as error:
            if error.code == 429 or not 400 <= error.code < 500:
                self.robots_down.add(origin)
            raise
        except OSError:
            self.robots_down.add(origin)
            raise


def landed(url: str, *, timeout: float = TIMEOUT_S) -> str:
    """Where a GET of `url` ends, in `workit_scraper.web.landed`'s shape, sent
    only to a checked public address. `HTTPError` for an HTTP status or a
    redirect to another origin, `OSError` when it could not be read."""
    origin = web_origin(url)
    with httpx.Client(follow_redirects=False, trust_env=False, timeout=timeout, headers={"User-Agent": USER_AGENT}) as client:
        reader = _Reader(client)
        for _ in range(MAX_REDIRECTS + 1):
            request = reader._pinned(url)
            if request is None:
                raise OSError(f"not read: {urlsplit(url).hostname}")
            try:
                with contextlib.closing(client.send(request, stream=True)) as answer:
                    if answer.is_redirect and "location" in answer.headers:
                        url = urljoin(url, answer.headers["location"])
                        if web_origin(url) == origin:
                            continue
                    if not answer.is_success:
                        raise urllib.error.HTTPError(url, answer.status_code, "page", None, None)
                    return url
            except httpx.HTTPError as error:
                raise OSError(f"not read: {urlsplit(url).hostname}") from error
    raise OSError(f"redirected too often: {urlsplit(url).hostname}")


def pinned_robots_txt(url: str, timeout: float = TIMEOUT_S) -> bytes:
    """robots.txt for a `Robots` that outlives one reader."""
    with httpx.Client(follow_redirects=False, trust_env=False, timeout=timeout, headers={"User-Agent": USER_AGENT}) as client:
        return _Reader(client).robots_txt(url, timeout)


class _TooBig(Exception):
    """An answer longer than its limit."""


def _body(answer: httpx.Response, limit: int) -> bytes:
    """The streamed answer's body, or `_TooBig` past `limit` bytes."""
    body = b""
    for chunk in answer.iter_bytes():
        body += chunk
        if len(body) > limit:
            raise _TooBig
    return body


def fetch_icon(domain: str) -> tuple[bytes, str] | None:
    """`(bytes, content type)` of the website's best icon, or None when the
    site answered and has none. Raises `Unreachable` when its home page could
    not be read just now and no icon was found. Blocking: run it in a thread."""
    if not DOMAIN.fullmatch(domain):
        return None
    with httpx.Client(
        follow_redirects=False,
        timeout=TIMEOUT_S,
        headers={"User-Agent": USER_AGENT, "Accept": "text/html,image/*;q=0.9,*/*;q=0.5"},
    ) as client:
        reader = _Reader(client)
        home = reader.get(f"https://{domain}/", MAX_PAGE_BYTES)
        trouble = reader.trouble
        if home is None:
            home = reader.get(f"https://www.{domain}/", MAX_PAGE_BYTES)
            # Unreachable only if neither address answered for good.
            trouble = trouble and reader.trouble
        if home:
            page, base = home[0].decode("utf-8", "replace"), home[1]
            trouble = None
        else:
            page, base = "", f"https://{domain}/"
        links = icon_links(page, base)
        if not home:
            links.append(f"https://www.{domain}/favicon.ico")
        links = links[:5]
        if home:
            links.append(urljoin(base, "/apple-touch-icon.png"))
        best: tuple[bytes, str, int] | None = None
        for link in dict.fromkeys(links):
            got = reader.get(link, MAX_BYTES)
            icon = drawable(got[0], kind) if got and (kind := sniff(got[0])) else None
            if icon and (best is None or icon[2] > best[2]):
                best = icon
            if best and best[2] >= SHARP_PX:
                break
        if best:
            return best[0], best[1]
    if trouble:
        raise Unreachable(trouble)
    return None


async def _read_icon(domain: str) -> tuple[bytes, str] | None:
    """`fetch_icon` in the logos' own pool, one read per domain at a time.
    Raises `Unreachable` without reading when too many reads are waiting."""
    loop = asyncio.get_running_loop()
    pending = _reading.get(domain)
    if pending is None or pending.get_loop() is not loop:
        if len(_reading) >= MAX_LOGO_READS_WAITING:
            raise Unreachable("too many logo reads at once")
        pending = loop.run_in_executor(_logo_pool, fetch_icon, domain)
        _reading[domain] = pending
        pending.add_done_callback(lambda done: _reading.pop(domain, None) if _reading.get(domain) is done else None)
    # Shielded: one request that gives up must not cancel the read the others wait on.
    return await asyncio.shield(pending)


async def cached_logo(session: AsyncSession, domain: str) -> tuple[bytes, str] | None:
    """The domain's icon as a page should draw it (`drawable`), or None."""
    found = await _kept_logo(session, domain)
    icon = drawable(*found) if found else None
    return icon[:2] if icon else None


def _small(row: Company_Logo) -> bool:
    if not row.content or not row.content_type or row.fetched_at >= SIZED_FROM:
        return False
    icon = drawable(row.content, row.content_type)
    return icon is None or icon[2] < SHARP_PX


async def _kept_logo(session: AsyncSession, domain: str) -> tuple[bytes, str] | None:
    """The domain's icon from `company_logos`, read from its website when there
    is no fresh row. Flushes the row it writes; the route commits. Raises
    `Unreachable`, storing nothing, when the site could not be read just now
    (or was not, within `RETRY_S`) and there is no earlier icon to serve."""
    row = (
        await session.execute(select(Company_Logo).where(Company_Logo.domain == domain))
    ).scalar_one_or_none()
    now = datetime.datetime.now(tz=datetime.UTC)
    if row is not None:
        shown = row.content and row.content_type and drawable(row.content, row.content_type)
        days = HIT_DAYS if shown else MISS_DAYS
        stale_miss = not row.content and row.fetched_at < WWW_ICON_FROM
        if not stale_miss and not _small(row) and row.fetched_at > now - datetime.timedelta(days=days):
            return (row.content, row.content_type) if row.content and row.content_type else None
    if not logos_enabled():
        return None
    old = (row.content, row.content_type) if row is not None and row.content and row.content_type else None
    if _retry_after.get(domain, 0.0) > time.monotonic():
        if old:
            return old
        raise Unreachable("tried a moment ago")
    if domain not in _reading and len(_reading) >= MAX_LOGO_READS_WAITING:
        # Busy, not broken: no pause is set, so the next request reads it.
        if old:
            return old
        raise Unreachable("too many logo reads at once")
    try:
        found = await _read_icon(domain)
    except Exception as error:
        why = str(error) if isinstance(error, Unreachable) else "the read failed"
        logger.warning(
            "Company logo for %s not read (%s); trying again in %d minutes",
            domain, why, RETRY_S // 60, exc_info=not isinstance(error, Unreachable),
        )
        _retry_after[domain] = time.monotonic() + RETRY_S
        if old:
            return old
        raise Unreachable(why) from error
    _retry_after.pop(domain, None)
    if found is None:
        logger.info("Company logo for %s: the site has no usable icon", domain)
    if found is None and row is not None and row.content:
        # A site that answered once and fails now keeps its old icon a while.
        content, kind = row.content, row.content_type
    else:
        content, kind = found if found else (None, None)
    values = {"domain": domain, "content": content, "content_type": kind, "fetched_at": now}
    await session.execute(
        insert(Company_Logo)
        .values(**values)
        .on_conflict_do_update(index_elements=["domain"], set_=values)
    )
    await session.flush()
    return (content, kind) if content and kind else None
