"""Close the jobs whose employer has closed them, asked of each job's own page.

A board read closes a board's own jobs (`closures.py`). A public list's job
closes only when the list drops it, which can take weeks, and a board that stops
answering closes nothing, so each round asks a share of all open jobs' pages
(`workit_scraper/gone.py`). A job closed here is asked about again and opens when
its page is back. The links come from outside, so they are opened only through
`company_logos.landed`, which refuses private addresses."""

import asyncio
import logging
from collections.abc import Callable, Iterable

from sqlalchemy import and_, case, exists, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncEngine
from workit_scraper import gone
from workit_scraper.polite import Robots

from app.models.applications import Job_Application
from app.models.dto import job_post_status
from app.models.jobs import Job_Post
from app.scraper.constants import RECENT_DAYS
from app.services.company_logos import landed, pinned_robots_txt

logger = logging.getLogger(__name__)

PER_SITE = 150
PER_ROUND = 1500
READ = 20_000
LINK_GONE = "link_gone"


def _pick(urls: Iterable[str]) -> list[str]:
    picked: list[str] = []
    asked: dict[str, int] = {}
    for url in urls:
        site = gone.host(url)
        if gone.can_ask(url) and (site in gone.DOVER or asked.get(site, 0) < PER_SITE):
            asked[site] = asked.get(site, 0) + 1
            picked.append(url)
            if len(picked) == PER_ROUND:
                break
    return picked


def _check(urls: list[str]) -> dict[str, bool]:
    return gone.check(urls, Robots(get=pinned_robots_txt), landed)


async def close_gone_links(
    engine: AsyncEngine, *, check: Callable[[list[str]], dict[str, bool]] = _check
) -> dict[str, int]:
    """Tracked jobs are asked about first, then the rest in a random order that
    favors a public list's jobs, which no board read checks."""
    is_open = Job_Post.status == job_post_status.published
    shut = Job_Post.closed_reason == LINK_GONE
    scraped = and_(
        Job_Post.company_id.is_(None), Job_Post.merged_into.is_(None), Job_Post.source.is_distinct_from("jobright"))
    recent = func.coalesce(Job_Post.posted_at, Job_Post.created_at) >= func.now() - func.make_interval(
        0, 0, 0, RECENT_DAYS)
    tracked = exists().where(Job_Application.job_id == Job_Post.id)
    async with engine.connect() as conn:
        urls = (await conn.scalars(
            select(Job_Post.apply_url).where(scraped, or_(is_open, shut), or_(recent, tracked))
            .order_by(case((tracked, 0.0), (Job_Post.source.is_not(None), func.random()), else_=func.random() + 0.5))
            .limit(READ)
        )).all()
    answers = await asyncio.to_thread(check, _pick(urls))
    closing = [url for url, is_gone in answers.items() if is_gone]
    opening = [url for url, is_gone in answers.items() if not is_gone]
    async with engine.begin() as conn:
        closed = await conn.execute(update(Job_Post).where(scraped, is_open, Job_Post.apply_url.in_(closing)).values(
            status=job_post_status.closed, closes_at=func.now(), closed_reason=LINK_GONE, embedding=None,
            updated_at=func.now()))
        opened = await conn.execute(update(Job_Post).where(scraped, shut, Job_Post.apply_url.in_(opening)).values(
            status=job_post_status.published, closes_at=None, closed_reason=None, updated_at=func.now()))
    summary = {"asked": len(answers), "closed": closed.rowcount, "reopened": opened.rowcount}
    logger.info("Closed postings: %s", summary)
    return summary
