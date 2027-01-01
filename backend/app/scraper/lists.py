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
  a posting put up after Jobright first had the job (`_can_be`). In
  `refresh_lists`, a link another row holds stays that row's: a closed one opens
  again, and the Jobright row closes as `replaced`.
- **Copies of one employer posting become one job** (`link_employers`), whatever
  their titles: Simplify drops words such as "December 2026 Graduates", so a
  submit was recorded on one copy while the other stayed In Progress. The
  posting is the one with a list job's posting number or link on its company's
  board, or a Jobright job's posting above. Every row naming it is a group. The
  board's own row is kept, else one a user works with. Each other copy a user
  works with, and Jobright's, is merged into it (`services/merge_jobs.py`, an
  admin can restore it), hand-added ones too. An application started within the
  hour waits for the next round, and a pair an admin kept apart stays apart. A
  kept list job takes the posting's link and title when it is Jobright's, a
  merged copy held that link, or the posting's title says something its own
  does not and leaves out no level, year, season or length, nor a word when
  other postings there share it (`_misnamed`). Two
  postings are two jobs.
- **What its board closed stays closed.** Jobright names a job for days after;
  a listing first added before the close is left out.
- **Jobright's own copies in one place are one job**, dated by the first
  listing.
- **A Jobright job a user works with takes the other copy's link** (`_take_links`)
  when one posting on another list or a board is that job. The row keeps its id,
  so the user's application and documents stay with it, and the unused copy
  closes. Where two postings fit, both stay.
- **Two copies users work with become one** (`join_copies`), first, in a
  transaction of its own, over every stored job, open or closed: an applied job
  often closes before the next round. Everyone moves to the employer's copy and
  a person on both keeps one application (`services/same_application.py`). That
  cannot be undone, so both copies need a readable place and dates within
  `SAME_JOB_DAYS`, and only one posting may fit. An application being filled
  waits: the extension holds its job id.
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
- **A Jobright internship never closes for leaving its list.** Each internship
  list names its newest 100 jobs, so leaving it says nothing. It closes after
  `lists.MAX_AGE_DAYS`, and the Jobs page hides it after two weeks.
- **Only this step writes or closes a job with a source.** The feed import's
  close step leaves them alone (`_close_missing`).

`JOBS_LISTS` turns it off (`selfhost/NO-PHONE-HOME.md`).
"""

from __future__ import annotations

import asyncio
import datetime as dt
import logging
import re
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import replace
from functools import partial

from sqlalchemy import and_, delete, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine, AsyncSession
from workit_scraper import lists
from workit_scraper.shortlist import _REPOST_DAYS

from app.models import dto
from app.models.job_roles import Job_Role_Tag
from app.models.jobs import Job_Location, Job_Post
from app.schemas.jobs import JobListing
from app.scraper.board_copies import _apart, _number
from app.scraper.constants import RECENT_DAYS
from app.scraper.same_job import (
    BoardPostings,
    Places,
    Posting,
    Title,
    company_key,
    posting_key,
)
from app.scraper.worker import _build_resolvers
from app.scripts.import_jobs import (
    _FEED_COLUMNS,
    _KEPT_COLUMNS,
    USED_BY,
    import_feed,
    parse_posted_at,
)
from app.services.form_copies import join_form_copies
from app.services.location_resolver import LocationResolver
from app.services.merge_jobs import CantMerge, merge_jobs
from app.services.same_application import move_applications

logger = logging.getLogger(__name__)

_jobs = Job_Post.__table__
ONE_READ = 100 * sum(student for _, student in lists.JOBRIGHT)
ORDER = ("simplify", "speedyapply", "coawp", "careerkernel", "jobright")
EARLY = frozenset({"student", "new_grad"})
_FACTS = (
    *_FEED_COLUMNS, *_KEPT_COLUMNS, "location_label", "first_listed_at", "relisted_at", "keywords", "keywords_hash",
    "embedding", "status", "closes_at", "closed_reason",
)
_PART_TIME = re.compile(r"\bpart[- ]?time\b", re.IGNORECASE)
_STUDENT_TITLE = re.compile(r"\b(?:intern(?:ship)?s?|co-?ops?)\b", re.IGNORECASE)
WINDOW_SLACK_DAYS = 3
CLOSE_FLOOR = 50
SAME_JOB_DAYS = 30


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
    if row.source == "jobright" and row.experience_level == dto.experience_level.student and row.posted_at:
        return now - row.posted_at <= dt.timedelta(days=lists.MAX_AGE_DAYS)
    if row.source != "careerkernel" or row.posted_at is None:
        return False
    age = now - row.posted_at
    return dt.timedelta(days=RECENT_DAYS - WINDOW_SLACK_DAYS) <= age <= dt.timedelta(days=lists.MAX_AGE_DAYS)


def _place(job: lists.Listed) -> str | None:
    return "; ".join(job.locations) or None


def _stored(row, places: Places) -> tuple[Title, str | None]:
    return places.read(row.title, row.location_raw, row.experience_level == dto.experience_level.student)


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
                self._on_boards.add(company, *places.read(posting.title, posting.location), posting.apply_url, posting)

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
        or_(*(_jobs.c.id.in_(select(column)) for column in USED_BY)),
    ))).all())


async def _take_links(conn: AsyncConnection, takes: dict[str, str]) -> dict[str, str]:
    made = {}
    for listed, link in takes.items():
        mine = await conn.scalar(select(_jobs.c.id).where(_jobs.c.apply_url == listed))
        other = (await conn.execute(select(_jobs).where(_jobs.c.apply_url == link))).one_or_none()
        if mine is None or (other and (other.added_by_student or other.company_id)):
            continue
        facts = {"apply_url": link}
        if other:
            await conn.execute(update(_jobs).where(_jobs.c.id == other.id).values(apply_url=f"{listed}#moving"))
            facts |= {column: getattr(other, column) for column in _FACTS}
            for table in (Job_Location.__table__, Job_Role_Tag.__table__):
                await conn.execute(delete(table).where(table.c.job_id == mine))
                await conn.execute(update(table).where(table.c.job_id == other.id).values(job_id=mine))
        await conn.execute(update(_jobs).where(_jobs.c.id == mine).values(**facts, updated_at=func.now()))
        if other:
            await conn.execute(update(_jobs).where(_jobs.c.id == other.id).values(
                apply_url=listed, source="jobright", form_url=None))
        made[listed] = link
    return made


def _rank(row) -> tuple[int, str]:
    return (ORDER.index(row.source) if row.source else -1, row.apply_url)


def _names(row) -> set[str]:
    return {company_key(row.company_name, row.company_domain), company_key(row.company_name)}


async def join_copies(conn: AsyncConnection, places: Places) -> int:
    rows = (await conn.execute(
        select(_jobs.c.id, _jobs.c.apply_url, _jobs.c.company_name, _jobs.c.company_domain, _jobs.c.title,
               _jobs.c.location_raw, _jobs.c.experience_level, _jobs.c.source, _jobs.c.posted_at)
        .where(_jobs.c.company_id.is_(None), _jobs.c.added_by_student.is_(False), _jobs.c.apply_url.is_not(None),
               _jobs.c.merged_into.is_(None))
    )).all()
    used = await _used(conn)
    copies = [row for row in rows if row.source and row.apply_url in used]
    companies = {name for row in copies for name in _names(row)}
    stored = _Jobs(places)
    for row in rows:
        for name in _names(row) & companies:
            stored.add(name, *_stored(row, places), row.apply_url, row, early=row.experience_level in EARLY)

    joined, emptied = 0, []
    for row in sorted(copies, key=_rank, reverse=True):
        fits = {
            fit.id: fit for name in _names(row)
            for fit in stored.like(name, *_stored(row, places), row.apply_url,
                                   any_level=row.experience_level in EARLY)
            if _rank(fit) < _rank(row) and not (
                fit.posted_at and row.posted_at
                and abs(fit.posted_at - row.posted_at) > dt.timedelta(days=SAME_JOB_DAYS))
        }.values()
        better = [fit for fit in fits if fit.source != row.source]
        if len({posting_key(fit.apply_url) or fit.apply_url for fit in better}) > 1:
            continue
        if not better and row.source == "jobright":
            better = [fit for fit in fits if fit.apply_url in used]
        into = min(better, key=lambda fit: (fit.apply_url not in used, _rank(fit)), default=None)
        if (
            into is None or not (into.posted_at and row.posted_at)
            or not places.surely_agree(row.location_raw, into.location_raw)
            or (row.source == "jobright" and into.apply_url not in used)
        ):
            continue
        moved, left = await move_applications(conn, row.id, into.id)
        joined += moved
        if not left:
            emptied.append(row.apply_url)
    if emptied:
        await _close(conn, emptied, "replaced")
    return joined


def _same_place(
    copies: list[tuple[lists.Listed, str | None]], places: Places
) -> list[list[lists.Listed]]:
    """Jobright's jobs of one company and title, a group for each place."""
    groups: list[list[tuple[lists.Listed, str | None]]] = []
    for job, place in sorted(copies, key=lambda copy: copy[0].apply_url):
        for group in groups:
            if all(places.agree(place, other) for _, other in group):
                group.append((job, place))
                break
        else:
            groups.append([(job, place)])
    return [[job for job, _ in group] for group in groups]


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


def _name(url: str) -> tuple[str, str] | str:
    return _number(url) or url


def _open(row) -> bool:
    return row.status == dto.job_post_status.published


def _is_copy(row, used: set[str]) -> bool:
    return row.company_id is None and row.merged_into is None and (
        _open(row) or (row.apply_url in used and row.closed_reason in ("gone_from_board", "replaced"))
    )


def _misnamed(row, posting: Posting, places: Places, shared: bool) -> bool:
    student = row.experience_level == dto.experience_level.student
    if student and not _STUDENT_TITLE.search(posting.title):
        return False
    theirs, _ = places.read(posting.title, posting.location, student)
    ours = _stored(row, places)[0]
    facts = [(ours.seasons, theirs.seasons), (ours.years, theirs.years), (ours.lengths, theirs.lengths)]
    if ours.new_grad and not theirs.new_grad or any(old and not new for old, new in facts):
        return False
    if theirs.new_grad and not ours.new_grad or any(new - old for old, new in facts):
        return True
    lost = set(ours.words) - set(theirs.words)
    return bool(set(theirs.words) - set(ours.words)) and not (shared and lost)


async def _take_posting(conn: AsyncConnection, row, posting: Posting, holder) -> None:
    if holder:
        await conn.execute(update(_jobs).where(_jobs.c.id == holder.id).values(apply_url=f"{row.apply_url}#moving"))
    await conn.execute(update(_jobs).where(_jobs.c.id == row.id).values(
        apply_url=posting.apply_url, form_url=posting.form_url, title=posting.title, source=None,
        posted_at=parse_posted_at(posting.posted_at) or row.posted_at, updated_at=func.now(),
    ))
    if holder:
        await conn.execute(update(_jobs).where(_jobs.c.id == holder.id).values(apply_url=row.apply_url))


async def link_employers(
    conn: AsyncConnection, seen: dict[str, BoardPostings], resolver: LocationResolver
) -> int:
    rows = (await conn.execute(
        select(_jobs.c.id, _jobs.c.apply_url, _jobs.c.company_name, _jobs.c.company_domain, _jobs.c.title,
               _jobs.c.location_raw, _jobs.c.experience_level, _jobs.c.posted_at, _jobs.c.source)
        .where(_jobs.c.source.is_not(None), _jobs.c.status == dto.job_post_status.published,
               _jobs.c.added_by_student.is_(False))
    )).all()
    listed = {row.id: (row, company) for row in rows
              if (company := company_key(row.company_name, row.company_domain)) in seen}
    if not listed:
        return 0
    places = Places(resolver)
    employers = _Employers(places, {company: seen[company] for row, company in listed.values()
                                    if row.source == "jobright"})
    on_boards = {(company, _name(posting.apply_url)): posting
                 for company in {company for _, company in listed.values()} for posting in seen[company].postings}
    titles = Counter((company, posting.title) for (company, _), posting in on_boards.items())
    shared: set[tuple[str, str] | str] = set()
    found: dict[tuple[str, str] | str, Posting] = {}
    members: dict[tuple[str, str] | str, set] = defaultdict(set)
    for row, company in listed.values():
        posting = employers.posting(
            company, *_stored(row, places), row.apply_url, row.posted_at and row.posted_at.isoformat()
        ) if row.source == "jobright" else on_boards.get((company, _name(row.apply_url)))
        if posting:
            found[_name(posting.apply_url)] = posting
            members[_name(posting.apply_url)].add(row.id)
            if titles[company, posting.title] > 1:
                shared.add(_name(posting.apply_url))
    if not found:
        return 0

    used = await _used(conn)
    stored: dict[tuple[str, str] | str, list] = defaultdict(list)
    for row in (await conn.execute(
        select(_jobs.c.id, _jobs.c.apply_url, _jobs.c.source, _jobs.c.status, _jobs.c.closed_reason,
               _jobs.c.added_by_student, _jobs.c.merged_into, _jobs.c.company_id, _jobs.c.title,
               _jobs.c.location_raw, _jobs.c.experience_level, _jobs.c.posted_at)
        .where(_jobs.c.apply_url.is_not(None)).order_by(_jobs.c.id)
    )).all():
        for name in {_name(row.apply_url)} | {name for name in members if row.id in members[name]}:
            if name in found:
                stored[name].append(row)
    linked = joined = 0
    async with AsyncSession(bind=conn, expire_on_commit=False) as db:
        apart = await _apart(db)
        for name, posting in found.items():
            copies = [row for row in stored[name] if _is_copy(row, used)]
            keep = min((row for row in copies if _open(row) and not row.added_by_student),
                       key=lambda row: (row.source is not None, row.apply_url not in used, _rank(row)),
                       default=None)
            if keep is None:
                continue
            gone = {row.id for row in stored[name] if row.merged_into == keep.id}
            for row in copies:
                if row is keep or frozenset((keep.id, row.id)) in apart or not (
                    row.apply_url in used or row.source == "jobright"
                    or (keep.source and row.apply_url == posting.apply_url)
                ):
                    continue
                try:
                    await merge_jobs(db, keep.id, row.id, None)
                except CantMerge as why:
                    logger.info("Left %s beside %s: %s", row.apply_url, keep.apply_url, why)
                    continue
                gone.add(row.id)
                joined += 1
            if keep.source is None or any(row not in copies and not row.merged_into for row in stored[name]):
                continue
            holder = next((row for row in stored[name] if row.apply_url == posting.apply_url and row is not keep), None)
            if holder:
                if holder.id not in gone:
                    continue
            elif keep.source != "jobright" and not _misnamed(keep, posting, places, name in shared):
                continue
            await _take_posting(conn, keep, posting, holder)
            linked += 1
    if joined:
        logger.info("Joined %d copies of jobs their employers' boards list", joined)
    return linked


async def history_since(engine: AsyncEngine) -> dt.datetime:
    """From when to read past versions of Jobright's internship lists: since the
    last round, or two weeks back while no more are stored than one read names."""
    async with engine.connect() as conn:
        stored, newest = (await conn.execute(
            select(func.count(), func.max(_jobs.c.created_at))
            .where(_jobs.c.source == "jobright", _jobs.c.status == dto.job_post_status.published,
                   _jobs.c.experience_level == dto.experience_level.student)
        )).one()
    now = dt.datetime.now(dt.UTC)
    first = now - dt.timedelta(days=RECENT_DAYS - 1)
    return max(first, newest - dt.timedelta(hours=6)) if stored > ONE_READ else first


async def refresh_lists(
    engine: AsyncEngine, *, read: Callable[[], lists.ListRead] | None = None,
    seen: dict[str, BoardPostings] | None = None, only_new: bool = False,
) -> dict:
    if read is None:
        read = partial(lists.read, since=await history_since(engine))
    found = await asyncio.to_thread(read)
    for url, why in found.failed.items():
        logger.warning("List not read: %s (%s)", url, why)
    summary = {"listed": len(found.jobs), "kept": 0, "duplicates": 0, "direct": 0, "closed": 0,
               "lists_complete": sorted(found.complete), "lists_failed": len(found.failed)}

    async with engine.begin() as conn:
        resolver, role_resolver = await _build_resolvers(conn)
        places = Places(resolver)
        summary["joined"] = await join_copies(conn, places)
    summary["joined"] += await join_form_copies(engine)

    async with engine.begin() as conn:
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
            (title, location), company = _stored(row, places), company_key(row.company_name, row.company_domain)
            if row.status == dto.job_post_status.published:
                open_jobs.add(company, title, location, row.apply_url, (row.apply_url, location))
            elif row.closed_reason == "gone_from_board":
                gone.add(company, title, location, row.apply_url, row.closes_at)
        on_direct = _Jobs(places)
        employers = _Employers(places, seen or {})
        used = await _used(conn)
        merged = set((await conn.scalars(select(_jobs.c.apply_url).where(_jobs.c.merged_into.is_not(None)))).all())
        shut = {row.apply_url for row in rows if row.status == dto.job_post_status.closed
                and row.closed_reason in ("link_gone", "closed_by_admin")}
        now = dt.datetime.now(dt.UTC)

        def has(url: str) -> bool:
            key = posting_key(url)
            return url in urls or (key is not None and key in keys)

        kept: dict[str, lists.Listed] = {}
        direct_keys: set[tuple[str, str]] = set()
        direct: dict[str, JobListing] = {}
        replaced: set[str] = set()
        copies: dict[tuple[str, Title], dict[str, tuple[lists.Listed, str | None]]] = defaultdict(dict)
        takes: dict[str, str] = {}
        for job in sorted(found.jobs, key=lambda j: (ORDER.index(j.source), j.apply_url not in used)):
            url, company = job.apply_url, company_key(job.company, job.company_domain)
            if url in kept or url in replaced or url in merged:
                continue
            title, location = places.read(job.title, _place(job), job.student)
            early = _level(job) in EARLY
            on_lists = [
                fit for name in {company, company_key(job.company)}
                for fit in on_direct.like(name, title, location, url, any_level=early)
            ]
            fits = {*on_lists, *open_jobs.like(company, title, location, url, any_level=early)}
            listed_twice = posting_key(url) in direct_keys
            if listed_twice or has(url) or fits:
                replaced.add(url)
                if job.source == "jobright" and url in used and len(fits) == 1:
                    [(link, place)] = fits
                    if link not in used and link not in takes.values() and places.surely_agree(location, place):
                        takes[url] = link
            elif job.source != "jobright":
                if url not in shut:
                    kept[url] = job
                on_direct.add(company, title, location, url, (url, location), early=early)
                direct_keys.add(posting_key(url) or (url, ""))
            elif url in shut:
                replaced.add(url)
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
                copies[company, title][url] = (job, location)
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
        moved = await _take_links(conn, {url: link for url, link in takes.items() if link in kept or link in urls})
        used = (used - moved.keys()) | set(moved.values())

        links = [listing.apply_url for listing in direct.values()]
        held = set((await conn.scalars(select(_jobs.c.apply_url).where(_jobs.c.apply_url.in_(links)))).all())
        for url, listing in direct.items():
            if listing.apply_url not in held:
                await conn.execute(update(_jobs).where(_jobs.c.apply_url == url)
                                   .values(apply_url=listing.apply_url))
        stored: set[str] = set()
        if only_new:
            stored = set(await conn.scalars(select(_jobs.c.apply_url)))
        listings = [*direct.values(), *(to_listing(job) for url, job in kept.items() if url not in stored)]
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
                                  *_stored(row, places), row.apply_url,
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
