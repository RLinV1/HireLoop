"""
The scraper's health for admins (KAN-879), behind routers/scrape_health.py:
read only from the worker's own tables (scraper_schedules, scraper_tasks,
job_sources) and job_postings, so it needs no new table and costs the worker
nothing.
"""

import datetime
import time

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.jobs import Job_Post
from app.models.scraper import Job_Source, Scraper_Schedule, Scraper_Task
from app.scraper.tasks import HOURLY_FAILURE
from app.services.job_sites import SOURCE_KEYS
from app.services.postings import LISTED

# A board unread this long is stale: the worker reads every enabled board daily at least.
STALE_AFTER = datetime.timedelta(days=2)
FAILING_LIMIT = 25
NOT_READ = ("no such board", "robots.txt")
ANSWERED_WITHIN = datetime.timedelta(days=14)
# Admin numbers need not be fresher than this, and job_postings is costly to read (KAN-879).
KEEP_SECONDS = 600

S, T, J = Scraper_Schedule, Scraper_Task, Job_Source
NOT_HOURLY = func.coalesce(T.error, "").not_like(HOURLY_FAILURE + "%")


async def boards_summary(db: AsyncSession) -> dict:
    '''counts over enabled boards now: all, failing (a failed read since its last good one), resting
    (rest_until ahead), stale (unread for STALE_AFTER or never read); and the task backlog'''
    now = datetime.datetime.now(datetime.UTC)
    row = (await db.execute(
        select(
            func.count().label("boards"),
            func.count().filter(S.consecutive_failures > 0).label("failing"),
            func.count().filter(S.rest_until > now).label("resting"),
            func.count().filter(
                S.last_read_at.is_(None) | (S.last_read_at < now - STALE_AFTER)
            ).label("stale"),
        ).where(S.enabled.is_(True))
    )).one()
    # The backlog: a worker that stopped leaves its tasks pending, which no finished read shows.
    tasks = (await db.execute(
        select(
            func.count().filter(T.status == "pending").label("pending"),
            func.count().filter(T.status == "claimed").label("claimed"),
            func.min(T.created_at).filter(T.status == "pending").label("oldest_pending_at"),
        )
    )).one()
    return {**row._asdict(), **tasks._asdict()}


async def systems(db: AsyncSession) -> list[dict]:
    '''enabled boards by hiring system, most boards first: how many the catalog holds, how many are
    read, the newest read, and the others by the reason in their newest answer (None before the first)'''
    since = datetime.datetime.now(datetime.UTC) - ANSWERED_WITHIN
    newest = (
        select(T.schedule_id, func.split_part(T.error, ": ", 1).label("reason"))
        .where(T.finished_at >= since, NOT_HOURLY)
        .distinct(T.schedule_id).order_by(T.schedule_id, T.finished_at.desc(), T.id.desc()).subquery()
    )
    is_read = S.last_read_at.is_not(None) & func.coalesce(newest.c.reason, "").not_in(NOT_READ)
    board = (
        select(
            S.ats, S.last_read_at, is_read.label("is_read"),
            case((is_read, None), else_=newest.c.reason).label("reason"),
        ).outerjoin(newest, newest.c.schedule_id == S.id).where(S.enabled.is_(True)).subquery().c
    )
    rows = (await db.execute(
        select(
            board.ats, board.is_read, board.reason, func.count().label("boards"),
            func.max(board.last_read_at).label("last_read_at"),
        ).group_by(board.ats, board.is_read, board.reason)
    )).all()
    found: dict[str, dict] = {}
    for r in sorted(rows, key=lambda r: (-r.boards, r.reason or "")):
        system = found.setdefault(r.ats, {"ats": r.ats, "boards": 0, "read": 0, "last_read_at": None, "unread": []})
        system["boards"] += r.boards
        if r.is_read:
            system["read"] = r.boards
            system["last_read_at"] = r.last_read_at
        else:
            system["unread"].append({"reason": r.reason, "boards": r.boards})
    return sorted(found.values(), key=lambda s: (-s["boards"], s["ats"]))


async def list_jobs(db: AsyncSession) -> list[dict]:
    '''the open jobs each public list gave HireLoop, a list with none included. A job a board read also
    found is the board's (scraper/lists.py), so no list counts it'''
    counts = dict((await db.execute(
        select(Job_Post.source, func.count()).where(LISTED, Job_Post.source.is_not(None))
        .group_by(Job_Post.source)
    )).tuples().all())
    return [{"source": key, "jobs": counts.get(key, 0)} for key in SOURCE_KEYS if key != "boards"]


async def daily_reads(db: AsyncSession, *, days: int) -> list[dict]:
    '''the last `days` days by day (UTC) and hiring system, newest day first: board reads done and
    failed, their mean seconds from start to finish, and the jobs first seen on its boards'''
    since = datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=days)
    task_day = func.date(func.timezone("UTC", T.finished_at)).label("day")
    reads = (await db.execute(
        select(
            task_day, S.ats,
            func.count().filter(T.status == "done").label("done"),
            func.count().filter(T.status == "failed").label("failed"),
            func.avg(func.extract("epoch", T.finished_at - T.started_at))
            .filter(T.status == "done").label("mean_seconds"),
        ).join(S, S.id == T.schedule_id)
        .where(T.finished_at >= since, NOT_HOURLY).group_by(task_day, S.ats)
    )).all()
    seen_day = func.date(func.timezone("UTC", J.first_seen_at)).label("day")
    new = (await db.execute(
        select(seen_day, S.ats, func.count(J.apply_url.distinct()).label("new_jobs"))
        .join(S, S.id == J.schedule_id)
        .where(J.first_seen_at >= since).group_by(seen_day, S.ats)
    )).all()
    rows: dict[tuple, dict] = {}
    for r in reads:
        rows[(r.day, r.ats)] = {
            "done": r.done, "failed": r.failed,
            "mean_seconds": float(r.mean_seconds) if r.mean_seconds is not None else None,
        }
    for r in new:
        rows.setdefault((r.day, r.ats), {"done": 0, "failed": 0, "mean_seconds": None})["new_jobs"] = r.new_jobs
    return [
        {"day": day.isoformat(), "ats": ats, "new_jobs": 0, **counts}
        for (day, ats), counts in sorted(rows.items(), key=lambda kv: (-kv[0][0].toordinal(), kv[0][1]))
    ]


async def failing_boards(db: AsyncSession) -> list[dict]:
    '''enabled boards whose last reads failed, most failures first, each with its latest failed read's error'''
    last_error = (
        select(T.error).where(T.schedule_id == S.id, T.status == "failed", NOT_HOURLY)
        .order_by(T.finished_at.desc()).limit(1).scalar_subquery()
    )
    rows = (await db.execute(
        select(S.ats, S.token, S.company, S.consecutive_failures, last_error.label("last_error"))
        .where(S.enabled.is_(True), S.consecutive_failures > 0)
        .order_by(S.consecutive_failures.desc(), S.company).limit(FAILING_LIMIT)
    )).all()
    return [r._asdict() for r in rows]


async def error_groups(db: AsyncSession, *, days: int) -> list[dict]:
    '''the last `days` days' failed reads by reason, most boards first: the boards and reads each
    reason failed, its newest time, and the newest read's board and whole error as the example.
    A failed read raises its board's consecutive_failures; a failed batch write (worker._write_batch)
    rolls the whole batch back, its reads' log rows with it, so those boards show only in the logs.'''
    since = datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=days)
    # The worker writes "reason: detail", and the detail holds one board's values ("oversized: 5123
    # listings"), so the whole text would make a group per board.
    # ponytail: two causes behind one reason ("publish failed") share a line and show only the newest
    # example; add the exception's class to the key when that hides a second cause.
    reason = func.left(func.split_part(func.coalesce(T.error, ""), ": ", 1), 80).label("reason")
    failed = (T.status == "failed", T.finished_at >= since, NOT_HOURLY)
    counts = (await db.execute(
        select(
            reason, func.count(T.schedule_id.distinct()).label("boards"), func.count().label("reads"),
            func.max(T.finished_at).label("last_at"),
        ).where(*failed).group_by(reason)
    )).all()
    examples = (await db.execute(
        select(reason, S.ats, S.token, S.company, T.error)
        .join(S, S.id == T.schedule_id).where(*failed)
        .distinct(reason).order_by(reason, T.finished_at.desc(), T.id.desc())
    )).all()
    example = {e.reason: e for e in examples}
    return [
        {**c._asdict(), "ats": example[c.reason].ats, "token": example[c.reason].token,
         "company": example[c.reason].company, "error": example[c.reason].error}
        for c in sorted(counts, key=lambda c: (-c.boards, -c.reads, c.reason))
    ]


async def hourly_unread(db: AsyncSession) -> list[dict]:
    '''enabled boards whose newest read, in the last day, is an hourly round that could not read them,
    by hiring system and reason'''
    since = datetime.datetime.now(datetime.UTC) - datetime.timedelta(hours=24)
    newest = (
        select(T.schedule_id, T.status, T.error).where(T.finished_at >= since)
        .distinct(T.schedule_id).order_by(T.schedule_id, T.finished_at.desc(), T.id.desc()).subquery()
    )
    reason = func.split_part(func.substr(newest.c.error, len(HOURLY_FAILURE) + 1), ": ", 1).label("reason")
    rows = (await db.execute(
        select(S.ats, reason, func.count().label("boards"))
        .join(newest, newest.c.schedule_id == S.id)
        .where(S.enabled.is_(True), newest.c.status == "failed", newest.c.error.startswith(HOURLY_FAILURE))
        .group_by(S.ats, reason)
    )).all()
    return [r._asdict() for r in sorted(rows, key=lambda r: (-r.boards, r.ats, r.reason))]


# ponytail: kept per process, so each API instance reads once per KEEP_SECONDS; a shared store if that is too many.
_kept: dict[int, tuple[float, dict]] = {}


def forget() -> None:
    '''drops the kept answers (tests)'''
    _kept.clear()


async def scrape_health(db: AsyncSession, *, days: int) -> dict:
    '''the whole answer for `days`, kept for KEEP_SECONDS so many opens cost one read; `read_at` says when
    it was read, and `last_import_at` is the newest job posting write, the scheduled feed import's trace'''
    kept = _kept.get(days)
    if kept and time.monotonic() - kept[0] < KEEP_SECONDS:
        return kept[1]
    answer = {
        "read_at": datetime.datetime.now(datetime.UTC),
        "last_import_at": (await db.execute(select(func.max(Job_Post.updated_at)))).scalar_one(),
        "boards": await boards_summary(db),
        "systems": await systems(db),
        "lists": await list_jobs(db),
        "days": await daily_reads(db, days=days),
        "failing": await failing_boards(db),
        "errors": await error_groups(db, days=days),
        "hourly_unread": await hourly_unread(db),
    }
    _kept[days] = (time.monotonic(), answer)
    return answer
