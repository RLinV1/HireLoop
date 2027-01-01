"""Which postings their employer has closed, asked of each posting's own page.

A board read closes the jobs a board stops listing. This covers the rest: a public
list can keep naming a job for weeks after it closes, and a board can stop answering.
Only a clear answer counts: "not found", or a hiring system's marked page (`MARKS`).
Dover answers the same page either way, so its jobs are looked up in the list of open
jobs its sitemap publishes. A site that answers 200 for a closed job goes unnoticed."""

from __future__ import annotations

import concurrent.futures
import logging
import re
import time
import urllib.error
from collections import defaultdict
from collections.abc import Callable, Iterable
from urllib.parse import parse_qs, urlsplit

from . import web
from .polite import Robots

logger = logging.getLogger(__name__)

SKIPPED = ("jobright.ai", "myworkdayjobs.com", "myworkdaysite.com")
DOVER = frozenset({"app.dover.io", "app.dover.com", "jobs.dover.com"})
DOVER_OPEN = "https://jobs.dover.com/feed/jobs_sitemap"
MARKS = {
    "apply.workable.com": "not_found",
    "boards.greenhouse.io": "error",
    "job-boards.greenhouse.io": "error",
}
TIMEOUT_S = 10
UNTIL_S = 600
WORKERS = 8
ENOUGH = 4
Land = Callable[..., str]
_ID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")


def host(url: str) -> str:
    return (urlsplit(url).hostname or "").lower()


def can_ask(url: str) -> bool:
    site = host(url)
    return urlsplit(url).scheme == "https" and not any(
        site == skipped or site.endswith(f".{skipped}") for skipped in SKIPPED
    )


def page_gone(url: str, robots: Robots, land: Land) -> bool | None:
    try:
        if not robots.allows(url):
            return None
        robots.pace(url)
        query = parse_qs(urlsplit(land(url, timeout=TIMEOUT_S)).query)
    except urllib.error.HTTPError as error:
        return True if error.code in (404, 410) else None
    except Exception:
        return None
    return query.get(MARKS.get(host(url), "")) == ["true"]


def _believable(answers: dict[str, bool]) -> bool:
    return len(answers) < ENOUGH or sum(answers.values()) * 2 <= len(answers)


def _ask_pages(urls: list[str], robots: Robots, land: Land, until: float) -> dict[str, bool]:
    answers: dict[str, bool] = {}
    for url in urls:
        if time.monotonic() > until:
            break
        gone = page_gone(url, robots, land)
        if gone is not None:
            answers[url] = gone
    return answers


def _ask_dover(urls: list[str], robots: Robots) -> dict[str, bool]:
    try:
        if not robots.allows(DOVER_OPEN):
            return {}
        robots.pace(DOVER_OPEN)
        listed = set(_ID.findall(web.get(DOVER_OPEN, timeout=TIMEOUT_S).decode("utf-8", "replace")))
    except Exception:
        return {}
    if not listed:
        return {}
    return {url: found[0] not in listed for url in urls if (found := _ID.findall(url.lower()))}


def check(
    urls: Iterable[str], robots: Robots | None = None, land: Land = web.landed
) -> dict[str, bool]:
    """True for each posting its site says is closed, False for each still open.
    A posting whose site gave no clear answer is left out, and so is every
    posting of a site that calls most of its jobs closed: that is an outage.
    `land` opens a page and answers where it ended (`web.landed`); a caller whose
    links come from outside passes one that refuses private addresses."""
    until = time.monotonic() + UNTIL_S
    robots = robots or Robots()
    sites: dict[str, list[str]] = defaultdict(list)
    for url in urls:
        if can_ask(url):
            sites["dover" if host(url) in DOVER else host(url)].append(url)
    answers: dict[str, bool] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=WORKERS) as pool:
        asked = {
            site: pool.submit(_ask_dover, mine, robots)
            if site == "dover"
            else pool.submit(_ask_pages, mine, robots, land, until)
            for site, mine in sites.items()
        }
        for site, answer in asked.items():
            found = answer.result()
            if _believable(found):
                answers |= found
            else:
                logger.warning("%s calls most of its jobs closed; believing none this round", site)
    return answers
