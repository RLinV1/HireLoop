"""robots.txt and pacing: the part of a scrape that keeps us a guest.

`Robots` reads an origin's robots.txt the first time a worker asks about it, once,
paced like any other request, so a slow site holds one worker of one lane and the
run's deadlines still apply. A caller may name origins to read up front instead, one
after another on its own thread: only for a few fixed hosts (`build_boards.py`),
never for company hosts, whose outage then holds the whole run.
"""

from __future__ import annotations

import math
import re
import string
import threading
import time
import urllib.error
from collections.abc import Callable, Iterable
from typing import NamedTuple
from urllib.parse import quote, urlsplit
from urllib.robotparser import RobotFileParser

from workit_scraper import web
from workit_scraper.providers import PROVIDERS, BoardNotFound, Refused, fetch

#: Minimum gap between requests to one origin when its robots.txt names no Crawl-delay.
DEFAULT_DELAY_S = 0.1

#: The longest Crawl-delay we wait between two requests to one origin. An origin
#: whose robots.txt asks for more is not read this run (`Robots.allows` says no),
#: never read faster than it asked: a pace is a sleep that holds a worker and the
#: origin's lock, and no run deadline can cut a sleep short, so an unbounded
#: "Crawl-delay: 86400" would hold a lane for a day.
MAX_CRAWL_DELAY_S = 60.0

#: How much of a robots.txt is read: Google's limit of 500 KiB (RFC 9309 section
#: 2.5 asks for at least 500 KiB), and at most this many lines of it. The rest is
#: ignored, as Google ignores it, so a huge file can't stall a run or the API.
MAX_ROBOTS_BYTES = 500 * 1024
MAX_ROBOTS_LINES = 50_000

#: Providers that give each company its own subdomain (`acme.bamboohr.com`,
#: `Provider.subdomains`): one origin, and one robots.txt, per board, but one
#: provider's servers behind them all. Their origins share one pace, so a lane of
#: eight workers reads BambooHR as gently as it reads Greenhouse's single host,
#: not eight hosts' worth.
SHARED_PACE = tuple(p.subdomains for p in PROVIDERS.values() if p.subdomains)

#: Hosts whose paths are case-insensitive, so their robots.txt is too
#: (`Provider.case_blind`: Workday).
FOLD_CASE = tuple(p.subdomains for p in PROVIDERS.values() if p.subdomains and p.case_blind)


_DELAYS = {p.subdomains: p.delay_s for p in PROVIDERS.values() if p.subdomains and p.delay_s}


def _pace_key(origin: str) -> str:
    host = urlsplit(origin).hostname or ""
    return next((domain for domain in SHARED_PACE if host.endswith(f".{domain}")), origin)


def _folds(origin: str) -> bool:
    host = urlsplit(origin).hostname or ""
    return any(host.endswith(f".{domain}") for domain in FOLD_CASE)


_PLAIN = frozenset(string.ascii_letters + string.digits + "-._~!&'()+,/:;=@[]")
_OCTET = re.compile("%([0-9A-Fa-f]{2})")
_TOKEN = re.compile("[A-Za-z_-]*")


def _octet(match: re.Match[str]) -> str:
    char = chr(int(match[1], 16))
    return char if char in _PLAIN else match[0].upper()


def _canonical(text: str) -> str:
    return _OCTET.sub(_octet, quote(text, safe="!#$&'()*+,/:;=?@[]%", errors="replace"))


class _Rule(NamedTuple):
    length: int
    allow: bool
    parts: list[str]
    anchored: bool

    def matches(self, path: str) -> bool:
        first, *rest = self.parts
        if not path.startswith(first):
            return False
        at = len(first)
        if not rest:
            return not self.anchored or at == len(path)
        *middle, last = rest
        for part in middle:
            found = path.find(part, at)
            if found < 0:
                return False
            at = found + len(part)
        if self.anchored:
            return path.endswith(last) and len(path) - len(last) >= at
        return path.find(last, at) >= 0


def _rule(pattern: str, allow: bool) -> _Rule:
    anchored = pattern.endswith("$")
    body = _canonical(pattern.removesuffix("$")).replace("$", "%24")
    return _Rule(len(body) + anchored, allow, body.split("*"), anchored)


def _groups(lines: list[str]) -> list[tuple[set[str], list[_Rule]]]:
    groups: list[tuple[set[str], list[_Rule]]] = []
    in_rules = True
    for line in lines:
        field, colon, value = line.lstrip("\ufeff").split("#", 1)[0].partition(":")
        if not colon:
            continue
        field, value = field.strip().lower(), value.strip()
        if field == "user-agent":
            if in_rules:
                groups.append((set(), []))
                in_rules = False
            star = value.split()[:1] == ["*"]
            groups[-1][0].add("*" if star else _TOKEN.match(value)[0].lower())
        elif groups and field in ("allow", "disallow"):
            in_rules = True
            if value:
                groups[-1][1].append(_rule(value, field == "allow"))
    return groups


class _Rules(RobotFileParser):
    """A robots.txt, matched as RFC 9309 says, with its Crawl-delay read as
    seconds, fractions kept.

    urllib's parser takes a Crawl-delay of digits only, so "Crawl-delay: 1.5" read
    as none and the origin was paced at `DEFAULT_DELAY_S`. The group is chosen as
    urllib chooses it: the one naming our exact agent, else the first naming part
    of our product token, else `*`. Only the chosen group's delay counts.
    """

    def parse(self, lines: Iterable[str]) -> None:
        # urllib's own parser is never run: `can_fetch` and `crawl_delay` read
        # only `_groups` and `_delays`, and on Python 3.13 urllib merges
        # repeated agents in a way that took minutes on a hostile file (the
        # API reads robots.txt for a company logo, a public route).
        lines = list(lines)[:MAX_ROBOTS_LINES]
        self._delays = _crawl_delays(lines)
        self._groups = _groups(lines)
        self.modified()

    def can_fetch(self, useragent: str, url: str) -> bool:
        parts = urlsplit(url)
        path = parts.path or "/"
        if path == "/robots.txt":
            return True
        if parts.query or url.partition("#")[0].endswith("?"):
            path = f"{path}?{parts.query}"
        path = _canonical(path).replace("*", "%2A").replace("$", "%24")
        token = useragent.split("/")[0].strip().lower()
        names = {token, token.removesuffix("-scraper")}
        ours = [rules for agents, rules in self._groups if names & agents]
        ours = ours or [rules for agents, rules in self._groups if "*" in agents]
        matched = (
            (rule.length, rule.allow) for rules in ours for rule in rules if rule.matches(path)
        )
        return max(matched, default=(0, True))[1]

    def crawl_delay(self, useragent: str) -> float | None:
        delays: dict[str, float | None] = getattr(self, "_delays", {})
        name = useragent.lower()
        if name in delays:
            return delays[name]
        token = name.split("/")[0]
        for agent, seconds in delays.items():
            if agent and agent != "*" and agent in token:
                return seconds
        return delays.get("*")


def _crawl_delays(lines: Iterable[str]) -> dict[str, float | None]:
    """Each user agent a robots.txt names, with its group's Crawl-delay in seconds
    (None when the group states none, or no number). A group is its run of
    User-agent lines and the rules after them, as urllib reads it; an agent named in
    two groups keeps the first delay stated.

    Linear in the file's length: each group's first Crawl-delay is found once and
    given to its agents when the group ends, where a loop over the group's agents
    for every rule line took tens of seconds on a large file."""
    delays: dict[str, float | None] = {}
    agents: list[str] = []
    stated: float | None = None
    in_rules = False

    def close() -> None:
        if stated is None:
            return
        for agent in agents:
            if delays[agent] is None:
                delays[agent] = stated

    for line in lines:
        field, colon, value = line.split("#", 1)[0].partition(":")
        if not colon:
            continue
        field, value = field.strip().lower(), value.strip()
        if field == "user-agent":
            if in_rules:
                close()
                agents, stated, in_rules = [], None, False
            agents.append(value.lower())
            delays.setdefault(value.lower(), None)
        elif agents and field in ("allow", "disallow", "crawl-delay", "request-rate"):
            in_rules = True
            if field == "crawl-delay" and stated is None:
                stated = _seconds(value)
    if in_rules:
        close()
    return delays


def _seconds(value: str) -> float | None:
    try:
        seconds = float(value)
    except ValueError:
        return None
    return seconds if math.isfinite(seconds) and seconds >= 0 else None


#: How robots.txt is fetched: `web.get`'s shape. It returns the body, raises
#: `HTTPError` for an HTTP status and `OSError` or `ValueError` when the file
#: could not be read at all.
Get = Callable[..., bytes]


def _read_robots(origin: str, get: Get | None = None) -> RobotFileParser:
    """The origin's rules. Raises when it must be treated as disallowing us.

    RFC 9309 section 2.3.1: a 4xx means there are no rules. A 5xx, or a robots.txt we
    could not reach at all, means assume complete disallow -- an outage is not
    permission. Nor is a 429: a provider with `refusal_waits` (Workday) is asked
    again, then raises `Refused`. Read as no rules, a refused robots.txt let us read
    careers sites whose rules forbid it (Thales, 2026-12-28).
    Fetched through `web.get` rather than RobotFileParser.read(), because some
    hosts 403 the default urllib agent and a 403 here would read as "no rules".
    A caller that must reach a host only by a checked address (the API's logo
    reader) passes its own `get`.
    """
    parser = _Rules()
    url = f"{origin}/robots.txt"
    provider = fetch._provider(_pace_key(origin))

    def read() -> bytes:
        return (get or web.get)(url, timeout=15)

    try:
        body = fetch._fetched(url, read) if provider and provider.refusal_waits else read()
    except BoardNotFound:
        parser.parse([])
        return parser
    except urllib.error.HTTPError as error:
        if 400 <= error.code < 500 and error.code != 429:
            parser.parse([])
            return parser
        raise
    text = body[:MAX_ROBOTS_BYTES].decode("utf-8", "replace")
    parser.parse((text.lower() if _folds(origin) else text).splitlines())
    return parser


def _too_slow(parser: RobotFileParser) -> bool:
    """Whether the Crawl-delay that names us is longer than `MAX_CRAWL_DELAY_S`."""
    stated = parser.crawl_delay(web.USER_AGENT)
    return stated is not None and float(stated) > MAX_CRAWL_DELAY_S


class Robots:
    """robots.txt per origin, fetched once per run: the URLs given up front, and any
    other origin the first time it is asked about. `get` replaces `web.get` for
    reading the files (see `_read_robots`)."""

    def __init__(self, urls: Iterable[str] = (), get: Get | None = None) -> None:
        self._get = get
        self._unread: dict[str, Exception] = {}
        origins = {web.origin(url) for url in urls}
        self._parsers = {origin: self._read(origin) for origin in origins}
        self._locks = {_pace_key(origin): threading.Lock() for origin in origins}
        # One per origin read late, so two workers asking at once read it once.
        # `dict.setdefault` is atomic, which is all the guarding these need.
        self._reading: dict[str, threading.Lock] = {}

    def _read(self, origin: str) -> RobotFileParser | None:
        try:
            parser = _read_robots(origin, self._get)
        except (OSError, ValueError, Refused) as error:
            self._unread[origin] = error
            return None
        self._unread.pop(origin, None)
        return parser

    def _rules(self, origin: str) -> RobotFileParser | None:
        if origin not in self._parsers:
            with self._reading.setdefault(origin, threading.Lock()):
                if origin not in self._parsers:
                    self._wait(origin, None)
                    parser = self._read(origin)
                    if isinstance(self._unread.get(origin), Refused):
                        return None
                    self._parsers[origin] = parser
        return self._parsers[origin]

    def unread(self, url: str) -> Exception | None:
        return self._unread.get(web.origin(url))

    def allows(self, url: str) -> bool:
        """Whether robots.txt lets us read `url` this run. No when the file says
        so, could not be read, or asks for a Crawl-delay over `MAX_CRAWL_DELAY_S`
        (the board is skipped with reason "robots.txt" and tried next run)."""
        origin = web.origin(url)
        parser = self._rules(origin)
        return (
            parser is not None
            and not _too_slow(parser)
            and parser.can_fetch(web.USER_AGENT, url.lower() if _folds(origin) else url)
        )

    def pace(self, url: str) -> None:
        """Hold the origin's lock for its Crawl-delay, or for our own default.

        Every origin is paced, not only those that publish a Crawl-delay: Greenhouse
        publishes none, and at eight in flight against ~130 ms responses we would run
        at roughly 60 requests a second across a 1,800-board sweep. DEFAULT_DELAY_S
        caps each origin near ten requests a second, and each `SHARED_PACE` provider
        as a whole.
        """
        origin = web.origin(url)
        self._wait(origin, self._rules(origin))

    def _wait(self, origin: str, parser: RobotFileParser | None) -> None:
        stated = parser.crawl_delay(web.USER_AGENT) if parser else None
        # Capped as a backstop: `allows` already refuses an origin that asks for
        # more, but a caller that paces without asking must not sleep for a day.
        delay = min(float(stated), MAX_CRAWL_DELAY_S) if stated else DEFAULT_DELAY_S
        key = _pace_key(origin)
        with self._locks.setdefault(key, threading.Lock()):
            time.sleep(max(delay, _DELAYS.get(key, 0.0)))
