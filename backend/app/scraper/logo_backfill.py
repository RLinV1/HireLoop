"""Give a logo to every open job that has none, after each `jobs` round.

The scrape cycle reads a board's logo page only when it reads the board, and
only the first time (`worker._board_logo`). That left most jobs with no logo:

- jobs stored before the logo reads existed, on boards the cycle rests (an
  unchanged fingerprint, a quiet board) and so does not read for days;
- jobs from Simplify's and Jobright's lists (`app/scraper/lists.py`), which
  name no logo and, for Simplify, no website.

So each round this step finds open scraped jobs with neither
`company_logo_url` nor `company_domain`, and fills them, best first:

1. **The board behind the job:** the board that lists it (`job_sources`), or
   the board its apply link names (`providers.urls.board_keys`: a Greenhouse,
   Ashby, Lever or Workday link). A catalog board's page is read once and kept
   on its schedule, as the cycle does. A board outside the catalog is read
   once per process (`_tried`), at most `BOARDS_PER_ROUND` boards a round.
2. **The employer's own site,** when the apply link is on it
   (`added_logos.own_site`).
3. **Another job of the same company** that has a logo, by its whole name.

Only an uploaded image becomes `company_logo_url`; a website gives only the
domain, whose icon the API serves from the stack (`services/company_logos.py`).
`COMPANY_LOGOS=0` skips the whole step.
"""

from __future__ import annotations

import asyncio
import logging
from collections import Counter

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine
from workit_scraper import logos
from workit_scraper.providers.urls import board_keys

from app.scraper.worker import logo_columns
from app.services.added_logos import own_site
from app.services.company_logos import logos_enabled

logger = logging.getLogger(__name__)

#: Board pages read per round: the first round after an update has thousands
#: of jobs to fill, and each read is paced by robots.txt.
BOARDS_PER_ROUND = 300

#: Boards outside the catalog already read by this process, so a page with no
#: logo is not read again every round.
_tried: set[str] = set()


def read_logos(boards: list[tuple[str, str, str]]) -> tuple[dict, dict]:
    """`logos.fetch`, a stand-in point for tests. Blocking."""
    return logos.fetch(boards)


async def backfill_logos(engine: AsyncEngine, *, limit: int = BOARDS_PER_ROUND) -> dict:
    summary = {"jobs_without": 0, "boards_read": 0, "jobs_filled": 0}
    if not logos_enabled():
        return summary
    async with engine.begin() as conn:
        jobs = (await conn.execute(text(
            "SELECT p.id, p.apply_url, p.company_name,"
            " (SELECT s.schedule_id FROM job_sources s WHERE s.apply_url = p.apply_url"
            "  ORDER BY s.last_seen_at DESC LIMIT 1) AS schedule_id"
            " FROM job_postings p"
            " WHERE p.company_id IS NULL AND p.added_by_student IS FALSE"
            " AND p.status = 'published'"
            " AND p.company_logo_url IS NULL AND p.company_domain IS NULL"
        ))).all()
        summary["jobs_without"] = len(jobs)
        if not jobs:
            return summary
        schedules = {
            row.id: row for row in (await conn.execute(text(
                "SELECT id, ats, token, company, logo_url, website, logo_read_at"
                " FROM scraper_schedules"
            ))).all()
        }
    by_key = {f"{row.ats}/{row.token}": row for row in schedules.values()}

    # Each job's board key: the board that lists it, else the one its link names.
    job_key: dict = {}
    for job in jobs:
        row = schedules.get(job.schedule_id)
        if row is not None:
            job_key[job.id] = f"{row.ats}/{row.token}"
        elif keys := board_keys(job.apply_url or ""):
            job_key[job.id] = f"{keys[0][0]}/{keys[0][1]}"

    # Read the boards with no stored answer, the ones with the most jobs first.
    found: dict[str, tuple[str | None, str | None]] = {
        key: (row.logo_url, row.website) for key, row in by_key.items() if row.logo_read_at
    }
    wanted = Counter(
        key for key in job_key.values()
        if key not in found and key not in _tried
    )
    to_read = []
    for key, _ in wanted.most_common(limit):
        ats, token = key.split("/", 1)
        company = by_key[key].company if key in by_key else next(
            (job.company_name for job in jobs if job_key.get(job.id) == key), ""
        )
        to_read.append((ats, token, company or ""))
    read_at: list[tuple[str, str | None, str | None]] = []
    if to_read:
        try:
            got_logos, got_sites = await asyncio.to_thread(read_logos, to_read)
        except Exception:
            logger.warning("Reading board logos failed", exc_info=True)
            got_logos, got_sites = {}, {}
        for ats, token, _ in to_read:
            key = f"{ats}/{token}"
            if key in got_logos:
                found[key] = (got_logos[key], got_sites.get(key))
                read_at.append((key, got_logos[key], got_sites.get(key)))
            elif not logos.reads_logo(ats) and key not in logos.CHECKED_WEBSITES:
                # No page to read a logo from (iCIMS, Oracle): settled, with none.
                found[key] = (None, None)
                read_at.append((key, None, None))
            if key not in by_key:
                _tried.add(key)
        summary["boards_read"] = len(to_read)

    updates = []
    for job in jobs:
        key = job_key.get(job.id)
        logo_url = domain = None
        if key is not None:
            logo, website = found.get(key, (None, None))
            logo_url, domain = logo_columns(key, logo, website)
        if logo_url is None and domain is None and (site := own_site(job.apply_url or "")):
            domain = site[0]
        if logo_url or domain:
            updates.append({"id": job.id, "logo": logo_url, "domain": domain})

    async with engine.begin() as conn:
        for key, logo, website in read_at:
            if key in by_key:
                await conn.execute(text(
                    "UPDATE scraper_schedules SET logo_url = :logo, website = :website,"
                    " logo_read_at = now() WHERE id = :id"
                ), {"logo": logo, "website": website, "id": by_key[key].id})
        if updates:
            await conn.execute(text(
                "UPDATE job_postings SET company_logo_url = :logo, company_domain = :domain"
                " WHERE id = :id AND company_logo_url IS NULL AND company_domain IS NULL"
            ), updates)
        # Last: a job still with none takes another job's of the same company.
        same = await conn.execute(text(
            "UPDATE job_postings p SET company_logo_url = o.company_logo_url,"
            " company_domain = o.company_domain"
            " FROM (SELECT DISTINCT ON (lower(company_name)) lower(company_name) AS name,"
            "       company_logo_url, company_domain FROM job_postings"
            "       WHERE company_id IS NULL AND added_by_student IS FALSE"
            "       AND (company_logo_url IS NOT NULL OR company_domain IS NOT NULL)"
            "       ORDER BY lower(company_name), company_domain IS NULL,"
            "                company_logo_url IS NULL, id) o"
            " WHERE p.company_id IS NULL AND p.status = 'published'"
            " AND p.company_logo_url IS NULL AND p.company_domain IS NULL"
            " AND lower(p.company_name) = o.name"
        ))
    summary["jobs_filled"] = len(updates) + (same.rowcount or 0)
    logger.info("Logos: %s", summary)
    return summary
