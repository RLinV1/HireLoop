"""Job postings from Simplify's, SpeedyApply's, coawp's, CareerKernel's and
Jobright's public GitHub lists.

The board worker (`run_cycle`) reads only companies in `scraper/boards.csv`
on a hiring system HireLoop can read. These lists also name postings on
company sites and on boards not yet in the catalog. When the service starts, and each round
after the board cycle, `refresh_lists` reads them (`workit_scraper.lists`) and keeps
their postings as jobs of their own, with `job_postings.source` naming the
list.

Rules, each against a silent failure:

- **A board's job wins.** A listed posting whose link, posting number, or
  company, title and place (`same_job`) match an open job a board read found
  (source NULL; by link or number, of any status) is left out, so no card shows
  twice and a list never takes over a board's row. Two posting numbers on one
  site are two jobs, whatever their titles. A board that later finds a
  list's job by the same link claims it (`import_feed` writes source NULL), and
  the next round closes the list's copy that matches otherwise as `replaced`.
- **Simplify, then SpeedyApply, coawp, CareerKernel, then Jobright.** A job two lists name, by link,
  posting number, or company, title and place, is kept once, from the first of
  them. Jobright is last: its links go to jobright.ai, not the employer.
- **A Jobright job found on its company's board becomes that board's job.**
  `seen` is all that company's boards listed this round, titles the shortlist
  drops too, and holds no company with a board left unread. One posting there
  with the same title, level and term in the same place gives the row its link,
  title and date and clears its source, so the row keeps its id (saved and
  applied jobs) and closes when the board drops it. The title is the board's,
  or an internship Jobright names without "intern" would lose its level. Two
  that fit, or none, keep the jobright.ai link: a wrong link is worse. So does
  a posting put up after Jobright first had the job (`_can_be`). A link another
  row holds stays that row's: a closed one opens again, and the Jobright row
  closes as `replaced`.
- **What its board closed stays closed.** Jobright names a job for days after;
  a listing first added before the close is left out.
- **Jobright's own copies in one place are one job**, dated by the first
  listing.
- **A job a user works with never closes for another copy** (`USED_BY`), a
  board's too: it closes once neither its list nor a board has the job.
- **Only the last two weeks are added** (`without_old`): the lists hold about
  56,000 rows and the Jobs page shows two weeks. A job already stored stays
  until its list drops it, so a saved job never closes for its age.
- **Only a list read whole closes its jobs.** A list that failed or listed
  nothing proves nothing. A round that would close more than half of one
  list's open jobs (over `CLOSE_FLOOR`) closes none of them and says so.
- **CareerKernel drops every job after 14 days, open or not.** One it no longer
  names closes only when it was posted fewer than `RECENT_DAYS` less
  `WINDOW_SLACK_DAYS` days ago, or more than `lists.MAX_AGE_DAYS`. The Jobs
  page hides the rest by date, and a saved one stays open.
- **A title that states no level is not a new grad's.** CareerKernel's full-time
  list mixes levels (`Listed.level`, None when unstated). "Engineer" and
  "Engineer, New Grad" are one job only where both are known to be early career.
- **Only this step writes or closes a job with a source.** The feed import's
  close step leaves them alone (`_close_missing`).

`JOBS_LISTS` turns it off (`selfhost/NO-PHONE-HOME.md`).
"""

from __future__ import annotations

import asyncio
import datetime as dt
import logging
import re
from collections import defaultdict
from collections.abc import Callable
from dataclasses import replace

from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine
from workit_scraper import lists
from workit_scraper.shortlist import _REPOST_DAYS

from app.models import dto
from app.models.jobs import Job_Post
from app.schemas.jobs import JobListing
from app.scraper.constants import RECENT_DAYS
from app.scraper.same_job import (
    BoardPostings,
    Places,
    Posting,
    Title,
    company_key,
    read_title,
)
from app.scraper.worker import _build_resolvers
from app.scripts.import_jobs import USED_BY, import_feed, parse_posted_at
from app.services.location_resolver import LocationResolver

logger = logging.getLogger(__name__)

_jobs = Job_Post.__table__
ORDER = ("simplify", "speedyapply", "coawp", "careerkernel", "jobright")
EARLY = frozenset({"student", "new_grad"})
_PART_TIME = re.compile(r"\bpart[- ]?time\b", re.IGNORECASE)
WINDOW_SLACK_DAYS = 3
CLOSE_FLOOR = 50
_UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
_ICIMS_NUMBER = re.compile(r"/jobs/(\d+)/")
_NUMBER = re.compile(r"(?<![0-9a-z])(?:[a-z]{0,3}[-_]?)?(\d{5,})(?![0-9])", re.IGNORECASE)
# Hosts where a posting number is only unique within one company's site.
_PER_SITE = ("myworkdayjobs.com", "oraclecloud.com", "icims.com", "ultipro.com")


def posting_key(url: str) -> tuple[str, str] | None:
    """(site, posting number) from a link, or None when it names none. The
    same posting behind two link shapes (Ashby's `/application`, Greenhouse's
    two hosts) gets one key."""
    match = re.match(r"https?://([^/?#]+)(.*)", url, re.IGNORECASE)
    if not match:
        return None
    host, rest = match.group(1).lower().removeprefix("www."), match.group(2)
    site = host if host.endswith(_PER_SITE) else ".".join(host.split(".")[-2:])
    if host.endswith("icims.com") and (number := _ICIMS_NUMBER.match(rest)):
        return (site, number[1])
    found = _UUID.findall(rest)
    if found:
        return (site, found[-1].lower())
    numbers = _NUMBER.findall(rest)
    return (site, numbers[-1]) if numbers else None


def _level(job: lists.Listed) -> str | None:
    return "student" if job.student else job.level


def _hours(title: str) -> str:
    return "part_time" if _PART_TIME.search(title) else "full_time"


def to_listing(job: lists.Listed) -> JobListing:
    return JobListing(
        id=job.apply_url,
        title=job.title,
        company=job.company,
        apply_url=job.apply_url,
        experience_level=_level(job),
        work_style=job.work_style,
        location=_place(job),
        posted_at=job.posted_at,
        first_listed_at=job.posted_at if job.relisted_at else None,
        relisted_at=job.relisted_at,
        logo_url=None,
        company_domain=job.company_domain,
        # The scraper's rule: every internship is the job type internship; a
        # new-grad role that says nothing is full time.
        job_type="internship" if job.student else _hours(job.title),
        start_term=job.start_term,
        source=job.source,
        salary_min=job.pay.low if job.pay else None,
        salary_max=job.pay.high if job.pay else None,
        salary_currency=job.pay.currency if job.pay else None,
        salary_period=job.pay.period if job.pay else None,
    )


class _Jobs:
    """Postings to compare a listed one with, by company."""

    def __init__(self, places: Places) -> None:
        self._places = places
        self._by_company: dict[str, list[tuple[Title, str | None, str, object, bool]]] = defaultdict(list)

    def add(self, company: str, title: Title, location: str | None, url: str, value: object = None,
            *, early: bool = True) -> None:
        self._by_company[company].append((title, location, url, value, early))

    def like(self, company: str, title: Title, location: str | None, url: str,
             *, any_level: bool = True) -> list:
        return [
            value for other, place, link, value, early in self._by_company.get(company, ())
            if title.same(other, any_level=any_level and early) and self._places.agree(location, place)
            and not _numbered_apart(url, link)
        ]


def _numbered_apart(one: str, other: str) -> bool:
    here, there = posting_key(one), posting_key(other)
    return bool(here and there and here[0] == there[0] and here[1] != there[1])


def _aged_out(row, now: dt.datetime) -> bool:
    if row.source != "careerkernel" or row.posted_at is None:
        return False
    age = now - row.posted_at
    return dt.timedelta(days=RECENT_DAYS - WINDOW_SLACK_DAYS) <= age <= dt.timedelta(days=lists.MAX_AGE_DAYS)


def _place(job: lists.Listed) -> str | None:
    return "; ".join(job.locations) or None


def _stored_title(row) -> Title:
    return read_title(row.title, row.experience_level == dto.experience_level.student)


def _only_one(fits: list[Posting]) -> Posting | None:
    postings = {posting_key(fit.apply_url) or fit.apply_url: fit for fit in fits}
    return next(iter(postings.values())) if len(postings) == 1 else None


def _can_be(posting: Posting, listed_at: str | None, windowed: bool, now: dt.datetime) -> bool:
    """Whether the dates let a posting be the listed job. The employer puts it
    up first (a day of slack, since some boards give only the day). A board read
    only through the window cannot show an older job's own posting, so nothing
    there may stand in for it. Jobright can be a few days late, so the window
    is taken `WINDOW_SLACK_DAYS` short."""
    put_up, first_listed = parse_posted_at(posting.posted_at), parse_posted_at(listed_at)
    if windowed and (
        not put_up or not first_listed or first_listed < now - dt.timedelta(days=RECENT_DAYS - WINDOW_SLACK_DAYS)
    ):
        return False
    return not put_up or not first_listed or put_up <= first_listed + dt.timedelta(days=1)


class _Employers:
    """The one posting on a company's own boards that a Jobright job is."""

    def __init__(self, places: Places, seen: dict[str, BoardPostings]) -> None:
        self._places, self._seen = places, seen
        self._on_boards = _Jobs(places)
        self._now = dt.datetime.now(dt.UTC)
        for company, boards_read in seen.items():
            for posting in boards_read.postings:
                self._on_boards.add(company, read_title(posting.title), posting.location, posting.apply_url, posting)

    def posting(self, company: str, title: Title, location: str | None, url: str,
                listed_at: str | None) -> Posting | None:
        fits = self._on_boards.like(company, title, location, url, any_level=False)
        fit = _only_one([fit for fit in fits if not self._places.other_town(location, fit.location)])
        if fit and self._places.surely_agree(location, fit.location) and _can_be(
            fit, listed_at, self._seen[company].windowed, self._now
        ):
            return fit
        return None


async def _used(conn: AsyncConnection) -> set[str]:
    return set((await conn.scalars(select(_jobs.c.apply_url).where(
        _jobs.c.source.is_not(None),
        or_(*(_jobs.c.id.in_(select(column)) for column in USED_BY)),
    ))).all())


def _same_place(copies: list[lists.Listed], places: Places) -> list[list[lists.Listed]]:
    """Jobright's jobs of one company and title, a group for each place."""
    groups: list[list[lists.Listed]] = []
    for job in sorted(copies, key=lambda job: job.apply_url):
        for group in groups:
            if all(places.agree(_place(job), _place(other)) for other in group):
                group.append(job)
                break
        else:
            groups.append([job])
    return groups


def _one_job(copies: list[lists.Listed], open_urls: set[str], used: set[str]) -> list[lists.Listed]:
    """Jobright's copies of one job as one: every copy a user works with, else
    the one already open, else the newest, which stays listed longest."""
    dates = [job.posted_at for job in copies if job.posted_at]
    first, last = min(dates, default=None), max(dates, default=None)
    began, newest = parse_posted_at(first), parse_posted_at(last)
    again = last if began and newest and newest - began > dt.timedelta(days=_REPOST_DAYS) else None
    keep = [job for job in copies if job.apply_url in used] or [
        max(copies, key=lambda job: (job.apply_url in open_urls, job.apply_url))
    ]
    return [replace(job, posted_at=first, relisted_at=again) for job in keep]


def window_opens() -> dt.datetime | None:
    return dt.datetime.now(dt.UTC) - dt.timedelta(days=RECENT_DAYS)


def without_old(
    kept: dict[str, lists.Listed], stored: set[str], since: dt.datetime | None
) -> dict[str, lists.Listed]:
    """`kept` without the jobs first listed before `since` that are not stored yet."""
    if since is None:
        return kept
    return {
        url: job for url, job in kept.items()
        if url in stored or (parse_posted_at(job.posted_at) or since) >= since
    }


async def link_employers(
    conn: AsyncConnection, seen: dict[str, BoardPostings], resolver: LocationResolver
) -> int:
    rows = (await conn.execute(
        select(_jobs.c.id, _jobs.c.apply_url, _jobs.c.company_name, _jobs.c.company_domain, _jobs.c.title,
               _jobs.c.location_raw, _jobs.c.experience_level, _jobs.c.posted_at)
        .where(_jobs.c.source == "jobright", _jobs.c.status == dto.job_post_status.published,
               _jobs.c.added_by_student.is_(False))
    )).all()
    waiting = [(row, company) for row in rows
               if (company := company_key(row.company_name, row.company_domain)) in seen]
    if not waiting:
        return 0
    used = await _used(conn)
    urls = set((await conn.scalars(select(_jobs.c.apply_url).where(_jobs.c.apply_url.is_not(None)))).all())
    keys = {posting_key(url) for url in urls} - {None}
    employers = _Employers(Places(resolver), seen)
    linked = 0
    for row, company in sorted(waiting, key=lambda pair: pair[0].apply_url not in used):
        posting = employers.posting(company, _stored_title(row), row.location_raw, row.apply_url,
                                    row.posted_at and row.posted_at.isoformat())
        if posting is None or posting.apply_url in urls or posting_key(posting.apply_url) in keys:
            continue
        await conn.execute(update(_jobs).where(_jobs.c.id == row.id).values(
            apply_url=posting.apply_url, form_url=posting.form_url, title=posting.title, source=None,
            posted_at=parse_posted_at(posting.posted_at) or row.posted_at, updated_at=func.now(),
        ))
        urls.add(posting.apply_url)
        keys |= {posting_key(posting.apply_url)} - {None}
        linked += 1
    return linked


async def refresh_lists(
    engine: AsyncEngine, *, read: Callable[[], lists.ListRead] = lists.read,
    seen: dict[str, BoardPostings] | None = None,
) -> dict:
    found = await asyncio.to_thread(read)
    for url, why in found.failed.items():
        logger.warning("List not read: %s (%s)", url, why)
    summary = {"listed": len(found.jobs), "kept": 0, "duplicates": 0, "direct": 0, "closed": 0,
               "lists_complete": sorted(found.complete), "lists_failed": len(found.failed)}

    async with engine.begin() as conn:
        resolver, role_resolver = await _build_resolvers(conn)
        places = Places(resolver)
        rows = (await conn.execute(
            select(_jobs.c.apply_url, _jobs.c.company_name, _jobs.c.company_domain, _jobs.c.title,
                   _jobs.c.location_raw, _jobs.c.experience_level, _jobs.c.status, _jobs.c.source,
                   _jobs.c.closed_reason, _jobs.c.closes_at)
            .where(_jobs.c.company_id.is_(None), _jobs.c.added_by_student.is_(False))
        )).all()
        boards = [row for row in rows if row.source is None]
        urls = {row.apply_url for row in boards}
        keys = {posting_key(row.apply_url or "") for row in boards} - {None}
        open_jobs, gone = _Jobs(places), _Jobs(places)
        closed_urls = {row.apply_url for row in boards if row.status == dto.job_post_status.closed}
        for row in boards:
            title, company = _stored_title(row), company_key(row.company_name, row.company_domain)
            if row.status == dto.job_post_status.published:
                open_jobs.add(company, title, row.location_raw, row.apply_url)
            elif row.closed_reason == "gone_from_board":
                gone.add(company, title, row.location_raw, row.apply_url, row.closes_at)
        on_direct = _Jobs(places)
        employers = _Employers(places, seen or {})
        used = await _used(conn)
        now = dt.datetime.now(dt.UTC)

        def has(url: str) -> bool:
            key = posting_key(url)
            return url in urls or (key is not None and key in keys)

        kept: dict[str, lists.Listed] = {}
        direct_keys: set[tuple[str, str]] = set()
        direct: dict[str, JobListing] = {}
        replaced: set[str] = set()
        copies: dict[tuple[str, Title], dict[str, lists.Listed]] = defaultdict(dict)
        for job in sorted(found.jobs, key=lambda j: (ORDER.index(j.source), j.apply_url not in used)):
            url, company = job.apply_url, company_key(job.company, job.company_domain)
            if url in kept or url in replaced:
                continue
            title, location = read_title(job.title, job.student), _place(job)
            early = _level(job) in EARLY
            listed_twice = job.source != "simplify" and (
                posting_key(url) in direct_keys or on_direct.like(company, title, location, url, any_level=early)
            )
            if listed_twice or has(url) or open_jobs.like(company, title, location, url, any_level=early):
                replaced.add(url)
            elif job.source != "jobright":
                kept[url] = job
                on_direct.add(company, title, location, url, early=early)
                direct_keys.add(posting_key(url) or (url, ""))
            elif posting := employers.posting(company, title, location, url, job.posted_at):
                replaced.add(url)
                link = posting.apply_url
                key = posting_key(link) or (link, "")
                if key not in direct_keys and (link in closed_urls or not has(link)):
                    direct[url] = to_listing(job).model_copy(update={
                        "id": link, "apply_url": link, "title": posting.title, "source": None,
                        "form_url": posting.form_url, "posted_at": posting.posted_at or job.posted_at,
                    })
                    urls.add(link)
                    keys.add(key)
                    closed_urls.discard(link)
            elif any(job.posted_at and closed and parse_posted_at(job.posted_at) < closed
                     for closed in gone.like(company, title, location, url, any_level=False)):
                replaced.add(url)
            else:
                copies[company, title][url] = job
        summary["direct"] = len(direct)
        summary["duplicates"] = len(replaced) - len(direct)

        open_urls = {row.apply_url for row in rows
                     if row.source == "jobright" and row.status == dto.job_post_status.published}
        for same in copies.values():
            for group in _same_place(list(same.values()), places):
                keep = {job.apply_url: job for job in _one_job(group, open_urls, used)}
                kept |= keep
                replaced |= {job.apply_url for job in group} - keep.keys()
        kept = without_old(kept, {row.apply_url for row in rows}, window_opens())
        summary["kept"] = len(kept)

        links = [listing.apply_url for listing in direct.values()]
        held = set((await conn.scalars(select(_jobs.c.apply_url).where(_jobs.c.apply_url.in_(links)))).all())
        for url, listing in direct.items():
            if listing.apply_url not in held:
                await conn.execute(update(_jobs).where(_jobs.c.apply_url == url)
                                   .values(apply_url=listing.apply_url))
        listings = [*direct.values(), *(to_listing(job) for job in kept.values())]
        if listings:
            await import_feed(conn, listings, close_missing=False,
                              resolver=resolver, role_resolver=role_resolver)

        # Close each whole list's jobs it no longer names, or that a board now has.
        open_rows = (await conn.execute(
            select(_jobs.c.apply_url, _jobs.c.source, _jobs.c.company_name, _jobs.c.company_domain,
                   _jobs.c.title, _jobs.c.location_raw, _jobs.c.experience_level, _jobs.c.posted_at)
            .where(_jobs.c.source.is_not(None), _jobs.c.status == dto.job_post_status.published)
        )).all()
        for source in ORDER:
            mine = [row for row in open_rows if row.source == source and row.apply_url not in kept]
            now_elsewhere = [
                row.apply_url for row in mine
                if row.apply_url in replaced or has(row.apply_url)
                or open_jobs.like(company_key(row.company_name, row.company_domain),
                                  _stored_title(row), row.location_raw, row.apply_url,
                                  any_level=row.experience_level in EARLY)
            ]
            gone_urls = [row.apply_url for row in mine
                         if row.apply_url not in now_elsewhere and not _aged_out(row, now)]
            open_count = sum(row.source == source for row in open_rows)
            if source not in found.complete:
                gone_urls = []
            elif len(gone_urls) > CLOSE_FLOOR and len(gone_urls) > open_count / 2:
                logger.warning("%s would close %d of its %d jobs; closing none this round",
                               source, len(gone_urls), open_count)
                gone_urls = []
            others = [url for url in now_elsewhere if url not in used]
            for reason, closing in (("replaced", others), ("gone_from_board", gone_urls)):
                if closing:
                    summary["closed"] += await _close(conn, closing, reason)
    logger.info("Lists: %s", summary)
    return summary


async def _close(conn, urls: list[str], reason: str) -> int:
    now = func.now()
    result = await conn.execute(
        update(_jobs)
        .where(and_(_jobs.c.apply_url.in_(urls), _jobs.c.source.is_not(None),
                    _jobs.c.status == dto.job_post_status.published))
        .values(status=dto.job_post_status.closed, closes_at=now, closed_reason=reason,
                updated_at=now, embedding=None)
    )
    return result.rowcount or 0
