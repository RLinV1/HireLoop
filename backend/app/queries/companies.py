"""
The company directory's reads (routers/companies.py): every company with a
posting the Jobs page lists now (on_jobs_page), grouped by its folded name
(briefs.company_key) so "Acme, Inc." and "ACME" are one company.

The key is folded in Python, so the whole directory is read once, grouped by
spelling and logo, and kept until the job postings change (kept_options), as
the filter options are. Searching, sorting and paging are done on the kept
companies.
"""

import asyncio
import datetime
import uuid
from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auto_apply.briefs import _ENDINGS, company_key
from app.models.hidden_companies import Hidden_Company
from app.models.jobs import Job_Post
from app.queries.jobs.filters import on_jobs_page
from app.queries.jobs.kept_options import kept_options

POSTINGS_READ_FOR_CONTACTS = 20


@dataclass(frozen=True)
class Company:
    key: str
    name: str
    logo_url: str | None
    company_domain: str | None
    open_jobs: int
    newest_posted_at: datetime.datetime | None
    spellings: tuple[str, ...]


def directory(rows: Iterable[tuple]) -> dict[str, Company]:
    """Companies by key from (name, logo_url, domain, jobs, newest) rows. A
    name that folds to nothing, or to a legal ending alone as one with no
    Latin letters does ("llc"), has no key of its own and is left out."""
    groups: dict[str, list[tuple]] = {}
    for row in rows:
        if (key := company_key(row[0] or "")) and key not in _ENDINGS:
            groups.setdefault(key, []).append(tuple(row))
    companies = {}
    for key, group in groups.items():
        names: Counter[str] = Counter()
        logos: Counter[tuple] = Counter()
        for name, logo, domain, jobs, _ in group:
            names[name] += jobs
            if logo or domain:
                logos[(logo, domain)] += jobs
        logo, domain = max(logos, key=lambda pair: (logos[pair], pair[1] or "", pair[0] or ""), default=(None, None))
        companies[key] = Company(
            key=key,
            name=min(names, key=lambda name: (-names[name], name)),
            logo_url=logo,
            company_domain=domain,
            open_jobs=sum(names.values()),
            newest_posted_at=max((row[4] for row in group if row[4] is not None), default=None),
            spellings=tuple(sorted(names)),
        )
    return companies


def search(companies: dict[str, Company], q: str | None, sort: str) -> list[Company]:
    """Those whose name holds `q` as typed, in `sort` order: most openings
    (jobs), name, or newest posting."""
    wanted = (q or "").strip().casefold()
    kept = sorted(
        (c for c in companies.values() if wanted in c.name.casefold()),
        key=lambda c: (c.name.casefold(), c.key),
    )
    if sort == "jobs":
        kept.sort(key=lambda c: c.open_jobs, reverse=True)
    elif sort == "newest":
        kept.sort(key=lambda c: c.newest_posted_at.timestamp() if c.newest_posted_at else 0, reverse=True)
    return kept


async def fetch_directory(db: AsyncSession) -> dict[str, Company]:
    columns = (Job_Post.company_name, Job_Post.company_logo_url, Job_Post.company_domain)
    newest = func.max(func.coalesce(Job_Post.posted_at, Job_Post.created_at))
    rows = await db.execute(select(*columns, func.count(), newest).where(on_jobs_page()).group_by(*columns))
    return await asyncio.to_thread(directory, rows.all())


async def listed_directory(db: AsyncSession) -> dict[str, Company]:
    return await kept_options(db, "companies", fetch_directory)


async def fetch_hidden_companies(db: AsyncSession, applicant_id: uuid.UUID) -> tuple[str, ...]:
    keys = (await db.scalars(
        select(Hidden_Company.company_key)
        .where(Hidden_Company.applicant_id == applicant_id)
        .order_by(Hidden_Company.company_key)
    )).all()
    if not keys:
        return ()
    listed = await listed_directory(db)
    return tuple(name for key in keys if key in listed for name in listed[key].spellings)


async def postings_of(db: AsyncSession, spellings: Sequence[str]) -> list[tuple[uuid.UUID, str, str]]:
    """(id, title, description) of the company's newest listed postings."""
    rows = await db.execute(
        select(Job_Post.id, Job_Post.title, Job_Post.description)
        .where(on_jobs_page(), Job_Post.company_name.in_(spellings), Job_Post.description.is_not(None))
        .order_by(Job_Post.posted_at.desc().nulls_last(), Job_Post.id)
        .limit(POSTINGS_READ_FOR_CONTACTS)
    )
    return [tuple(row) for row in rows]
