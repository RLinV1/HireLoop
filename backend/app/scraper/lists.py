"""Software job postings from Simplify's and Jobright's public GitHub lists.

The board worker (`run_cycle`) reads only companies in `scraper/boards.csv`
on a hiring system HireLoop can read. These lists also name postings on
company sites and on boards not yet in the catalog. When the service starts, and each round
after the board cycle, `refresh_lists` reads them (`workit_scraper.lists`) and keeps
their postings as jobs of their own, with `job_postings.source` naming the
list.

Rules, each against a silent failure:

- **A board's job wins.** A listed posting whose link, posting number, or
  company and title match a job a board read found (source NULL, any status)
  is left out, so no card shows twice and a list never takes over a board's
  row. A board that later finds a list's job by the same link claims it
  (`import_feed` writes source NULL), and the next round closes the list's
  copy that matches by number or title as `replaced`.
- **Simplify before Jobright.** Jobright's links go to jobright.ai, not the
  employer, so a job both lists name keeps Simplify's employer link.
- **Only a list read whole closes its jobs.** A list that failed or listed
  nothing proves nothing. A round that would close more than half of one
  list's open jobs (over `CLOSE_FLOOR`) closes none of them and says so.
- **Only this step writes or closes a job with a source.** The feed import's
  close step leaves them alone (`_close_missing`).

`JOBS_LISTS` turns it off (`selfhost/NO-PHONE-HOME.md`).
"""

from __future__ import annotations

import asyncio
import logging
import re
from collections.abc import Callable

from sqlalchemy import and_, func, select, update
from sqlalchemy.ext.asyncio import AsyncEngine
from workit_scraper import lists

from app.models import dto
from app.models.jobs import Job_Post
from app.schemas.jobs import JobListing
from app.scripts.import_jobs import import_feed

logger = logging.getLogger(__name__)

_jobs = Job_Post.__table__
ORDER = ("simplify", "jobright")
CLOSE_FLOOR = 50
_UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
_NUMBER = re.compile(r"(?<![0-9a-z])(?:[a-z]{0,3}[-_]?)?(\d{5,})(?![0-9])", re.IGNORECASE)
# Hosts where a posting number is only unique within one company's site.
_PER_SITE = ("myworkdayjobs.com", "oraclecloud.com", "icims.com", "ultipro.com")


def _norm(text: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def title_key(company: str | None, title: str | None) -> tuple[str, str]:
    company = re.sub(r"\b(inc|llc|ltd|corp|corporation|co|company|group|plc)\b", "", _norm(company))
    return (" ".join(company.split()), _norm(title))


def posting_key(url: str) -> tuple[str, str] | None:
    """(site, posting number) from a link, or None when it names none. The
    same posting behind two link shapes (Ashby's `/application`, Greenhouse's
    two hosts) gets one key."""
    match = re.match(r"https?://([^/?#]+)(.*)", url, re.IGNORECASE)
    if not match:
        return None
    host, rest = match.group(1).lower().removeprefix("www."), match.group(2)
    site = host if host.endswith(_PER_SITE) else ".".join(host.split(".")[-2:])
    found = _UUID.findall(rest)
    if found:
        return (site, found[-1].lower())
    numbers = _NUMBER.findall(rest)
    return (site, numbers[-1]) if numbers else None


def to_listing(job: lists.Listed) -> JobListing:
    return JobListing(
        id=job.apply_url,
        title=job.title,
        company=job.company,
        apply_url=job.apply_url,
        experience_level="student" if job.student else "new_grad",
        work_style=job.work_style,
        location="; ".join(job.locations) or None,
        posted_at=job.posted_at,
        logo_url=None,
        company_domain=job.company_domain,
        # The scraper's rule: every internship is the job type internship; a
        # new-grad role that says nothing is full time.
        job_type="internship" if job.student else "full_time",
        start_term=job.start_term,
        source=job.source,
    )


async def refresh_lists(
    engine: AsyncEngine, *, read: Callable[[], lists.ListRead] = lists.read
) -> dict:
    found = await asyncio.to_thread(read)
    for url, why in found.failed.items():
        logger.warning("List not read: %s (%s)", url, why)
    summary = {"listed": len(found.jobs), "kept": 0, "duplicates": 0, "closed": 0,
               "lists_complete": sorted(found.complete), "lists_failed": len(found.failed)}

    async with engine.begin() as conn:
        boards = (await conn.execute(
            select(_jobs.c.apply_url, _jobs.c.company_name, _jobs.c.title, _jobs.c.status)
            .where(_jobs.c.company_id.is_(None), _jobs.c.source.is_(None))
        )).all()
        board_urls = {row.apply_url for row in boards}
        board_keys = {key for row in boards if (key := posting_key(row.apply_url or ""))}
        board_titles = {
            title_key(row.company_name, row.title)
            for row in boards if row.status == dto.job_post_status.published
        }

        def on_a_board(url: str, company: str, title: str) -> bool:
            key = posting_key(url)
            return (url in board_urls or (key is not None and key in board_keys)
                    or title_key(company, title) in board_titles)

        kept: dict[str, lists.Listed] = {}
        kept_titles: dict[str, set[tuple[str, str]]] = {source: set() for source in ORDER}
        for job in sorted(found.jobs, key=lambda j: ORDER.index(j.source)):
            if job.apply_url in kept:
                continue
            if on_a_board(job.apply_url, job.company, job.title) or (
                job.source == "jobright" and title_key(job.company, job.title) in kept_titles["simplify"]
            ):
                summary["duplicates"] += 1
                continue
            kept[job.apply_url] = job
            kept_titles[job.source].add(title_key(job.company, job.title))
        summary["kept"] = len(kept)

        if kept:
            await import_feed(conn, [to_listing(job) for job in kept.values()], close_missing=False)

        # Close each whole list's jobs it no longer names, or that a board now has.
        open_rows = (await conn.execute(
            select(_jobs.c.apply_url, _jobs.c.source, _jobs.c.company_name, _jobs.c.title)
            .where(_jobs.c.source.is_not(None), _jobs.c.status == dto.job_post_status.published)
        )).all()
        for source in ORDER:
            mine = [row for row in open_rows if row.source == source]
            replaced = [row.apply_url for row in mine
                        if on_a_board(row.apply_url, row.company_name, row.title)]
            gone = [row.apply_url for row in mine
                    if row.apply_url not in kept and row.apply_url not in replaced]
            if source not in found.complete:
                gone = []
            elif len(gone) > CLOSE_FLOOR and len(gone) > len(mine) / 2:
                logger.warning("%s would close %d of its %d jobs; closing none this round",
                               source, len(gone), len(mine))
                gone = []
            for reason, urls in (("replaced", replaced), ("gone_from_board", gone)):
                if urls:
                    summary["closed"] += await _close(conn, urls, reason)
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
