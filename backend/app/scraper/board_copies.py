"""One job on two of a company's boards becomes one (`join_board_copies`).

A company can list one job on more than one of its boards: a campus board and
its main careers board (BGE's `bgeinc` and `bgeinccampus`, Astera Labs'
`asteralabs` and `asteraearlycareer2026`), two Workday careers sites of one
tenant (Autodesk's `ext` and `uni`), or an old and a new hiring system while it
moves. Each copy has its own link, so the import stores two jobs and the Jobs
page shows the same card twice. Before 2027-01-01 nothing joined them: the
CLI's `shortlist.pick` joined only a Workday requisition, and the stack's worker
imports each board on its own.

A wrong join hides a real job, so a pair must be the same job twice over:

- **Same posting number on one site** (`lists.posting_key`, where the hiring
  system names the number: a Workday requisition is unique in its tenant), or
- **Different boards of one company** (`company_key`), the same title by
  `same_job.Title.same` (no level joins another), the same place (both texts
  name one, or are the same words), and put up within `DAYS` of each other.

A company that lists several openings with one title and place on one board
(Kong's four "Account Development Representative" postings) has no copy to
pair, so a group where any board holds two postings is left alone. Only board
postings join: a list's job already defers to a board's (`lists.py`).

A join is `services.merge_jobs.merge_jobs` with no admin: applications move to
the kept job, the copy closes with `merged_into` set (so no import reopens it),
and an admin can Restore it for 90 days from Admin > Duplicates. A pair an admin
restored, or a report an admin marked Not Duplicates, is never joined again.
"""

from __future__ import annotations

import datetime as dt
import logging
import os
import uuid
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from typing import TYPE_CHECKING

from workit_scraper.providers import urls

from app.scraper.same_job import _PER_SITE, Places, company_key, norm, posting_key

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

logger = logging.getLogger(__name__)

DAYS = 3
# At most this many joins a round: a rule gone wrong hides no more than this.
MOST = 300
# Systems whose posting number `posting_key` reads where the system puts it, or
# whose ids are unique across every company (Greenhouse, Ashby, Lever).
_NUMBERED = frozenset({
    "myworkdayjobs.com", "oraclecloud.com", "icims.com", "adp.com", "applytojob.com", "bamboohr.com",
    "csod.com", "dayforcehcm.com", "jobvite.com", "workable.com", "greenhouse.io", "ashbyhq.com", "lever.co",
})


def on() -> bool:
    """`JOBS_JOIN_COPIES=0` turns the pass off."""
    return os.environ.get("JOBS_JOIN_COPIES", "1").strip().lower() not in ("0", "false", "no", "off")


@dataclass(frozen=True)
class Stored:
    """One open board posting, as the pass reads it."""

    id: uuid.UUID
    apply_url: str
    company: str
    title: str
    location: str | None
    student: bool
    posted_at: dt.datetime | None
    created_at: dt.datetime | None
    described: bool


def board_of(url: str) -> str:
    """The board a link is on: its hiring system and token, else its host."""
    keys = urls.board_keys(url)
    if keys:
        ats, token = keys[0]
        return f"{ats}/{token.lower()}"
    rest = url.split("//", 1)[-1]
    return rest.split("/", 1)[0].lower()


def _system(key: tuple[str, str]) -> str:
    return ".".join(key[0].split(".")[-2:])


def _number(url: str) -> tuple[str, str] | None:
    key = posting_key(url)
    return key if key and _system(key) in _NUMBERED else None


def _numbered_apart(one: str, other: str) -> bool:
    """Two posting numbers on one company's site are two jobs, whatever their
    titles (BMO's `external` and `campus` Workday sites). Only where the site is
    the company's own host: Greenhouse's numbers differ on every board."""
    here, there = posting_key(one), posting_key(other)
    return bool(here and there and here[0] == there[0] and _system(here) in _PER_SITE and here[1] != there[1])


def _close(one: Stored, other: Stored) -> bool:
    if one.posted_at and other.posted_at:
        return abs(one.posted_at - other.posted_at) <= dt.timedelta(days=DAYS)
    if one.posted_at or other.posted_at:
        return False
    return bool(one.created_at and other.created_at
                and abs(one.created_at - other.created_at) <= dt.timedelta(days=DAYS))


def _same_place(places: Places, one: str | None, other: str | None) -> bool:
    if norm(one) == norm(other):
        return True
    return places.surely_agree(one, other) and not places.other_town(one, other)


def _keep(group: list[Stored]) -> Stored:
    """The copy a group keeps: one with a description, then the one stored
    first (users have had it longest), then by link so a rerun picks the same."""
    never = dt.datetime.max.replace(tzinfo=dt.UTC)
    return min(group, key=lambda job: (not job.described, job.created_at or never, job.apply_url))


def find_copies(
    rows: Iterable[Stored], places: Places, *, apart: set[frozenset[uuid.UUID]] = frozenset()
) -> list[tuple[Stored, Stored]]:
    """(keep, drop) pairs: each drop is a copy of its keep. `apart` holds pairs
    an admin said are two jobs."""
    rows = list(rows)
    pairs: dict[frozenset[uuid.UUID], tuple[Stored, Stored]] = {}

    # Same posting number on one site, in one place: the place a copy names
    # would be lost with it otherwise.
    by_number: dict[tuple[str, tuple[str, str]], list[Stored]] = defaultdict(list)
    for row in rows:
        if number := _number(row.apply_url):
            by_number[(company_key(row.company), number)].append(row)
    taken: set[uuid.UUID] = set()
    for group in by_number.values():
        if len(group) < 2:
            continue
        keep = _keep(group)
        for row in group:
            if (
                row is not keep and frozenset((keep.id, row.id)) not in apart
                and _same_place(places, keep.location, row.location)
            ):
                pairs[frozenset((keep.id, row.id))] = (keep, row)
                taken |= {keep.id, row.id}

    # Different boards: same company, title and place.
    by_title: dict[tuple[str, tuple[str, ...]], list[tuple[Stored, object, str | None]]] = defaultdict(list)
    for row in rows:
        if row.id in taken:
            continue
        title, place = places.read(row.title, row.location, row.student)
        if title.words:
            by_title[(company_key(row.company), title.words)].append((row, title, place))
    for group in by_title.values():
        if len({board_of(row.apply_url) for row, _, _ in group}) < 2:
            continue
        for cluster in _clusters(group, places):
            boards = [board_of(row.apply_url) for row in cluster]
            if len(cluster) < 2 or len(set(boards)) != len(boards):
                continue
            keep = _keep(cluster)
            drops = [row for row in cluster if row is not keep]
            if any(frozenset((keep.id, row.id)) in apart for row in drops):
                continue
            for row in drops:
                pairs[frozenset((keep.id, row.id))] = (keep, row)
    # A posting joined by its number takes no part in the title rule, so no
    # posting is both kept and dropped in one round.
    return sorted(pairs.values(), key=lambda pair: (pair[0].apply_url, pair[1].apply_url))


def _clusters(group: list[tuple[Stored, object, str | None]], places: Places) -> list[list[Stored]]:
    """The postings of one company and title that are one job, joined by every
    pair that is the same job. A cluster that holds two postings of one board
    is several openings, and the caller leaves it."""
    parent = list(range(len(group)))

    def root(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, (one, one_title, one_place) in enumerate(group):
        for j in range(i + 1, len(group)):
            other, other_title, other_place = group[j]
            if (
                one_title.same(other_title)
                and _same_place(places, one_place, other_place)
                and _close(one, other)
                and not _numbered_apart(one.apply_url, other.apply_url)
            ):
                parent[root(i)] = root(j)
    clusters: dict[int, list[Stored]] = defaultdict(list)
    for i, (row, _, _) in enumerate(group):
        clusters[root(i)].append(row)
    return list(clusters.values())


async def _apart(db: AsyncSession) -> set[frozenset[uuid.UUID]]:
    """Pairs an admin said are two jobs: a merge they restored, or a report
    they marked Not Duplicates."""
    from sqlalchemy import select

    from app.models.duplicates import Duplicate_Report, Duplicate_Report_Job, Job_Merge

    restored = await db.execute(
        select(Job_Merge.kept_id, Job_Merge.dropped_id).where(Job_Merge.restored_at.is_not(None)))
    apart = {frozenset(pair) for pair in restored}
    dismissed = await db.execute(
        select(Duplicate_Report.job_id, Duplicate_Report_Job.job_id)
        .join(Duplicate_Report_Job, Duplicate_Report_Job.report_id == Duplicate_Report.id)
        .where(Duplicate_Report.status == "dismissed"))
    return apart | {frozenset(pair) for pair in dismissed}


async def join_board_copies(engine: AsyncEngine, places: Places | None = None) -> int:
    """Join the copies `find_copies` finds among open board postings. Returns
    how many copies closed into another job. The database layer is imported
    here, so the rules above load on their own (`scripts/measure_copies.py`)."""
    from sqlalchemy import select
    from sqlalchemy.ext.asyncio import AsyncSession

    from app.models import dto
    from app.models.jobs import Job_Post
    from app.scraper.worker import _build_resolvers
    from app.services.merge_jobs import CantMerge, merge_jobs

    async with AsyncSession(engine, expire_on_commit=False) as db:
        if places is None:
            resolver, _ = await _build_resolvers(await db.connection())
            places = Places(resolver)
        rows = (await db.execute(
            select(Job_Post.id, Job_Post.apply_url, Job_Post.company_name, Job_Post.title, Job_Post.location_raw,
                   Job_Post.experience_level, Job_Post.posted_at, Job_Post.created_at,
                   (Job_Post.description != "").label("described"))
            .where(Job_Post.status == dto.job_post_status.published, Job_Post.source.is_(None),
                   Job_Post.company_id.is_(None), Job_Post.added_by_student.is_(False),
                   Job_Post.merged_into.is_(None), Job_Post.apply_url.is_not(None),
                   Job_Post.company_name.is_not(None))
        )).all()
        apart = await _apart(db)
        await db.commit()
    stored = [
        Stored(row.id, row.apply_url, row.company_name, row.title, row.location_raw,
               row.experience_level == dto.experience_level.student, row.posted_at, row.created_at,
               bool(row.described))
        for row in rows
    ]
    pairs = find_copies(stored, places, apart=apart)
    if len(pairs) > MOST:
        logger.warning("Found %d copies of jobs on two boards; joining the first %d", len(pairs), MOST)
    joined = 0
    for keep, drop in pairs[:MOST]:
        async with AsyncSession(engine, expire_on_commit=False) as db:
            try:
                await merge_jobs(db, keep.id, drop.id, None)
            except CantMerge as why:
                await db.rollback()
                logger.info("Left %s beside %s: %s", drop.apply_url, keep.apply_url, why)
                continue
            await db.commit()
            joined += 1
    return joined
