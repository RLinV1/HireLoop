"""Orchestrate one scrape cycle: sync catalog, read boards and batch-write
results, enrich descriptions and close stale jobs.

Architecture (plan rev 2):
- 4 async reader tasks pull boards from an asyncio.Queue, read them over the
  network via to_thread, compare fingerprints in memory and put results on a
  results queue.  No database access.
- 1 writer task collects results, batches them (BATCH_BOARDS or BATCH_SECONDS)
  and writes each batch in one transaction: import_feed for changed boards,
  update_sources, bulk schedule updates and a task-log INSERT.
- A cycle lease (D5) prevents two workers from running at the same time.
"""

from __future__ import annotations

import asyncio
import datetime
import logging
import time
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field, replace

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine
from workit_scraper import logos, providers
from workit_scraper.board_read import BoardRead, ReadStatus, read_board
from workit_scraper.polite import Robots
from workit_scraper.providers import PROVIDERS, Board, Job, fetch
from workit_scraper.providers.model import _placeless
from workit_scraper.providers.text import _work_style as _stated_style
from workit_scraper.scheduling import fingerprint as compute_fingerprint
from workit_scraper.shortlist import classify, recent

from app.models import dto
from app.models.job_roles import Job_Role
from app.models.jobs import Job_Post
from app.models.locations import Country, State
from app.schemas.jobs import JobListing
from app.scraper.closures import (
    bulk_update_sources,
    detect_and_close,
)
from app.scraper.descriptions import (
    _experience_level,
    _job_type,
    _work_style,
    fetch_descriptions,
)
from app.scraper.same_job import BoardPostings, Posting, company_key
from app.scraper.schedules import (
    BOARDS_CSV,
    advance_fingerprint,
    advance_reads,
    bulk_record_failure,
    bulk_record_missing,
    busy_boards,
    release_lease,
    renew_lease,
    select_due_from_rows,
    sync_catalog_diff,
    take_lease,
)
from app.scraper.tasks import HOURLY_FAILURE, bulk_log_tasks
from app.services.company_logos import logos_enabled
from app.services.location_resolver import LocationResolver
from app.services.role_resolver import RoleResolver

logger = logging.getLogger(__name__)


# The scraper's hand-checked company websites (`../scraper/checked_websites.csv`),
# beside boards.csv: the scraper package installed in the API's virtualenv has
# no copy of its own, and without it `logos.company_domain` misses the boards
# whose page names no website.
logos.load_checked(BOARDS_CSV.with_name("checked_websites.csv"))

# A board returning more listings than this is treated as failed.
MAX_BOARD_LISTINGS = 5000

BOARD_WORKERS = 4

# Batch writer (D7).
BATCH_BOARDS = 50
BATCH_SECONDS = 60

# Transient errors worth one retry in _reader.
TRANSIENT_RETRY_DELAY = 2.0
_TRANSIENT_REASONS = frozenset({"timeout", "connection", "incomplete"})

REFUSED_PAUSE = 180.0
REFUSED_LOOKS = 4
SMALL_LOOKS = 2

# Sentinel value placed on the results queue after all readers finish.
_SENTINEL = object()


# ---------------------------------------------------------------------------
# Data structures
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class _Read:
    """One board's read result, produced by a reader and consumed by the writer."""

    schedule: object  # the schedule row from the initial SELECT
    status: str  # "done", "failed", "missing" or "deferred"
    listings: list[JobListing] = field(default_factory=list)
    all_postings: list[tuple[str, str]] = field(default_factory=list)
    inline_urls: list[str] = field(default_factory=list)
    boards_s: float = 0.0
    fingerprint: str | None = None
    unchanged: bool = False
    error: str | None = None
    started_at: datetime.datetime | None = None
    finished_at: datetime.datetime | None = None
    # A board page read for its logo this time: (logo, website), either None.
    # The writer keeps it on the schedule and gives it to the board's jobs.
    logo: tuple[str | None, str | None] | None = None


# ---------------------------------------------------------------------------
# Pure helpers (preserved from the old worker)
# ---------------------------------------------------------------------------


def read_board_listing(board: Board, robots: Robots | None = None) -> tuple[BoardRead, list[Job], float]:
    """Read one board's listing and filter by title and date (phase 1): a
    posting the list dates before the Jobs page's window (`shortlist.recent`,
    two weeks) is not kept, so it is neither described nor imported. A posting
    the list gives no date is kept; the Jobs page then dates it by when it was
    first imported (`app/queries/jobs/filters.py` RECENT_DAYS). A posting whose
    date moves when it is edited (`Provider.first_date`) is kept however old, so
    the import knows its first date and the Jobs page hides it.

    Descriptions are fetched separately in phase 2.  Blocking: run in a
    thread.  Returns ``(result, kept_jobs, boards_s)``."""
    if robots is None:
        robots = Robots()
    t0 = time.monotonic()
    result = read_board(board, robots)
    boards_s = time.monotonic() - t0
    if result.status is not ReadStatus.OK:
        return result, [], boards_s
    provider = PROVIDERS.get(board.ats)
    old_too = provider is not None and provider.first_date
    kept = [job for job in result.jobs if classify(job.title) and (old_too or recent(job))]
    return result, kept, boards_s


def read_board_logo(board: Board) -> tuple[str | None, str | None] | None:
    """`(logo, website)` from the board's own page (`workit_scraper.logos.fetch`),
    or None when the page could not be read (robots.txt, a timeout), so the next
    round tries again. Blocking: run in a thread."""
    found_logos, websites = logos.fetch([(board.ats, board.token, board.company)])
    key = f"{board.ats}/{board.token}"
    if key not in found_logos:
        return None
    return found_logos[key], websites.get(key)


def logo_columns(key: str, logo: str | None, website: str | None) -> tuple[str | None, str | None]:
    """`(company_logo_url, company_domain)` for a board's jobs. Only an image the
    employer uploaded is kept as the logo: a Google favicon link is dropped, and
    the Jobs page draws the website's icon from the stack's own cache by the
    domain (`app/services/company_logos.py`) instead."""
    domain = logos.company_domain(key, logo, website)
    return (logo if logos.is_upload(logo) else None), domain


async def _board_logo(schedule, kept: bool) -> tuple[tuple[str | None, str | None], bool]:
    """The board's logo and website, and whether they were read just now. A board
    is read once, ever (`logo_read_at`), and only once it lists a job we keep;
    COMPANY_LOGOS=0 reads none."""
    if schedule.logo_read_at is not None:
        return (schedule.logo_url, schedule.website), False
    if not kept or not logos_enabled():
        return (None, None), False
    board = Board(schedule.ats, schedule.token, schedule.company)
    try:
        found = await asyncio.to_thread(read_board_logo, board)
    except Exception:
        logger.warning("Board %s/%s: logo not read", schedule.ats, schedule.token, exc_info=True)
        return (None, None), False
    if found is None:
        return (None, None), False
    return found, True


def job_to_listing(job, company: str) -> JobListing:
    """Convert a provider's Job object into a JobListing for import_feed."""
    location = job.location
    if _placeless(location):
        job = replace(job, work_style=job.work_style or _stated_style(location, None))
        location = None
    facts = job.page.facts if job.page else None
    pay = facts.pay if facts else None

    return JobListing(
        id=job.apply_url,
        title=job.title,
        company=company,
        apply_url=job.apply_url,
        form_url=job.form_url,
        experience_level=_experience_level(job.title, facts),
        work_style=_work_style(job, facts),
        location=location,
        location_label=None,
        posted_at=job.posted_at,
        logo_url=None,
        company_domain=None,
        description=job.page.description if job.page else None,
        job_type=_job_type(job.title, facts),
        salary=None,
        salary_min=pay.low if pay else None,
        salary_max=pay.high if pay else None,
        salary_currency=pay.currency if pay else None,
        salary_period=pay.period if pay else None,
        min_years_experience=facts.min_years if facts else None,
        start_term=facts.start_term if facts else None,
        sponsorship=facts.sponsorship if facts else None,
    )




def _read_order(due: list) -> list:
    never = datetime.datetime.min.replace(tzinfo=datetime.UTC)
    return sorted(due, key=lambda s: (s.ats == "workday", s.ats, s.last_read_at or never))


def _small_order(due: list) -> list:
    def slow(board) -> tuple[bool, bool]:
        provider = PROVIDERS.get(board.ats)
        return board.ats == "workday", provider is not None and provider.budget_s is not None

    return sorted(_read_order(due), key=slow)


# ---------------------------------------------------------------------------
# Reader (network only, no database)
# ---------------------------------------------------------------------------


def _spent(ats: str, started: dict[str, float], ahead: float = 0.0) -> bool:
    budget = PROVIDERS[ats].budget_s
    return budget is not None and time.monotonic() - started[ats] + ahead > budget


async def _pause(seconds: float) -> None:
    await asyncio.sleep(seconds)


async def _reader(
    queue: asyncio.Queue,
    results: asyncio.Queue,
    robots: Robots,
    summary: dict,
    started: dict[str, float],
    listed: dict[uuid.UUID, list[Posting] | None] | None = None,
    refused: list | None = None,
    small: bool = False,
) -> None:
    """Take boards from *queue*, read them over the network, put _Read results
    on *results*.  Runs until it gets None from the queue (sentinel).  Every
    posting of a board in *listed*, kept or not, is put there."""
    while True:
        schedule = await queue.get()
        if schedule is None:
            break

        started_at = datetime.datetime.now(tz=datetime.UTC)
        provider = PROVIDERS.get(schedule.ats)
        if provider is None:
            await results.put(_Read(
                schedule=schedule,
                status="failed",
                error=f"unknown provider: {schedule.ats}",
                started_at=started_at,
                finished_at=datetime.datetime.now(tz=datetime.UTC),
            ))
            continue

        started.setdefault(schedule.ats, time.monotonic())
        if _spent(schedule.ats, started):
            summary["boards_deferred"] += 1
            if small:
                await results.put(_deferred(schedule, "out of time"))
            continue
        if fetch.given_up(schedule.ats, schedule.token):
            summary["boards_deferred"] += 1
            if refused is not None:
                refused.append(schedule)
            continue

        board = Board(schedule.ats, schedule.token, schedule.company)

        # Read the board, retrying once on transient errors (timeout,
        # connection reset, incomplete page).
        result = jobs = boards_s = error = None
        for attempt in range(2):
            try:
                result, jobs, boards_s = await asyncio.to_thread(
                    read_board_listing, board, robots
                )
                error = None
            except Exception as exc:
                result, jobs, boards_s, error = None, None, 0.0, str(exc)[:200]

            # Decide whether to retry.
            if attempt == 0:
                is_transient = False
                if error is not None:
                    # Python-level exception: check the message.
                    is_transient = any(t in error.lower() for t in _TRANSIENT_REASONS)
                elif result is not None and result.status is ReadStatus.FAILED:
                    is_transient = result.reason in _TRANSIENT_REASONS

                if is_transient:
                    logger.info(
                        "Board %s/%s: transient failure, retrying in %.0fs",
                        schedule.ats, schedule.token, TRANSIENT_RETRY_DELAY,
                    )
                    await asyncio.sleep(TRANSIENT_RETRY_DELAY)
                    continue
            break

        finished_at = datetime.datetime.now(tz=datetime.UTC)

        # Exception on both attempts.
        if error is not None:
            await results.put(_Read(
                schedule=schedule,
                status="failed",
                error=error,
                boards_s=boards_s or 0.0,
                started_at=started_at,
                finished_at=finished_at,
            ))
            continue

        if result.reason == "refused":
            summary["boards_deferred"] += 1
            if refused is not None:
                refused.append(schedule)
            continue

        if result.status is ReadStatus.MISSING:
            logger.info("Board %s/%s: not found", schedule.ats, schedule.token)
            await results.put(_Read(
                schedule=schedule,
                status="missing",
                error=result.reason,
                boards_s=boards_s,
                started_at=started_at,
                finished_at=finished_at,
            ))
            continue

        if result.status is not ReadStatus.OK:
            reason = f"{result.reason}: {result.error}" if result.error else result.reason
            logger.warning(
                "Board %s/%s unread: %s", schedule.ats, schedule.token, reason
            )
            await results.put(_Read(
                schedule=schedule,
                status="failed",
                error=reason,
                boards_s=boards_s,
                started_at=started_at,
                finished_at=finished_at,
            ))
            continue

        # The board's logo: read off its page once, then kept on the schedule.
        (logo, website), logo_fresh = await _board_logo(schedule, bool(jobs))
        logo_url, domain = logo_columns(f"{schedule.ats}/{schedule.token}", logo, website)

        # Oversized board guard.
        listings = [
            job_to_listing(job, schedule.company).model_copy(
                update={"logo_url": logo_url, "company_domain": domain}
            )
            for job in jobs
        ]
        if len(listings) > MAX_BOARD_LISTINGS:
            error = f"oversized: {len(listings)} listings (max {MAX_BOARD_LISTINGS})"
            logger.warning("Board %s/%s: %s", schedule.ats, schedule.token, error)
            await results.put(_Read(
                schedule=schedule,
                status="failed",
                error=error,
                boards_s=boards_s,
                started_at=started_at,
                finished_at=finished_at,
            ))
            continue

        if listed is not None and schedule.id in listed:
            listed[schedule.id] = [
                Posting(job.apply_url, job.title, "; ".join(job.places) or None, job.posted_at, job.form_url)
                for job in result.jobs
            ]

        # Compute fingerprint for hot boards (D1).
        has_kept = bool(jobs)
        if has_kept or schedule.has_kept:
            fp = compute_fingerprint(f"{job.external_id}\n{job.apply_url}" for job in jobs)
        else:
            fp = None

        # Compare fingerprint to decide unchanged (D2, D8).
        unchanged = (
            fp is not None
            and schedule.fingerprint is not None
            and fp == schedule.fingerprint
        )

        inline_urls = [
            job.apply_url
            for job in jobs
            if job.page and job.page.version == providers.PAGE_VERSION
        ]

        all_postings = [(job.apply_url, job.external_id) for job in result.jobs]

        logger.info(
            "Board %s/%s: %d of %d postings kept (%d inline), %.1fs%s",
            schedule.ats,
            schedule.token,
            len(jobs),
            len(result.jobs),
            len(inline_urls),
            boards_s,
            " [unchanged]" if unchanged else "",
        )

        await results.put(_Read(
            schedule=schedule,
            status="done",
            listings=[] if unchanged else listings,
            all_postings=all_postings,
            inline_urls=[] if unchanged else inline_urls,
            boards_s=boards_s,
            fingerprint=fp,
            unchanged=unchanged,
            started_at=started_at,
            finished_at=finished_at,
            logo=(logo, website) if logo_fresh else None,
        ))


def _deferred(schedule, reason: str) -> _Read:
    now = datetime.datetime.now(tz=datetime.UTC)
    return _Read(schedule=schedule, status="deferred", error=reason, started_at=now, finished_at=now)


# ---------------------------------------------------------------------------
# Writer (single connection, batch transactions)
# ---------------------------------------------------------------------------


async def _write_batch(
    conn: AsyncConnection,
    batch: list[_Read],
    summary: dict,
    *,
    resolver: LocationResolver,
    role_resolver: RoleResolver,
    lease_id: uuid.UUID,
    holder: str,
    small: bool = False,
) -> bool:
    """Write one batch of board results in a single transaction (D7).

    Returns True on success, False if the lease was lost (H2) or the
    transaction failed."""
    # Snapshot counts before any writes so the exception handler can restore
    # them exactly, even when the exception fires before any increment ran.
    _ok_before = summary["boards_ok"]
    _unchanged_before = summary["boards_unchanged"]
    _missing_before = summary["boards_missing"]
    _failed_before = summary["boards_failed"]
    _scraped_before = summary["jobs_scraped"]
    reads = sum(r.status != "deferred" for r in batch)
    imported: set[str] = set()

    try:
        # 1. import_feed for changed boards only (D2).
        changed = [r for r in batch if r.status == "done" and not r.unchanged]
        if changed:
            all_listings: list[JobListing] = []
            for r in changed:
                all_listings.extend(r.listings)

            if all_listings:
                # Deduplicate by apply_url (H6): keep the listing with more data
                # (description_version set > unset, i.e. has description).
                seen: dict[str, JobListing] = {}
                for listing in all_listings:
                    existing = seen.get(listing.apply_url)
                    if existing is None or (listing.description and not existing.description):
                        seen[listing.apply_url] = listing
                all_listings = list(seen.values())

                if small:
                    stored = set(await conn.scalars(
                        select(Job_Post.apply_url).where(Job_Post.apply_url.in_(list(seen)))
                    ))
                    all_listings = [listing for listing in all_listings if listing.apply_url not in stored]
                    imported = {listing.apply_url for listing in all_listings}

            if all_listings:
                from app.scripts.import_jobs import import_feed

                await import_feed(
                    conn,
                    all_listings,
                    close_missing=False,
                    resolver=resolver,
                    role_resolver=role_resolver,
                )

        # 2. update_sources for every board read, unchanged ones too, one INSERT.
        source_boards = [
            (
                r.schedule.id,
                r.all_postings,
                {url: providers.PAGE_VERSION for url in r.inline_urls if not small or url in imported},
            )
            for r in batch
            if r.status == "done" and r.all_postings
        ]
        await bulk_update_sources(conn, source_boards)

        # 3. Bulk schedule updates.
        done_ids: list = []
        fp_pairs: list[tuple] = []
        missing_boards: list[tuple] = []
        failed_boards: list[tuple] = []
        for r in batch:
            if r.status == "done":
                done_ids.append(r.schedule.id)
                if r.fingerprint is not None:
                    fp_pairs.append((r.schedule.id, r.fingerprint))
                summary["boards_ok"] += 1
                if r.unchanged:
                    summary["boards_unchanged"] += 1
                summary["jobs_scraped"] += sum(not small or job.apply_url in imported for job in r.listings)
            elif r.status == "missing":
                missing_boards.append((r.schedule.id, r.schedule.missing_at))
                summary["boards_missing"] += 1
            elif r.status == "failed":
                failed_boards.append((r.schedule.id, r.schedule.consecutive_failures))
                summary["boards_failed"] += 1

        # One UPDATE for all done boards, one for all fingerprints,
        # one or two for missing, one for failed.
        if not small:
            await advance_reads(conn, done_ids)
            await advance_fingerprint(conn, fp_pairs)
            await bulk_record_missing(conn, missing_boards)
            await bulk_record_failure(conn, failed_boards)

        # 4. Bulk task log INSERT (D4, H3).
        task_rows = []
        for r in batch:
            status, error = "done" if r.status in ("done", "missing") else "failed", r.error
            if small and r.status != "done":
                status, error = "failed", HOURLY_FAILURE + (error or "no such board")
            task_rows.append({
                "schedule_id": r.schedule.id,
                "status": status,
                "started_at": r.started_at,
                "finished_at": r.finished_at,
                "boards_s": r.boards_s if r.boards_s is not None else None,
                "error": error,
            })
        await bulk_log_tasks(conn, task_rows)

        # 4b. Board logos read this round: kept on the schedule, and given to
        # the board's jobs stored before (an unchanged board imports nothing).
        await _save_logos(conn, [r for r in batch if r.status == "done" and r.logo])

        # 5. Renew cycle lease (H2).
        if not await renew_lease(conn, lease_id, holder):
            logger.error("Lease lost: another process took it; aborting batch")
            await conn.rollback()
            # Restore pre-batch counts (same as the except handler).
            summary["boards_ok"] = _ok_before
            summary["boards_unchanged"] = _unchanged_before
            summary["boards_missing"] = _missing_before
            summary["boards_failed"] = _failed_before + reads
            summary["jobs_scraped"] = _scraped_before
            summary["lease_lost"] = True
            return False

        # 6. Commit.
        await conn.commit()
        return True

    except Exception:
        board_keys = [f"{r.schedule.ats}/{r.schedule.token}" for r in batch]
        logger.exception(
            "Batch write failed for %d boards: %s",
            len(batch),
            ", ".join(board_keys),
        )
        try:
            await conn.rollback()
        except Exception:
            logger.exception("Rollback also failed")
        # Restore pre-batch counts and charge the whole batch to boards_failed.
        summary["boards_ok"] = _ok_before
        summary["boards_unchanged"] = _unchanged_before
        summary["boards_missing"] = _missing_before
        summary["boards_failed"] = _failed_before + reads
        summary["jobs_scraped"] = _scraped_before
        return False


async def _save_logos(conn: AsyncConnection, reads: list[_Read]) -> None:
    for r in reads:
        logo, website = r.logo
        logo_url, domain = logo_columns(f"{r.schedule.ats}/{r.schedule.token}", logo, website)
        await conn.execute(
            text(
                "UPDATE scraper_schedules SET logo_url = :logo, website = :website,"
                " logo_read_at = now() WHERE id = :id"
            ),
            {"logo": logo, "website": website, "id": r.schedule.id},
        )
        if logo_url is None and domain is None:
            continue
        # Only jobs no logo reached yet: a job keeps what another board gave it.
        await conn.execute(
            text(
                "UPDATE job_postings p SET company_logo_url = :logo_url,"
                " company_domain = :domain"
                " FROM job_sources s"
                " WHERE s.schedule_id = :id AND s.apply_url = p.apply_url"
                " AND p.company_logo_url IS NULL AND p.company_domain IS NULL"
            ),
            {"logo_url": logo_url, "domain": domain, "id": r.schedule.id},
        )


async def _drain_results(
    results: asyncio.Queue, summary: dict
) -> None:
    """Consume remaining results so readers unblock on the bounded queue.

    Called when the writer stops early (lease lost, transaction failure).
    Without this, readers block on ``results.put()`` and
    ``asyncio.gather`` on the reader tasks never returns."""
    keys: list[str] = []
    while True:
        item = await results.get()
        if item is _SENTINEL:
            break
        if item.status != "deferred":
            keys.append(f"{item.schedule.ats}/{item.schedule.token}")
    if keys:
        summary["boards_failed"] += len(keys)
        logger.warning(
            "Writer stopped early; discarded %d unwritten board results: %s",
            len(keys),
            ", ".join(keys),
        )


async def _writer(
    conn: AsyncConnection,
    results: asyncio.Queue,
    summary: dict,
    *,
    resolver: LocationResolver,
    role_resolver: RoleResolver,
    lease_id: uuid.UUID,
    holder: str,
    stored: Callable[[list[_Read]], Awaitable[None]] | None = None,
    small: bool = False,
) -> None:
    """Collect reader results, batch them and write each batch (D7).

    Batches when BATCH_BOARDS results are collected or BATCH_SECONDS have
    elapsed since the batch started, whichever comes first."""
    batch: list[_Read] = []
    batch_start = time.monotonic()

    async def flush() -> bool:
        nonlocal batch, batch_start
        if not batch:
            return True
        ok = await _write_batch(
            conn,
            batch,
            summary,
            resolver=resolver,
            role_resolver=role_resolver,
            lease_id=lease_id,
            holder=holder,
            small=small,
        )
        if ok and stored is not None:
            await stored(batch)
        batch = []
        batch_start = time.monotonic()
        return ok

    while True:
        # Wait for the next result, with a timeout so we flush partial batches.
        remaining = max(0.1, BATCH_SECONDS - (time.monotonic() - batch_start))
        try:
            item = await asyncio.wait_for(results.get(), timeout=remaining)
        except TimeoutError:
            # Timeout: flush the partial batch.
            if not await flush():
                await _drain_results(results, summary)
                return
            continue

        if item is _SENTINEL:
            break

        batch.append(item)

        if len(batch) >= BATCH_BOARDS and not await flush():
            await _drain_results(results, summary)
            return

    # Final flush (the last partial batch).
    await flush()


# ---------------------------------------------------------------------------
# Resolver construction (D9)
# ---------------------------------------------------------------------------


async def _build_resolvers(
    conn: AsyncConnection,
) -> tuple[LocationResolver, RoleResolver]:
    """Build LocationResolver and RoleResolver once per cycle (D9)."""
    countries = set((await conn.scalars(select(Country.code))).all())
    states = {
        row.code: row.name
        for row in await conn.execute(select(State.code, State.name))
    }
    resolver = await asyncio.to_thread(LocationResolver, countries, states)

    job_roles = {
        row.slug: row.name
        for row in await conn.execute(select(Job_Role.slug, Job_Role.name))
    }
    role_resolver = RoleResolver(job_roles)

    return resolver, role_resolver


def _all_listed(boards: list, listed: dict[uuid.UUID, list[Posting] | None]) -> BoardPostings:
    return BoardPostings(
        [posting for board in boards for posting in listed[board.id]],
        windowed=any(board.ats == "workday" for board in boards),
    )


async def _read_boards(
    boards: list,
    results: asyncio.Queue,
    robots: Robots | None,
    summary: dict,
    *,
    workers: int,
    listed: dict[uuid.UUID, list[Posting] | None] | None = None,
    started: dict[str, float] | None = None,
    small: bool = False,
) -> None:
    """Read *boards*. The ones that refused are asked again after a pause, a few
    times at most and only within their provider's `budget_s`: Workday refuses in
    spells of minutes (`scraper/docs/workday.md`)."""
    started = {} if started is None else started
    looks, ahead = (SMALL_LOOKS, 0.0) if small else (REFUSED_LOOKS, REFUSED_PAUSE)
    for look in range(looks):
        if look:
            if not small:
                logger.info("%d boards refused; asking again in %.0fs", len(boards), REFUSED_PAUSE)
                await _pause(REFUSED_PAUSE)
            summary["boards_deferred"] -= len(boards)
        fetch.reset_refusals()
        refused: list = []
        await _read_once(boards, results, robots, summary, started, listed, refused, workers, small)
        last = look == looks - 1
        boards = [] if last else [b for b in refused if not _spent(b.ats, started, ahead)]
        if small:
            for board in refused:
                if board not in boards:
                    await results.put(_deferred(board, "refused" if last else "out of time"))
        if not boards:
            break


async def _read_once(
    boards: list,
    results: asyncio.Queue,
    robots: Robots | None,
    summary: dict,
    started: dict[str, float],
    listed: dict[uuid.UUID, list[Posting] | None] | None,
    refused: list,
    workers: int,
    small: bool = False,
) -> None:
    queue: asyncio.Queue = asyncio.Queue()
    for board in boards:
        queue.put_nowait(board)
    # Sentinel per reader so each one stops.
    for _ in range(workers):
        queue.put_nowait(None)

    ended = await asyncio.gather(
        *(
            _reader(queue, results, robots, summary, started, listed, refused, small)
            for _ in range(workers)
        ),
        return_exceptions=True,
    )

    # H1: drain the input queue for boards no reader picked up (crash).
    for exc in ended:
        if isinstance(exc, BaseException):
            logger.error("Reader crashed: %s", exc)

    drained = 0
    while not queue.empty():
        item = queue.get_nowait()
        if item is None:
            continue  # skip sentinels
        await results.put(_Read(
            schedule=item,
            status="failed",
            error="reader crashed",
            started_at=datetime.datetime.now(tz=datetime.UTC),
            finished_at=datetime.datetime.now(tz=datetime.UTC),
        ))
        drained += 1
    if drained:
        logger.warning("Drained %d unread boards as failed", drained)


# ---------------------------------------------------------------------------
# Main cycle
# ---------------------------------------------------------------------------


async def run_cycle(
    engine: AsyncEngine,
    *,
    dry_run: bool = False,
    full: bool = False,
    workers: int = BOARD_WORKERS,
    seen: dict[str, BoardPostings] | None = None,
    small: bool = False,
) -> dict:
    """One full worker cycle.  Returns a summary dict.

    *seen* is filled with everything the boards of companies with an open
    list job listed, by `company_key`: `lists.link_employers` and
    `lists.refresh_lists` find the employer's posting there, in titles the
    shortlist drops and no table keeps.
    A company with a board not read this round is left out: a posting there
    could fit as well.

    Takes an *engine* (not a connection) because readers use no database and
    the writer opens its own connection."""
    if workers < 1:
        raise ValueError(f"workers must be >= 1, got {workers}")

    holder = f"worker-{uuid.uuid4().hex[:8]}"
    summary: dict = {
        "worker": holder,
        "synced": 0,
        "boards_ok": 0,
        "boards_unchanged": 0,
        "boards_missing": 0,
        "boards_failed": 0,
        "boards_deferred": 0,
        "boards_changed": 0,
        "jobs_scraped": 0,
        "descriptions_fetched": 0,
        "descriptions_failed": 0,
        "jobs_closed": 0,
        "jobs_abroad": 0,
        "jobs_linked": 0,
        "dry_run": dry_run,
    }

    async with engine.connect() as conn:
        # 1. Catalog diff + schedule read + db_now (D6, H4).
        all_rows, new_count, db_now = await sync_catalog_diff(conn)
        summary["synced"] = new_count

        if small:
            due = _small_order(await busy_boards(conn, all_rows, db_now))
        else:
            due = _read_order(select_due_from_rows(all_rows, db_now, full=full))

        # 2. Take cycle lease (D5).
        lease_id = await take_lease(conn, holder)
        if lease_id is None:
            logger.warning("Another cycle is running; exiting")
            await conn.rollback()
            summary["lease_held"] = True
            return summary
        await conn.commit()

        if dry_run:
            await release_lease(conn, lease_id, holder)
            await conn.commit()
            logger.info(
                "Dry run: would process %d boards; nothing was written", len(due)
            )
            summary["due_count"] = len(due)
            return summary

    # From here the lease is held. Everything runs inside try/finally so
    # the lease is released even when _build_resolvers or the read/write
    # phase crashes (finding #5: 30-min lockout prevention).
    try:
        # 4. Build resolvers once (D9).
        boards_of: dict[str, list] = {}
        async with engine.connect() as conn:
            resolver, role_resolver = await _build_resolvers(conn)
            if seen is not None:
                wanted = {company_key(*row) for row in await conn.execute(
                    select(Job_Post.company_name, Job_Post.company_domain).where(
                        Job_Post.source.is_not(None), Job_Post.status == dto.job_post_status.published
                    ).distinct()
                )}
                for schedule in all_rows:
                    if schedule.enabled and (key := company_key(schedule.company)) in wanted:
                        boards_of.setdefault(key, []).append(schedule)
            await conn.commit()

        # 5. Read boards in parallel (D4, D8), write batches (D7).
        results_queue: asyncio.Queue = asyncio.Queue(maxsize=BATCH_BOARDS * 2)

        robots = Robots()

        listed: dict = {board.id: None for boards in boards_of.values() for board in boards}

        waiting, written = dict(boards_of), set()

        async def link(batch: list[_Read]) -> None:
            written.update(r.schedule.id for r in batch if r.status == "done")
            ready = {key: _all_listed(boards, listed) for key, boards in waiting.items()
                     if all(board.id in written for board in boards)}
            if not ready:
                return
            for key in ready:
                del waiting[key]
            from app.scraper.lists import link_employers

            try:
                linked = await link_employers(write_conn, ready, resolver)
                await write_conn.commit()
                summary["jobs_linked"] += linked
            except Exception:
                logger.exception("Linking list jobs to %d companies' boards failed", len(ready))
                try:
                    await write_conn.rollback()
                except Exception:
                    logger.exception("Rollback also failed")

        async with engine.connect() as write_conn:
            writer_task = asyncio.create_task(
                _writer(
                    write_conn,
                    results_queue,
                    summary,
                    resolver=resolver,
                    role_resolver=role_resolver,
                    lease_id=lease_id,
                    holder=holder,
                    stored=link,
                    small=small,
                )
            )

            await _read_boards(
                due, results_queue, robots, summary, workers=workers, listed=listed, small=small
            )
            if summary["boards_deferred"]:
                logger.info("%d boards left for the next cycle", summary["boards_deferred"])

            # Signal the writer that all results are in.
            await results_queue.put(_SENTINEL)
            await writer_task

            # Count changed vs unchanged from the results the writer processed.
            summary["boards_changed"] = (
                summary["boards_ok"] - summary["boards_unchanged"]
            )

        for key, boards in boards_of.items():
            if all(listed[board.id] is not None for board in boards):
                seen[key] = _all_listed(boards, listed)

        if small:
            return summary

        # 6. Description enrichment (phase 2).
        #    Renew the lease first: phase 1 may have taken long enough for
        #    it to expire, and another worker could have taken it.
        async with engine.connect() as conn:
            if not summary.get("lease_lost"):
                if not await renew_lease(conn, lease_id, holder):
                    await conn.rollback()
                    summary["lease_lost"] = True
                    logger.warning("Lease lost before phase 2; skipping")
                else:
                    await conn.commit()
                    try:
                        await fetch_descriptions(
                            conn, summary, robots=robots, resolver=resolver,
                            role_resolver=role_resolver,
                        )
                    except Exception:
                        await conn.rollback()
                        logger.exception(
                            "Description enrichment failed; continuing to closures"
                        )

            # 7. Closure detection.  Always run when the lease is ours:
            #    a job removed in cycle N needs closures in cycle N+1 even
            #    when every board fingerprint-matches (advance_reads still
            #    moved the timestamps that make the job stale).
            if summary.get("lease_lost"):
                logger.warning(
                    "Skipping closures: lease was lost mid-cycle"
                )
            elif summary["boards_ok"] > 0:
                summary["jobs_closed"] = await detect_and_close(conn)
                await conn.commit()
                from app.scripts.import_jobs import keep_us_jobs

                summary["jobs_abroad"] = await keep_us_jobs(conn, resolver)
                await conn.commit()
            else:
                logger.info("No boards read; skipping closure detection")

    finally:
        # 8. Release cycle lease (always, even on crash).
        async with engine.connect() as conn:
            try:
                await release_lease(conn, lease_id, holder)
                await conn.commit()
            except Exception:
                logger.exception("Failed to release lease; it will expire")

    return summary


