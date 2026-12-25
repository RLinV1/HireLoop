import asyncio
import dataclasses
import datetime
import html
import logging
import uuid
from collections import defaultdict

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.auto_apply.briefs import company_key
from app.config import get_settings
from app.models import dto
from app.models.company_follows import Company_Follow
from app.models.jobs import Job_Post
from app.models.notification import Notification
from app.models.profiles import Applicant_Profile
from app.models.scraper import Job_Source
from app.queries.jobs.filters import matching, on_jobs_page
from app.routers.jobs import preferred_filters
from app.scraper import same_job
from app.scraper.descriptions import MAX_DESCRIPTION_ATTEMPTS
from app.scraper.worker import _build_resolvers
from app.services.email import send_email
from app.services.notices import is_suppressed

logger = logging.getLogger(__name__)

POSTED_SLACK = datetime.timedelta(days=1)
JOBS_IN_A_NOTICE = 20

_COLUMNS = (
    Job_Post.id, Job_Post.company_name, Job_Post.title, Job_Post.location_raw,
    Job_Post.experience_level, Job_Post.created_at,
)


def _read(job) -> same_job.Title:
    return same_job.read_title(job.title, job.experience_level == dto.experience_level.student)


def _group(job) -> tuple[str, tuple[str, ...]]:
    return same_job.company_key(job.company_name), _read(job).words


def find_copies(jobs: list, stored: list, places) -> dict:
    variants = defaultdict(lambda: defaultdict(list))
    for other in stored:
        variants[_group(other)][_read(other), other.location_raw].append(other)
    summed = {
        group: [
            (title, location, min(row.created_at for row in rows), {row.id for row in rows})
            for (title, location), rows in found.items()
        ]
        for group, found in variants.items()
    }
    copies = {}
    for job in jobs:
        matches = [
            (earliest, ids)
            for title, location, earliest, ids in summed.get(_group(job), ())
            if _read(job).same(title, any_level=True) and places.agree(job.location_raw, location)
        ]
        copies[job.id] = (
            min([job.created_at, *(earliest for earliest, _ in matches)]),
            [{job.id}, *(ids for _, ids in matches)],
        )
    return copies


def unheard(jobs: list, copies: dict, followed_at: datetime.datetime, told: set) -> list:
    return [
        job for job in jobs
        if copies[job.id][0] > followed_at and all(told.isdisjoint(ids) for ids in copies[job.id][1])
    ]


def one_each(jobs: list, places) -> list:
    kept = defaultdict(list)
    chosen = []
    for job in sorted(jobs, key=lambda job: (job.created_at, job.id)):
        if not any(
            _read(job).same(_read(other), any_level=True)
            and places.agree(job.location_raw, other.location_raw)
            for other in kept[_group(job)]
        ):
            kept[_group(job)].append(job)
            chosen.append(job)
    return chosen


async def _datable(db: AsyncSession, rows: list) -> list:
    undated = [row.id for row in rows if row.posted_at is None]
    if not undated:
        return rows
    firsts = (
        select(Job_Source.schedule_id, func.min(Job_Source.first_seen_at).label("at"))
        .group_by(Job_Source.schedule_id)
        .subquery()
    )
    read_later = set(await db.scalars(
        select(Job_Post.id)
        .join(Job_Source, Job_Source.apply_url == Job_Post.apply_url)
        .join(firsts, firsts.c.schedule_id == Job_Source.schedule_id)
        .where(Job_Post.id.in_(undated))
        .group_by(Job_Post.id)
        .having(func.bool_and(and_(
            Job_Source.first_seen_at > firsts.c.at,
            or_(
                Job_Source.description_version.is_not(None),
                Job_Source.description_attempts >= MAX_DESCRIPTION_ATTEMPTS,
            ),
        )))
    ))
    return [row for row in rows if row.posted_at is not None or row.id in read_later]


async def _new_jobs(db: AsyncSession, keys: set[str], since: datetime.datetime):
    rows = (await db.execute(
        select(*_COLUMNS, Job_Post.posted_at).where(on_jobs_page(), Job_Post.created_at > since)
    )).all()
    candidates = await _datable(
        db, [row for row in rows if company_key(row.company_name or "") in keys]
    )
    if not candidates:
        return {}, {}, None
    wanted = {same_job.company_key(row.company_name) for row in candidates}
    names = [
        name for name in await db.scalars(select(Job_Post.company_name).distinct())
        if name and same_job.company_key(name) in wanted
    ]
    others = (await db.execute(
        select(*_COLUMNS).where(Job_Post.company_name.in_(names), Job_Post.added_by_student.is_(False))
    )).all()
    resolver, _ = await _build_resolvers(await db.connection())
    places = same_job.Places(resolver)
    found = defaultdict(list)
    for job in candidates:
        found[company_key(job.company_name)].append(job)
    return found, await asyncio.to_thread(find_copies, candidates, others, places), places


def _email_html(title: str, jobs: list, web_url: str) -> str:
    rows = "".join(
        f'<li><a href="{html.escape(f"{web_url}/jobs/{job.id}")}">{html.escape(job.title)}</a></li>'
        for job in jobs
    )
    return (
        f'<div style="font-family:sans-serif"><h1 style="font-size:20px">{html.escape(title)}</h1>'
        f"<ul>{rows}</ul><p>You follow this company. Unfollow it on its page, or turn these emails off "
        f'in <a href="{html.escape(web_url)}/settings/notifications">Settings</a>.</p></div>'
    )


async def _notify(
    db: AsyncSession, applicant_id: uuid.UUID, key: str, jobs: list, copies: dict, places
) -> bool:
    follow = await db.get(Company_Follow, (applicant_id, key), with_for_update=True)
    if follow is None:
        await db.commit()
        return False
    new = [
        job for job in unheard(jobs, copies, follow.created_at, set(follow.told_job_ids))
        if job.posted_at is None or job.posted_at >= follow.created_at - POSTED_SLACK
    ]
    if not new:
        await db.commit()
        return False
    filters = dataclasses.replace(
        await preferred_filters(db, applicant_id), no_application_by=applicant_id
    )
    fits = set(await db.scalars(
        select(Job_Post.id).where(Job_Post.id.in_([job.id for job in new]), *matching(filters))
    ))
    picked = sorted(
        one_each([job for job in new if job.id in fits], places),
        key=lambda job: job.created_at, reverse=True,
    )
    if not picked:
        await db.commit()
        return False
    follow.told_job_ids = [*follow.told_job_ids, *(job.id for job in picked)]
    name = picked[0].company_name
    count = len(picked)
    title = f"New Job at {name}" if count == 1 else f"{count} New Jobs at {name}"
    body = f"{picked[0].title}." if count == 1 else f"{picked[0].title}, and {count - 1} more."
    picked = picked[:JOBS_IN_A_NOTICE]
    db.add(Notification(
        applicant_id=applicant_id, type="company_follow", title=title[:100], body=body[:200],
        data=[
            {"job_id": str(job.id), "title": job.title, "company": job.company_name, "company_key": key}
            for job in picked
        ],
    ))
    await db.commit()

    profile = await db.get(Applicant_Profile, applicant_id)
    if profile.job_alerts_enabled and not await is_suppressed(db, profile.email):
        web_url = get_settings().web_url.rstrip("/")
        await send_email(profile.email, " ".join(title.split()), _email_html(title, picked, web_url))
    return True


async def notify_followers(engine: AsyncEngine) -> int:
    async with AsyncSession(engine, expire_on_commit=False) as db:
        follows = (await db.execute(
            select(Company_Follow.applicant_id, Company_Follow.company_key, Company_Follow.created_at)
        )).all()
        if not follows:
            return 0
        fresh, copies, places = await _new_jobs(
            db, {f.company_key for f in follows}, min(f.created_at for f in follows)
        )
        await db.commit()
        sent = 0
        for follow in follows:
            if follow.company_key not in fresh:
                continue
            try:
                sent += await _notify(
                    db, follow.applicant_id, follow.company_key, fresh[follow.company_key],
                    copies, places,
                )
            except Exception:
                logger.exception("Follow notice failed for applicant %s", follow.applicant_id)
                await db.rollback()
        return sent
