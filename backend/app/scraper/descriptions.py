"""Phase 2: description enrichment.

Fetch description pages for postings whose description_version is NULL or
stale, update their page-derived fields, and stamp job_sources. `describe_lists`
does the same for the public lists' jobs, which have no job_sources row; their
list keeps its say on title, job type, level and start term.
"""

from __future__ import annotations

import asyncio
import concurrent.futures
import logging
from collections import Counter, defaultdict
from collections.abc import Sequence
from types import SimpleNamespace

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine
from workit_scraper import providers
from workit_scraper.board_read import ReadStatus, read_board
from workit_scraper.polite import Robots
from workit_scraper.providers import PROVIDERS, Board, Job, Refused, fetch
from workit_scraper.providers.urls import posting
from workit_scraper.shortlist import Tag, level, stage

from app.scraper.constants import RECENT_DAYS
from app.scripts.import_jobs import (
    Report,
    _sync_locations,
    _sync_roles,
    parse_posted_at,
)
from app.services.location_resolver import LocationResolver
from app.services.role_resolver import RoleResolver

logger = logging.getLogger(__name__)

# Same work_style mapping as feed.py.  Used by both phase 1 (job_to_listing
# in worker.py) and phase 2 (_commit_description_batch here).
_WORK_STYLE = {"Remote": "remote", "Hybrid": "hybrid", "On site": "onsite"}


def _job_type(title: str, facts) -> str:
    found = stage(title)
    if found and found.tag is Tag.INTERN:
        return "internship"
    return (facts.job_type if facts else None) or "full_time"


def _experience_level(title: str, facts) -> str:
    return "student" if _job_type(title, facts) == "internship" else "new_grad"


def _listed_level(title: str, page) -> str | None:
    return level(title, page.description, years=page.facts.min_years if page.facts else None)


def _work_style(job, facts) -> str | None:
    # The job-level work_style (from the listing, e.g. Rippling) takes priority.
    ws = job.work_style
    if ws:
        return _WORK_STYLE.get(ws)
    if facts and facts.work_style:
        return _WORK_STYLE.get(facts.work_style)
    return None


MAX_DESCRIPTIONS_PER_CYCLE = 500
DESCRIPTION_BATCH_SIZE = 50
DESCRIPTION_WORKERS = 8
MAX_DESCRIPTION_ATTEMPTS = 3
MAX_LIST_DESCRIPTIONS = 300

_UNDESCRIBED_LISTED = text("""\
    SELECT apply_url, company_name AS company, title, work_style::text AS work_style
    FROM job_postings
    WHERE source IS NOT NULL AND source <> 'jobright'
      AND description IS NULL
      AND status = 'published'
      AND company_id IS NULL
      AND COALESCE(posted_at, created_at) >= now() - make_interval(days => :days)
    ORDER BY random()
""")

_STALE_QUERY = text("""\
    WITH candidates AS (
        SELECT js.apply_url, js.external_id, js.schedule_id,
               ss.ats, ss.token, ss.company,
               jp.title, jp.work_style, js.first_seen_at,
               COALESCE(jp.posted_at, jp.created_at) AS dated_at,
               ROW_NUMBER() OVER (
                   PARTITION BY js.apply_url
                   ORDER BY js.schedule_id, js.first_seen_at
               ) AS rn
        FROM job_sources js
        JOIN scraper_schedules ss ON js.schedule_id = ss.id
        JOIN job_postings jp ON jp.apply_url = js.apply_url
        WHERE ((js.description_version IS NULL
                   AND js.description_attempts < :max_attempts)
               OR (js.description_version IS NOT NULL
                   AND js.description_version < :version))
          AND jp.status = 'published'
          AND jp.company_id IS NULL
          AND jp.added_by_student = FALSE
    )
    SELECT apply_url, external_id, schedule_id,
           ats, token, company, title, work_style
    FROM candidates
    WHERE rn = 1
    ORDER BY dated_at DESC, schedule_id, first_seen_at
    LIMIT :cap
""")

_BULK_UPDATE_POSTINGS = text("""\
    UPDATE job_postings jp SET
        title = CASE WHEN jp.source IS NULL THEN COALESCE(v.title, jp.title) ELSE jp.title END,
        description = COALESCE(v.description, jp.description),
        embedding = CASE WHEN v.description IS NOT NULL AND jp.description IS DISTINCT FROM v.description
                         THEN NULL ELSE jp.embedding END,
        keywords = CASE WHEN v.description IS NOT NULL AND jp.description IS DISTINCT FROM v.description
                        THEN NULL ELSE jp.keywords END,
        keywords_hash = CASE WHEN v.description IS NOT NULL AND jp.description IS DISTINCT FROM v.description
                              THEN NULL ELSE jp.keywords_hash END,
        job_type = CASE WHEN jp.source IS NOT NULL OR (v.description IS NULL AND jp.description IS NOT NULL)
            THEN COALESCE(jp.job_type, v.job_type::job_type) ELSE v.job_type::job_type END,
        experience_level = CASE WHEN jp.source IS NOT NULL OR (v.description IS NULL AND jp.description IS NOT NULL)
            THEN COALESCE(jp.experience_level, v.experience_level::experience_level) ELSE v.experience_level::experience_level END,
        work_style = COALESCE(v.work_style::work_style, jp.work_style),
        salary_min = CASE WHEN COALESCE(jp.salary_min, jp.salary_max) IS NOT NULL
                AND ((v.description IS NULL AND jp.description IS NOT NULL)
                     OR (jp.source IS NOT NULL AND COALESCE(v.salary_min, v.salary_max) IS NULL))
            THEN jp.salary_min ELSE v.salary_min END,
        salary_max = CASE WHEN COALESCE(jp.salary_min, jp.salary_max) IS NOT NULL
                AND ((v.description IS NULL AND jp.description IS NOT NULL)
                     OR (jp.source IS NOT NULL AND COALESCE(v.salary_min, v.salary_max) IS NULL))
            THEN jp.salary_max ELSE v.salary_max END,
        salary_currency = CASE WHEN COALESCE(jp.salary_min, jp.salary_max) IS NOT NULL
                AND ((v.description IS NULL AND jp.description IS NOT NULL)
                     OR (jp.source IS NOT NULL AND COALESCE(v.salary_min, v.salary_max) IS NULL))
            THEN jp.salary_currency ELSE COALESCE(v.salary_currency, jp.salary_currency) END,
        salary_period = CASE WHEN COALESCE(jp.salary_min, jp.salary_max) IS NOT NULL
                AND ((v.description IS NULL AND jp.description IS NOT NULL)
                     OR (jp.source IS NOT NULL AND COALESCE(v.salary_min, v.salary_max) IS NULL))
            THEN jp.salary_period ELSE COALESCE(v.salary_period::salary_period, jp.salary_period) END,
        min_years_experience = CASE WHEN v.description IS NULL AND jp.description IS NOT NULL
            THEN COALESCE(jp.min_years_experience, v.min_years) ELSE v.min_years END,
        start_term = CASE WHEN jp.source IS NOT NULL OR (v.description IS NULL AND jp.description IS NOT NULL)
            THEN COALESCE(jp.start_term, v.start_term) ELSE v.start_term END,
        sponsorship = CASE WHEN v.description IS NULL AND jp.description IS NOT NULL
            THEN COALESCE(jp.sponsorship, v.sponsorship::visa_sponsorship) ELSE v.sponsorship::visa_sponsorship END,
        posted_at = COALESCE(jp.posted_at, v.posted_at),
        updated_at = now()
    FROM unnest(
        CAST(:apply_urls AS varchar[]), CAST(:descriptions AS text[]),
        CAST(:job_types AS varchar[]), CAST(:experience_levels AS varchar[]),
        CAST(:work_styles AS varchar[]),
        CAST(:salary_mins AS float8[]), CAST(:salary_maxs AS float8[]),
        CAST(:salary_currencies AS char(3)[]),
        CAST(:salary_periods AS varchar[]),
        CAST(:min_years AS int[]),
        CAST(:start_terms AS text[]), CAST(:sponsorships AS varchar[]),
        CAST(:posted_ats AS timestamptz[]), CAST(:titles AS varchar[])
    ) AS v(apply_url, description, job_type, experience_level, work_style,
           salary_min, salary_max, salary_currency, salary_period,
           min_years, start_term, sponsorship, posted_at, title)
    WHERE jp.apply_url = v.apply_url
      AND jp.company_id IS NULL AND jp.status = 'published'
    RETURNING jp.id, jp.apply_url
""")

_BULK_FILL_LOCATIONS = text("""\
    UPDATE job_postings jp SET
        location_raw = v.location_raw,
        location_label = v.location_label,
        updated_at = now()
    FROM unnest(
        CAST(:apply_urls AS varchar[]), CAST(:locations AS text[]),
        CAST(:labels AS text[])
    ) AS v(apply_url, location_raw, location_label)
    WHERE jp.apply_url = v.apply_url
      AND jp.company_id IS NULL AND jp.status = 'published'
      AND COALESCE(jp.location_raw, '') = ''
    RETURNING jp.id, jp.apply_url
""")

_BULK_STAMP_OK = text("""\
    UPDATE job_sources js
    SET description_version = :version,
        description_fetched_at = now(),
        description_attempts = 0
    FROM unnest(CAST(:urls AS varchar[]), CAST(:sids AS uuid[])) AS v(url, sid)
    WHERE js.apply_url = v.url AND js.schedule_id = v.sid
""")

_BULK_STAMP_FAIL = text("""\
    UPDATE job_sources js
    SET description_attempts = js.description_attempts + 1
    FROM unnest(CAST(:urls AS varchar[]), CAST(:sids AS uuid[])) AS v(url, sid)
    WHERE js.apply_url = v.url AND js.schedule_id = v.sid
""")


def _describe_one(row, robots: Robots) -> tuple[object, Job | None, str | None]:
    """Fetch one posting's description page.  Blocking, runs in a thread.

    Returns ``(row, described_job | None, error | None)``.  A provider with
    no ``job_url`` (inline descriptions) returns ``(row, None, None)``."""
    provider = PROVIDERS.get(row.ats)
    if not provider or not provider.job_url:
        return row, None, None
    if fetch.given_up(row.ats, row.token):
        return row, None, "refused"
    try:
        url = providers.job_url(row.ats, row.token, row.external_id)
        if not robots.allows(url):
            return row, None, "refused" if isinstance(robots.unread(url), Refused) else "robots"
        robots.pace(url)
        job = Job(
            ats=row.ats,
            token=row.token,
            company=row.company,
            external_id=row.external_id,
            title=row.title,
            apply_url=row.apply_url,
            work_style=next(
                (key for key, value in _WORK_STYLE.items() if value == row.work_style),
                None,
            ),
        )
        described = providers.describe(job)
        return row, described, None
    except Refused:
        return row, None, "refused"
    except Exception as exc:
        return row, None, str(exc)[:200]


def _from_list(row) -> bool:
    provider = PROVIDERS.get(getattr(row, "ats", None))
    return provider is not None and not provider.job_url


def _describe_listed(rows: list, robots: Robots) -> list[tuple[object, Job | None, str | None]]:
    """The postings of one board whose list carries the descriptions, from one
    read of that list. Blocking, runs in a thread. The board read leaves them
    without one when it drops the title and a public list then keeps the job
    (`app/scraper/lists.py`, "direct")."""
    first = rows[0]
    if fetch.given_up(first.ats, first.token):
        return [(row, None, "refused") for row in rows]
    with providers.parsing_titles(row.title for row in rows):
        result = read_board(Board(first.ats, first.token, first.company), robots)
    if result.status is not ReadStatus.OK:
        return [(row, None, result.reason) for row in rows]
    found = {job.external_id: job for job in result.jobs}
    return [(row, found.get(row.external_id), None) for row in rows]


async def fetch_descriptions(
    conn: AsyncConnection,
    summary: dict,
    *,
    robots: Robots | None = None,
    resolver: LocationResolver | None = None,
    role_resolver: RoleResolver | None = None,
) -> None:
    """Phase 2: fetch descriptions for postings that lack a current one.

    Queries job_sources for rows whose description_version is NULL or stale,
    the newest posting first.
    Fetches pages in threads, batch-commits every DESCRIPTION_BATCH_SIZE."""
    rows = (
        await conn.execute(
            _STALE_QUERY,
            {
                "version": providers.PAGE_VERSION,
                "cap": MAX_DESCRIPTIONS_PER_CYCLE,
                "max_attempts": MAX_DESCRIPTION_ATTEMPTS,
            },
        )
    ).all()

    await _describe_rows(conn, rows, summary, robots, resolver, role_resolver)


async def describe_lists(engine: AsyncEngine, *, robots: Robots | None = None) -> dict:
    """Read the posting behind each public list's job that has no description
    (`app/scraper/lists.py`): a list gives only a title, place and link. Jobs
    whose link names no single posting on a hiring system the scraper reads are
    left as they are. The page states the level only of a job whose list states
    none (`shortlist.level`). Workday has its own share of the reads, since it
    refuses most of them from a data center. Picked at random, so ones that keep failing never hold up
    the rest, and nothing about them is stored."""
    summary = {"descriptions_fetched": 0, "descriptions_failed": 0}
    async with engine.connect() as conn:
        listed = (await conn.execute(_UNDESCRIBED_LISTED, {"days": RECENT_DAYS})).all()
        rows = [
            SimpleNamespace(**row._mapping, ats=named[0], token=named[1], external_id=named[2], schedule_id=None)
            for row in listed if (named := posting(row.apply_url))
        ]
        workday = [row for row in rows if row.ats == "workday"]
        others = [row for row in rows if row.ats != "workday"]
        picked = others[:MAX_LIST_DESCRIPTIONS] + workday[:MAX_LIST_DESCRIPTIONS]
        await _describe_rows(conn, picked, summary, robots)
    return summary


async def _describe_rows(
    conn: AsyncConnection,
    rows: Sequence,
    summary: dict,
    robots: Robots | None = None,
    resolver: LocationResolver | None = None,
    role_resolver: RoleResolver | None = None,
) -> None:
    if not rows:
        return

    logger.info("Phase 2: %d descriptions to fetch", len(rows))
    if robots is None:
        robots = Robots()
    loop = asyncio.get_running_loop()
    with concurrent.futures.ThreadPoolExecutor(max_workers=DESCRIPTION_WORKERS) as pool:
        boards = defaultdict(list)
        for row in rows:
            if _from_list(row):
                boards[row.ats, row.token].append(row)
        listed = asyncio.gather(
            *(loop.run_in_executor(pool, _describe_listed, board, robots) for board in boards.values())
        )
        results = await asyncio.gather(
            *(loop.run_in_executor(pool, _describe_one, row, robots) for row in rows if not _from_list(row))
        )
        results += [result for board in await listed for result in board]
    for offset in range(0, len(results), DESCRIPTION_BATCH_SIZE):
        fetched, failed = await commit_description_batch(
            conn, results[offset : offset + DESCRIPTION_BATCH_SIZE], resolver, role_resolver
        )
        summary["descriptions_fetched"] += fetched
        summary["descriptions_failed"] += failed
    logger.info(
        "Phase 2 done: %d fetched, %d failed",
        summary["descriptions_fetched"],
        summary["descriptions_failed"],
    )


async def _fill_locations(
    conn: AsyncConnection, offices: dict[str, str], resolver: LocationResolver
) -> None:
    resolved = {url: resolver.resolve(location) for url, location in offices.items()}
    filled = await conn.execute(_BULK_FILL_LOCATIONS, {
        "apply_urls": list(offices),
        "locations": list(offices.values()),
        "labels": [resolved[url].label for url in offices],
    })
    ids = {row.apply_url: row.id for row in filled}
    if ids:
        await _sync_locations(
            conn, {url: resolved[url].places for url in ids}, ids, Report()
        )


async def commit_description_batch(
    conn: AsyncConnection,
    batch: list[tuple],
    resolver: LocationResolver | None = None,
    role_resolver: RoleResolver | None = None,
) -> tuple[int, int]:
    """Write one batch of description results to the database and commit.
    Returns ``(fetched_count, failed_count)``.

    Collects all params in the loop, then executes at most 3 bulk statements
    (postings, ok stamps, fail stamps) instead of 2*N per-row awaits."""
    # Posting update arrays
    urls: list[str] = []
    descs: list[str] = []
    jts: list[str | None] = []
    els: list[str | None] = []
    wss: list[str | None] = []
    smins: list[float | None] = []
    smaxs: list[float | None] = []
    scurs: list[str | None] = []
    spers: list[str | None] = []
    myrs: list[int | None] = []
    sterms: list[str | None] = []
    spons: list[str | None] = []
    posted: list = []
    titles: list[str | None] = []
    offices: dict[str, str] = {}
    # Source stamp arrays
    ok_urls: list[str] = []
    ok_sids: list = []
    fail_urls: list[str] = []
    fail_sids: list = []

    fetched = 0
    failed = 0
    empty: Counter[str] = Counter()
    for row, described, error in batch:
        if error == "refused":
            continue
        untold = (
            described and described.page and PROVIDERS[described.ats].page_title
            and not described.page.description and described.title == row.title
        )
        if described and described.page and not untold:
            empty[described.ats] += not described.page.description
            facts = described.page.facts
            pay = facts.pay if facts else None
            urls.append(row.apply_url)
            descs.append(described.page.description)
            jts.append(_job_type(described.title, facts))
            els.append(
                _experience_level(described.title, facts) if row.schedule_id
                else _listed_level(row.title, described.page)
            )
            wss.append(_work_style(described, facts))
            smins.append(pay.low if pay else None)
            smaxs.append(pay.high if pay else None)
            scurs.append(pay.currency if pay else None)
            spers.append(pay.period if pay else None)
            myrs.append(facts.min_years if facts else None)
            sterms.append(facts.start_term if facts else None)
            spons.append(facts.sponsorship if facts else None)
            posted.append(parse_posted_at(described.posted_at))
            # Where the list had only a URL's slug, the page has the title.
            titles.append(described.title if PROVIDERS[described.ats].page_title else None)
            if described.page.offices:
                offices[row.apply_url] = "; ".join(described.page.offices)
            ok_urls.append(row.apply_url)
            ok_sids.append(row.schedule_id)
            fetched += 1
        else:
            fail_urls.append(row.apply_url)
            fail_sids.append(row.schedule_id)
            failed += 1
            logger.warning(
                "Description fetch failed for %s: %s",
                row.apply_url,
                error or "provider returned no description page",
            )

    for ats, count in empty.items():
        if count:
            logger.warning("Read no description on %d %s pages", count, ats)

    if urls:
        written = await conn.execute(_BULK_UPDATE_POSTINGS, {
            "apply_urls": urls, "descriptions": descs,
            "job_types": jts, "experience_levels": els,
            "work_styles": wss,
            "salary_mins": smins, "salary_maxs": smaxs,
            "salary_currencies": scurs, "salary_periods": spers,
            "min_years": myrs, "start_terms": sterms,
            "sponsorships": spons,
            "posted_ats": posted,
            "titles": titles,
        })
        if role_resolver:
            page_titles = {url: title for url, title in zip(urls, titles, strict=True) if title}
            ids = {row.apply_url: row.id for row in written if row.apply_url in page_titles}
            await _sync_roles(
                conn,
                {url: role_resolver.categorize(page_titles[url]) for url in ids},
                ids,
                Report(),
            )
    if offices and resolver:
        await _fill_locations(conn, offices, resolver)
    if ok_urls:
        await conn.execute(_BULK_STAMP_OK, {
            "urls": ok_urls, "sids": ok_sids,
            "version": providers.PAGE_VERSION,
        })
    if fail_urls:
        await conn.execute(_BULK_STAMP_FAIL, {
            "urls": fail_urls, "sids": fail_sids,
        })
    await conn.commit()
    return fetched, failed
