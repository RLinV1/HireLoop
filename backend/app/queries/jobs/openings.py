"""
Several openings of one job on one board, for the Jobs page to show as one
card (#729).

Some boards list one job many times, one posting per opening or office: Kong
put up four identical Account Development Representative postings, and
Safelite, Penske and Farmers' agencies list dozens. Each is a real posting that
someone applies to, so they stay separate rows and are never merged
(`app/scraper/board_copies.py` leaves them apart on purpose). The Jobs page
shows them as one card with "4 Openings" and lets the person pick one instead.

Openings of one job are postings with the same company, the same board
(`board_copies.board_of`: its hiring system and board token, else its host),
the same title and the same place text, both compared by `same_job.norm`, and
every one listed under the same filters as the page. So a count never names an
opening the person can't open from the card: one they saved, applied to or
hid is not among them, as it is not on the page.

The page itself is unchanged: GET /jobs still pages through postings, and
GET /jobs/count still counts them, so Load More's offset and "Show 128 jobs"
mean what they meant. Each listing of a group carries the same `openings`, in
feed order, and the Jobs page draws a card for the first one it meets and
leaves out the rest (`frontend/src/app/(seeker)/jobs/openings.ts`).
"""

import datetime
import re
import uuid
from collections import defaultdict
from collections.abc import Iterable, Sequence
from typing import NamedTuple

from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.jobs import Job_Post
from app.queries.jobs.filters import LISTED, JobFilters, in_window, matching
from app.schemas.jobs import JobListing, Opening
from app.scraper.board_copies import board_of
from app.scraper.same_job import norm, posting_key

# How many openings a listing names; `openings_total` counts them all. Every
# listing of a group carries the list, so a board with 40 openings on one page
# would otherwise send 1,600 of them.
MAX_LISTED = 20

# How many rows the query reads at most. The page's own rows come first, so a
# cut only shortens a group, never drops the listing it is for.
MAX_ROWS = 2000

# A posting number short enough to print ("R12345", "4432109"). A UUID is
# not something a person picks by.
_SHORT_NUMBER = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,19}")


class Row(NamedTuple):
    id: uuid.UUID
    company_name: str | None
    title: str
    location_raw: str | None
    apply_url: str
    posted_at: datetime.datetime | None


def opening_key(row: Row) -> tuple[str, str, str, str]:
    '''what several openings of one job share: company, board, title, place'''
    return (row.company_name or "", board_of(row.apply_url), norm(row.title), norm(row.location_raw))


def number_of(url: str) -> str | None:
    '''the posting's number from its link, when it is short enough to show'''
    key = posting_key(url)
    number = key[1] if key else None
    if not number or not _SHORT_NUMBER.fullmatch(number):
        return None
    # posting_key lowers most systems' numbers to compare them; the link's
    # own spelling is the one the person sees on the board ("R12345").
    at = url.lower().rfind(number.lower())
    return url[at:at + len(number)] if at >= 0 else number


def group_openings(rows: Iterable[Row]) -> dict[uuid.UUID, list[Row]]:
    '''
    each row's group, for rows in feed order, where a group has two or more:
    the rows of one job's openings, in the order they came
    '''
    groups: dict[tuple[str, str, str, str], list[Row]] = defaultdict(list)
    for row in rows:
        groups[opening_key(row)].append(row)
    return {row.id: group for group in groups.values() if len(group) > 1 for row in group}


def _feed_order(row: Row) -> tuple:
    # GET /jobs' order: newest first, undated last, the id breaking ties.
    return (row.posted_at is None, -(row.posted_at.timestamp()) if row.posted_at else 0, str(row.id))


async def attach_openings(
    db: AsyncSession, listings: Sequence[JobListing], filters: JobFilters
) -> None:
    '''
    fill `openings` and `openings_total` on each listing that is one of
    several openings of a job under these filters (the module docstring)
    '''
    if not listings:
        return
    ids = [uuid.UUID(job.id) for job in listings]
    companies = sorted({job.company for job in listings})
    titles = sorted({job.title.lower() for job in listings})
    # A superset of every group, narrowed in Python: lower() here and
    # norm() there differ only on punctuation, which can only miss an opening.
    result = await db.execute(
        select(
            Job_Post.id, Job_Post.company_name, Job_Post.title, Job_Post.location_raw,
            Job_Post.apply_url, Job_Post.posted_at,
        )
        .where(
            LISTED, *in_window(filters), *matching(filters),
            or_(
                Job_Post.id.in_(ids),
                and_(Job_Post.company_name.in_(companies), func.lower(Job_Post.title).in_(titles)),
            ),
        )
        .order_by(case((Job_Post.id.in_(ids), 0), else_=1), Job_Post.posted_at.desc().nulls_last(), Job_Post.id)
        .limit(MAX_ROWS)
    )
    rows = sorted((Row(*row) for row in result), key=_feed_order)
    groups = group_openings(rows)
    for job in listings:
        group = groups.get(uuid.UUID(job.id))
        if group is None:
            continue
        job.openings = [
            Opening(
                id=str(row.id),
                apply_url=row.apply_url,
                posted_at=row.posted_at.isoformat() if row.posted_at else None,
                number=number_of(row.apply_url),
            )
            for row in group[:MAX_LISTED]
        ]
        job.openings_total = len(group)
