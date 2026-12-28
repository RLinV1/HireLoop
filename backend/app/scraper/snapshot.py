"""The job postings snapshot: a fresh install's first Jobs page.

The Scrape jobs workflow (`.github/workflows/scrape-jobs.yml`) publishes the
scraper's feed every 6 hours as `feed.json.gz` on the repo's `job-postings`
branch (one commit, replaced each run; about 90 MB of JSON, so not on `main`).
The image carries an older copy, `data/feed.json`.
A fresh stack's own first scrape takes 10 to 40 minutes, so until then the
Jobs page would be empty. `seed` fills it from the snapshot once:

- **Only an empty stack is seeded**: no scraped board job at all (any status).
  A stack that ever scraped or imported a feed keeps its own postings; an old
  snapshot never overwrites newer reads.
- **The newest snapshot first.** With `JOBS_SNAPSHOT_URL` set (the default is
  the `job-postings` branch's copy on raw.githubusercontent.com) it is
  downloaded once;
  a failed download, or one that doesn't parse as `schemas/jobs.py` rows
  (a stack older than the repo's schema), falls back to the copy bundled in
  the image. An empty `JOBS_SNAPSHOT_URL` reads only the bundled copy, and
  `JOBS_SNAPSHOT=0` seeds nothing (`selfhost/NO-PHONE-HOME.md`).
- **Seeded jobs are ordinary board jobs** (source NULL) and close nothing
  (`close_missing=False`). The board cycle claims each one it finds again:
  its read writes the job's `job_sources` row, and from then on the
  two-read closure rule covers it.

`add_missing` then runs each round, on any stack, before the public lists are
read. Workday's bot check turns most of a server's requests away, a different
share on each network, so GitHub's scraper, or a home computer
(`scraper/publish_from_home.py`), reads boards this stack may not. The newest
snapshot's recent postings on `READ_ELSEWHERE` are added when the stack holds no
job with their link or posting number, open or closed. A public list's job with no
description does not count, so the full posting takes its place. The lists step then closes
its own copy of a job added here.

`sweep` closes what the cycle never claims. A seeded job has no
`job_sources` row until a board read lists it, so one still without a row
`SNAPSHOT_KEEP` after its last update (one on `READ_ELSEWHERE`: `RECENT_DAYS`, as a
round of its boards takes days) was not found by any complete read: its
posting closed between the snapshot and the stack's first reads. It closes
with reason `unknown`. Only once the cycle has completed two reads of some
board (`prior_read_at`), so a stack that cannot reach the internet keeps its
snapshot rather than losing every job.
"""

from __future__ import annotations

import asyncio
import datetime as dt
import gzip
import io
import logging
import os
import urllib.request
from collections.abc import Iterable
from pathlib import Path

from pydantic import TypeAdapter
from sqlalchemy import and_, case, exists, func, or_, select, text, update
from sqlalchemy.ext.asyncio import AsyncEngine

from app.models import dto
from app.models.jobs import Job_Post
from app.models.scraper import Job_Source
from app.schemas.jobs import JobListing
from app.scraper.constants import RECENT_DAYS

logger = logging.getLogger(__name__)

_jobs = Job_Post.__table__
_sources = Job_Source.__table__
_FEED = TypeAdapter(list[JobListing])

BUNDLED = Path(__file__).parents[2] / "data" / "feed.json"
DEFAULT_URL = "https://raw.githubusercontent.com/RLinV1/HireLoop/job-postings/feed.json.gz"
# Long enough for every board to be read twice: quiet boards wait at most a
# day (scraper QUIET_LONGEST). Not `READ_ELSEWHERE`: `sweep` keeps those longer.
SNAPSHOT_KEEP = dt.timedelta(days=2)
READ_ELSEWHERE = (".myworkdayjobs.com/", ".icims.com/")
DOWNLOAD_TIMEOUT_S = 120
# The download and the JSON inside it. A full feed was 19 MB gzipped, 88 MB
# of JSON, on 2026-12-12.
MAX_BYTES = 128 * 1024 * 1024
MAX_JSON_BYTES = 1024 * 1024 * 1024


def parse_feed(data: bytes) -> list[JobListing]:
    """feed.json's rows, from the JSON or from it gzipped."""
    if data[:2] == b"\x1f\x8b":
        with gzip.GzipFile(fileobj=io.BytesIO(data)) as unzipped:
            data = unzipped.read(MAX_JSON_BYTES + 1)
        if len(data) > MAX_JSON_BYTES:
            raise ValueError(f"over {MAX_JSON_BYTES} bytes unzipped")
    return _FEED.validate_json(data)


def snapshot_on() -> bool:
    return os.environ.get("JOBS_SNAPSHOT", "").strip().lower() not in {"0", "off", "false", "no"}


def snapshot_url() -> str:
    raw = os.environ.get("JOBS_SNAPSHOT_URL")
    return DEFAULT_URL if raw is None else raw.strip()


def _download(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "hireloop-snapshot/0.1"})
    with urllib.request.urlopen(request, timeout=DOWNLOAD_TIMEOUT_S) as response:
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError(f"over {MAX_BYTES} bytes")
    return data


def load(url: str, bundled: Path = BUNDLED, *, download=_download) -> tuple[list[JobListing], str]:
    """The snapshot's rows and where they came from: the download when it
    parses, else the bundled file. Raises only when neither can be read."""
    if url:
        try:
            return parse_feed(download(url)), url
        except Exception as exc:
            logger.warning("Snapshot download failed (%s); using the bundled copy", type(exc).__name__)
    return parse_feed(bundled.read_bytes()), str(bundled)


async def _has_scraped_jobs(conn) -> bool:
    return bool(await conn.scalar(
        select(exists().where(_jobs.c.company_id.is_(None), _jobs.c.source.is_(None),
                              _jobs.c.added_by_student.is_(False)))
    ))


async def seed(engine: AsyncEngine, *, url: str | None = None, bundled: Path = BUNDLED,
               download=_download) -> int:
    """Import the snapshot into an empty stack. Returns the rows imported, 0
    when the stack already has scraped jobs."""
    async with engine.connect() as conn:
        if await _has_scraped_jobs(conn):
            return 0
    listings, origin = await asyncio.to_thread(
        load, snapshot_url() if url is None else url, bundled, download=download
    )
    if not listings:
        return 0
    from app.scripts.import_jobs import import_feed

    async with engine.begin() as conn:
        # Checked again inside the write: a manual import may have landed.
        if await _has_scraped_jobs(conn):
            return 0
        report = await import_feed(conn, listings, close_missing=False)
    logger.info("Seeded the Jobs page with %d postings from %s", report.inserted, origin)
    return report.inserted


def _on_these(column):
    return or_(*(column.contains(host, autoescape=True) for host in READ_ELSEWHERE))


def recent_elsewhere(listings: list[JobListing]) -> list[JobListing]:
    """The `READ_ELSEWHERE` postings still inside the Jobs page's window."""
    since = dt.datetime.now(dt.UTC) - dt.timedelta(days=RECENT_DAYS)
    return [
        row for row in listings
        if any(host in row.apply_url for host in READ_ELSEWHERE) and row.posted_at
        and dt.datetime.fromisoformat(row.posted_at) >= since
    ]


def not_held(listings: list[JobListing], urls: Iterable[str]) -> list[JobListing]:
    """The listings no link in `urls` names, by link or posting number, each once."""
    from app.scraper.lists import posting_key

    held = set(urls)
    keys = {posting_key(url) for url in held} - {None}
    missing = []
    for row in listings:
        key = posting_key(row.apply_url)
        if row.apply_url in held or key in keys:
            continue
        held.add(row.apply_url)
        if key:
            keys.add(key)
        missing.append(row)
    return missing


async def add_missing(engine: AsyncEngine, *, url: str | None = None, download=_download) -> int:
    """Add the newest snapshot's `READ_ELSEWHERE` postings this stack does not
    hold, in any status, so its own reads and closures always win. Returns how many."""
    url = snapshot_url() if url is None else url
    if not url:
        return 0
    listings = recent_elsewhere(await asyncio.to_thread(lambda: parse_feed(download(url))))
    if not listings:
        return 0
    from app.scripts.import_jobs import import_feed

    async with engine.begin() as conn:
        held = (await conn.scalars(
            select(_jobs.c.apply_url).where(
                _on_these(_jobs.c.apply_url),
                or_(_jobs.c.source.is_(None), _jobs.c.description.is_not(None)),
            )
        )).all()
        missing = not_held(listings, held)
        if not missing:
            return 0
        report = await import_feed(conn, missing, close_missing=False)
    return report.inserted


async def sweep(engine: AsyncEngine, *, keep: dt.timedelta = SNAPSHOT_KEEP) -> int:
    """Close published scraped board jobs that no complete board read has
    listed since `keep` ago (module docstring). Returns how many closed."""
    async with engine.begin() as conn:
        read_twice = await conn.scalar(
            text("SELECT EXISTS (SELECT 1 FROM scraper_schedules WHERE prior_read_at IS NOT NULL)")
        )
        if not read_twice:
            return 0
        now = func.now()
        result = await conn.execute(
            update(_jobs)
            .where(and_(
                _jobs.c.company_id.is_(None),
                _jobs.c.source.is_(None),
                _jobs.c.added_by_student.is_(False),
                _jobs.c.status == dto.job_post_status.published,
                _jobs.c.updated_at < case(
                    (_on_these(_jobs.c.apply_url),
                     now - dt.timedelta(days=RECENT_DAYS)),
                    else_=now - keep,
                ),
                ~exists().where(_sources.c.apply_url == _jobs.c.apply_url),
            ))
            .values(status=dto.job_post_status.closed, closes_at=now, closed_reason="unknown",
                    updated_at=now, embedding=None)
        )
    closed = result.rowcount or 0
    if closed:
        logger.info("Closed %d snapshot postings no board read found again", closed)
    return closed
