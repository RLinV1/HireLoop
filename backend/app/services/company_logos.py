"""
A company website's own icon, read once and kept in the stack (`company_logos`).

The Jobs page shows the logo an employer uploaded to its job board when the
scraper found one. Otherwise it asks this API for the icon of the company's
own website, by the registered domain the scraper stored
(`job_postings.company_domain`). The first ask reads the site's home page,
picks its best icon (`apple-touch-icon`, then the largest `<link rel=icon>`,
then `/favicon.ico`) and keeps the bytes; every later ask is served from the
table. So a browser never asks Google, Brandfetch or anyone else for a logo,
and each website is read at most once a month (`HIT_DAYS`). A site with no
usable icon is remembered as a miss and tried again after `MISS_DAYS`; the
page shows the company's initials meanwhile.

Safe to call from a request:

- **Only a domain the Jobs page knows.** The route checks the domain is a
  posting's `company_domain` before anything is read, so the API can't be
  pointed at an arbitrary host.
- **Only public addresses.** Every host, after each redirect, must resolve to
  global IP addresses only (no loopback, private, link-local or metadata
  address), so a domain that points inside the stack's network is refused.
- **Small, real images only.** At most `MAX_BYTES`, and the bytes must be a
  PNG, JPEG, GIF, WebP, ICO or SVG by their first bytes, whatever the server
  says. An SVG is served with a CSP that stops scripts.
- **robots.txt is honoured**, as every read the scraper makes is, with the
  same user agent (`workit_scraper.web.USER_AGENT`).

`COMPANY_LOGOS=0` turns all of it off: no board logo page and no website is
read, and the route answers 404 for every domain (`selfhost/NO-PHONE-HOME.md`).
"""

from __future__ import annotations

import asyncio
import datetime
import html
import ipaddress
import logging
import os
import re
import socket
import time
from urllib.parse import urljoin, urlsplit

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scraper.polite import Robots
from workit_scraper.web import USER_AGENT

from app.models.company_logos import Company_Logo

logger = logging.getLogger(__name__)

HIT_DAYS = 30
MISS_DAYS = 7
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


def _check_host(host: str) -> None:
    """Refuse a host that resolves to anything but public addresses."""
    try:
        infos = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    except OSError as error:
        raise Refused(f"no address: {host}") from error
    for info in infos:
        address = ipaddress.ip_address(info[4][0])
        if not address.is_global:
            raise Refused(f"not a public address: {host}")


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
    """GETs that check every host they reach and honour robots.txt."""

    def __init__(self, client: httpx.Client, robots: Robots) -> None:
        self.client = client
        self.robots = robots
        self.deadline = time.monotonic() + DEADLINE_S

    def get(self, url: str, limit: int) -> tuple[bytes, str] | None:
        """`(body, final url)`, or None for a refusal, an error or a non-200."""
        for _ in range(MAX_REDIRECTS + 1):
            if time.monotonic() > self.deadline:
                return None
            parts = urlsplit(url)
            if parts.scheme not in ("http", "https") or not parts.hostname or parts.port not in (None, 80, 443):
                return None
            try:
                _check_host(parts.hostname)
            except Refused as why:
                logger.info("Company logo: %s", why)
                return None
            if not self.robots.allows(url):
                return None
            try:
                with self.client.stream("GET", url) as answer:
                    if answer.is_redirect and "location" in answer.headers:
                        url = urljoin(url, answer.headers["location"])
                        continue
                    if answer.status_code != 200:
                        return None
                    body = b""
                    for chunk in answer.iter_bytes():
                        body += chunk
                        if len(body) > limit:
                            return None
                    return body, url
            except httpx.HTTPError:
                return None
        return None


def fetch_icon(domain: str) -> tuple[bytes, str] | None:
    """`(bytes, content type)` of the website's best icon, or None. Blocking:
    run it in a thread."""
    if not DOMAIN.fullmatch(domain):
        return None
    with httpx.Client(
        follow_redirects=False,
        timeout=TIMEOUT_S,
        headers={"User-Agent": USER_AGENT, "Accept": "text/html,image/*;q=0.9,*/*;q=0.5"},
    ) as client:
        reader = _Reader(client, Robots())
        home = reader.get(f"https://{domain}/", MAX_PAGE_BYTES) or reader.get(
            f"https://www.{domain}/", MAX_PAGE_BYTES
        )
        if home:
            page, base = home[0].decode("utf-8", "replace"), home[1]
        else:
            page, base = "", f"https://{domain}/"
        for link in icon_links(page, base)[:5]:
            got = reader.get(link, MAX_BYTES)
            if got and (kind := sniff(got[0])):
                return got[0], kind
    return None


async def cached_logo(session: AsyncSession, domain: str) -> tuple[bytes, str] | None:
    """The domain's icon from `company_logos`, read from its website when there
    is no fresh row. Flushes the row it writes; the route commits."""
    row = (
        await session.execute(select(Company_Logo).where(Company_Logo.domain == domain))
    ).scalar_one_or_none()
    now = datetime.datetime.now(tz=datetime.UTC)
    if row is not None:
        days = HIT_DAYS if row.content else MISS_DAYS
        if row.fetched_at > now - datetime.timedelta(days=days):
            return (row.content, row.content_type) if row.content and row.content_type else None
    if not logos_enabled():
        return None
    try:
        found = await asyncio.to_thread(fetch_icon, domain)
    except Exception:
        logger.warning("Company logo for %s not read", domain, exc_info=True)
        found = None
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
