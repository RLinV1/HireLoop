"""Keep the Jobs page fresh inside the self-hosted stack: scrape and import
when the stack starts, then again on a timer while it runs.

    uv run python -m app.scripts.job_refresh            # loop: now, then every JOBS_REFRESH_HOURS
    uv run python -m app.scripts.job_refresh --once     # one round, then exit

Each round is one scrape cycle (`app.scraper.worker.run_cycle`): it reads
every due board in `scraper/boards.csv` over plain HTTP, honouring each
host's robots.txt, and publishes what it keeps straight into Postgres through
`import_feed`. Then it reads the postings Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's
public GitHub lists name (`app.scraper.lists`; JOBS_LISTS=0 turns it off).
Before the lists, one job on two of a company's boards becomes one
(`app.scraper.board_copies`; JOBS_JOIN_COPIES=0 turns it off).
Then it reads the postings behind list jobs that have no description yet
(`app.scraper.descriptions.describe_lists`). Then it tells the followers
of a company about its new jobs (`app.services.company_follows`). Then it fills in the logos of jobs that have none (`app.scraper.logo_backfill`;
COMPANY_LOGOS=0 turns it off). Then it deletes rows past their period
(`app.services.retention`). Then it reads Tailor's keywords for up to
JOBS_KEYWORDS_PER_ROUND postings that have none.

**The keyword step is local only.** It asks one endpoint, the Ollama at
JOBS_OLLAMA_URL (the stack's `ollama` service by default), and never Scout's
SCOUT_* chain, so a hosted model set up for Scout is never used here and
there is no hosted fallback. While Local AI is off (Settings > AI Models,
the default) the step is skipped; with no Ollama running it logs one
warning and the round goes on.

A failed round is logged and the loop waits for the next one: one bad board
or a database restart must not stop jobs from refreshing. The cycle lease
(`scraper_cycle_leases`) keeps a manual `scrape_worker` run and this loop
from overlapping; the one that loses the lease does nothing that round and
tries again in five minutes. A deploy that stops a round leaves its lease
behind for up to 30 minutes, so waiting for the next round cost three hours.

Before the first round, an empty stack's Jobs page is filled from the job
postings snapshot the repo carries, which a GitHub Actions workflow refreshes
every 6 hours (`app.scraper.snapshot`; JOBS_SNAPSHOT=0 turns it off,
JOBS_SNAPSHOT_URL picks where the newest copy is downloaded from, empty for
the bundled copy only). Each round then adds the newest snapshot's Workday and iCIMS
postings the stack does not hold (JOBS_SNAPSHOT=0 turns that off too), and closes the snapshot's postings that no
board read found again within two days. The two public lists are read before
the first round too, since that round takes many minutes.

Settings (environment): JOBS_REFRESH_HOURS (default 3, the quiet-board
stagger's slot; 0 runs one round, then idles until stopped), JOBS_REFRESH_FULL_FIRST (default off:
"1" makes the first round a --full read), JOBS_KEYWORDS_PER_ROUND (default
100; 0 skips keywords), JOBS_OLLAMA_URL, JOBS_OLLAMA_MODEL. With
JOBS_LISTS (default on; "0" skips the Simplify, SpeedyApply, coawp, CareerKernel and Jobright lists),
JOBS_CLOSED_CHECK (default on; "0" never asks a job's own page whether it closed). With
JOBS_OLLAMA_MODEL unset, the model picked in Settings > AI Models
(`ai_settings`) is used, then qwen3.5:4b.
Keywords run only while Local AI is turned on in Settings > AI Models
(`ai_settings.local_enabled`, off by default).

Between full rounds a small round runs every hour: the public lists, then the
boards with a recent posting (`run_cycle(small=True)`), adding only new
postings and closing no board job. JOBS_HOURLY (default on; "0" turns it off).
"""

from __future__ import annotations

import argparse
import asyncio
import logging
import os
import signal

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM
from workit_scout.settings import Endpoint
from workit_scraper import lists as public_lists

from app.db import get_engine
from app.scraper import board_copies
from app.scraper.descriptions import describe_lists
from app.scraper.gone_links import close_gone_links
from app.scraper.lists import history_since, refresh_lists
from app.scraper.logo_backfill import backfill_logos
from app.scraper.snapshot import add_missing, seed, snapshot_on, sweep
from app.scraper.worker import run_cycle
from app.scripts.import_jobs import KEYWORDS_PER_RUN, _extract_keywords, retag
from app.services.company_follows import notify_followers
from app.services.local_models import OLLAMA_TEMPERATURE
from app.services.retention import purge

logger = logging.getLogger("job_refresh")

DEFAULT_HOURS = 3.0
LEASE_RETRY_SECONDS = 300
SMALL_ROUND_SECONDS = 3600
DEFAULT_OLLAMA_URL = "http://ollama:11434/v1"
DEFAULT_OLLAMA_MODEL = "qwen3.5:4b"


def _env_float(name: str, default: float) -> float:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    value = float(raw)
    if value < 0:
        raise ValueError(f"{name} must be 0 or more, got {raw}")
    return value


def _env_int(name: str, default: int) -> int:
    return int(_env_float(name, default))


def local_endpoint(chosen: str | None = None) -> Endpoint:
    """The keyword step's one model: the local Ollama, never Scout's chain.
    JOBS_OLLAMA_MODEL wins over `chosen`, the model saved in Settings."""
    url = os.environ.get("JOBS_OLLAMA_URL", "").strip() or DEFAULT_OLLAMA_URL
    model = os.environ.get("JOBS_OLLAMA_MODEL", "").strip() or chosen or DEFAULT_OLLAMA_MODEL
    return Endpoint(url, model, None, "none", OLLAMA_TEMPERATURE)


def local_llm(chosen: str | None = None) -> LLM:
    """A chain of that one endpoint: no key and no second endpoint, so
    nothing falls back to a hosted model."""
    return LLM([local_endpoint(chosen)])


async def chosen_model(conn) -> str | None:
    """The model saved in Settings > AI Models, or None (no row, or a
    database not migrated yet).

    The read's transaction ends here: `_extract_keywords` begins its own on
    the same connection, and an autobegun one left open made every round
    with a keyword limit fail ("already initialized a Transaction")."""
    try:
        return (
            await conn.execute(text("SELECT ollama_model FROM ai_settings WHERE id = 1"))
        ).scalar_one_or_none()
    except Exception:
        return None
    finally:
        await conn.rollback()


async def local_on(conn) -> bool:
    """Whether Local AI is turned on in Settings > AI Models. Off (the
    default, no row, or a database not migrated yet), keywords are skipped:
    nothing asks Ollama until a user turns it on. Ends its read like
    `chosen_model`."""
    try:
        return bool(
            (
                await conn.execute(text("SELECT local_enabled FROM ai_settings WHERE id = 1"))
            ).scalar_one_or_none()
        )
    except Exception:
        return False
    finally:
        await conn.rollback()


def closed_check_on() -> bool:
    return os.environ.get("JOBS_CLOSED_CHECK", "").strip().lower() not in {"0", "off", "false", "no"}


def lists_on() -> bool:
    return os.environ.get("JOBS_LISTS", "").strip().lower() not in {"0", "off", "false", "no"}


def hourly_on() -> bool:
    return os.environ.get("JOBS_HOURLY", "").strip().lower() not in {"0", "off", "false", "no"}


async def clean_up(engine) -> int:
    async with AsyncSession(engine) as db:
        counts = await purge(db)
        await db.commit()
    return sum(count or 0 for count in counts.values())


async def one_round(*, full: bool, keywords_limit: int, lists: bool = True) -> dict:
    """One scrape cycle, then the public lists, then keywords. Returns the
    cycle's summary, with the lists' under "lists" and the number of postings
    that got keywords under "keywords"."""
    engine = get_engine()
    seen: dict | None = {} if lists else None
    try:
        summary = await run_cycle(engine, full=full, seen=seen)
        summary["keywords"] = 0
        if snapshot_on() and not summary.get("lease_held"):
            try:
                if added := await add_missing(engine):
                    summary["snapshot_added"] = added
            except Exception:
                logger.exception("Adding the snapshot's postings failed")
        if board_copies.on() and not summary.get("lease_held"):
            # One job on two of a company's boards becomes one, before the lists
            # compare their jobs with the boards'.
            try:
                if joined := await board_copies.join_board_copies(engine):
                    summary["board_copies_joined"] = joined
            except Exception:
                logger.exception("Joining copies of one job on two boards failed")
        if lists and not summary.get("lease_held"):
            # After the boards and the snapshot, so a posting either found wins. A failed
            # list step must not cost the round its keywords.
            try:
                summary["lists"] = await refresh_lists(engine, seen=seen)
            except Exception:
                logger.exception("Reading the public lists failed")
            try:
                summary["list_details"] = await describe_lists(engine)
            except Exception:
                logger.exception("Reading the public lists' job pages failed")
        if closed_check_on() and not summary.get("lease_held"):
            try:
                if asked := await close_gone_links(engine):
                    summary["gone_links"] = asked
            except Exception:
                logger.exception("Checking jobs for closed postings failed")
        if not summary.get("lease_held"):
            # Seeded snapshot jobs no board read has found again close here.
            try:
                if closed := await sweep(engine):
                    summary["snapshot_closed"] = closed
            except Exception:
                logger.exception("Closing stale snapshot postings failed")
            try:
                summary["follow_notices"] = await notify_followers(engine)
            except Exception:
                logger.exception("Telling followers about new jobs failed")
        if not summary.get("lease_held"):
            # Jobs the cycle didn't read this round (resting boards, the
            # lists' jobs) get their logos here. A failure costs only logos.
            try:
                summary["logos"] = await backfill_logos(engine)
            except Exception:
                logger.exception("Filling in company logos failed")
            try:
                summary["old_rows_deleted"] = await clean_up(engine)
            except Exception:
                logger.exception("Deleting rows past their period failed")
        if keywords_limit and not summary.get("lease_held"):
            async with engine.connect() as conn:
                if await local_on(conn):
                    chosen = await chosen_model(conn)
                    summary["keywords"] = await _extract_keywords(
                        conn, local_llm(chosen), limit=keywords_limit
                    )
        return summary
    finally:
        await engine.dispose()


async def small_round(*, lists: bool) -> dict:
    engine = get_engine()
    summary: dict = {}
    found = None
    seen: dict | None = {} if lists else None
    try:
        if lists:
            try:
                found = await asyncio.to_thread(public_lists.read, since=await history_since(engine))
                await refresh_lists(engine, read=lambda: found, only_new=True)
            except Exception:
                logger.exception("Reading the public lists failed")
        try:
            summary = await run_cycle(engine, small=True, seen=seen)
        except Exception:
            logger.exception("Reading the busy boards failed")
        if summary.get("lease_held"):
            return summary
        if board_copies.on():
            try:
                await board_copies.join_board_copies(engine)
            except Exception:
                logger.exception("Joining copies of one job on two boards failed")
        if found is not None:
            try:
                await refresh_lists(engine, read=lambda: found, seen=seen, only_new=True)
            except Exception:
                logger.exception("Adding the public lists' postings failed")
        try:
            summary["follow_notices"] = await notify_followers(engine)
        except Exception:
            logger.exception("Telling followers about new jobs failed")
        return summary
    finally:
        await engine.dispose()


async def wait_for_full_round(stop: asyncio.Event, seconds: float) -> None:
    loop = asyncio.get_running_loop()
    due = loop.time() + seconds
    while not stop.is_set():
        left = due - loop.time()
        small = hourly_on() and left > SMALL_ROUND_SECONDS
        try:
            await asyncio.wait_for(stop.wait(), timeout=SMALL_ROUND_SECONDS if small else max(left, 0))
            return
        except TimeoutError:
            pass
        if not small:
            return
        try:
            logger.info("Small round done: %s", await small_round(lists=lists_on()))
        except Exception:
            logger.exception("Small round failed; trying again at the next one")


async def seed_once() -> None:
    """Fill an empty stack's Jobs page from the committed snapshot before the
    first scrape, which takes many minutes (`app/scraper/snapshot.py`). A
    failure is logged: the scrape fills the page anyway."""
    engine = get_engine()
    try:
        await seed(engine)
    except Exception:
        logger.exception("Seeding the Jobs page from the snapshot failed")
    finally:
        await engine.dispose()


async def read_lists_once() -> None:
    """The public lists before the first scrape, which takes
    many minutes, so their jobs show at once. Each round reads them again
    after its boards. A failure is logged: the round tries again."""
    engine = get_engine()
    try:
        logger.info("Read the public lists: %s", await refresh_lists(engine))
    except Exception:
        logger.exception("Reading the public lists failed")
    finally:
        await engine.dispose()


async def retag_once() -> None:
    """File every listed job under the roles this version's words give its
    title, once at start: a board that hasn't changed is never imported again.
    A failure is logged: the next start tries again."""
    engine = get_engine()
    try:
        logger.info("Filed %d jobs under other roles", await retag(engine))
    except Exception:
        logger.exception("Filing the jobs under their roles failed")
    finally:
        await engine.dispose()


async def main(*, once: bool) -> None:
    hours = _env_float("JOBS_REFRESH_HOURS", DEFAULT_HOURS)
    keywords_limit = _env_int("JOBS_KEYWORDS_PER_ROUND", KEYWORDS_PER_RUN)
    full = os.environ.get("JOBS_REFRESH_FULL_FIRST", "").strip() == "1"
    # Hours 0: one round, then idle until stopped. Exiting would make
    # Compose's `restart: unless-stopped` start another round at once.
    idle_after_first = hours == 0

    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        try:
            loop.add_signal_handler(sig, stop.set)
        except NotImplementedError:  # Windows: Ctrl+C still raises KeyboardInterrupt
            pass

    if snapshot_on():
        await seed_once()
    await retag_once()
    if lists_on():
        await read_lists_once()

    while not stop.is_set():
        try:
            summary = await one_round(full=full, keywords_limit=keywords_limit, lists=lists_on())
            logger.info("Round done: %s", summary)
            if summary.get("boards_failed") and not summary.get("boards_ok") and not summary.get("boards_unchanged"):
                # Every board stayed unread, which is no site's doing: the
                # container cannot reach them over HTTPS. A robots.txt that
                # cannot be fetched counts as "disallowed", so each board
                # logs "unread: unreachable".
                logger.warning(
                    "No board could be read. Check this container's internet access; behind a "
                    "TLS-intercepting proxy set EXTRA_CA_FILE in selfhost/.env and rebuild "
                    "(selfhost/README.md, Restricted networks)."
                )
        except Exception:  # one failed round must not end the loop
            logger.exception("Round failed; trying again at the next one")
            summary = {}
        if once:
            return
        if summary.get("lease_held"):
            logger.info("Another round holds the lease; trying again in %d seconds", LEASE_RETRY_SECONDS)
            try:
                await asyncio.wait_for(stop.wait(), timeout=LEASE_RETRY_SECONDS)
            except TimeoutError:
                pass
            continue
        full = False
        if idle_after_first:
            logger.info("JOBS_REFRESH_HOURS is 0: no more rounds until restarted")
            await stop.wait()
            return
        logger.info("Next full round in %.1f hours", hours)
        await wait_for_full_round(stop, hours * 3600)


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(name)s %(levelname)s %(message)s",
    )
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--once", action="store_true", help="one round, then exit")
    args = parser.parse_args()
    asyncio.run(main(once=args.once))
