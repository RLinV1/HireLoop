import dataclasses
import datetime
import html
import logging
import uuid
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.auto_apply.briefs import company_key
from app.config import get_settings
from app.models import dto
from app.models.company_follows import Company_Follow
from app.models.jobs import Job_Post
from app.models.notification import Notification
from app.models.profiles import Applicant_Profile
from app.queries.jobs.filters import matching, on_jobs_page
from app.routers.jobs import preferred_filters
from app.scraper import same_job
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


def originals(candidates: list, others: list, places) -> list:
    by_company = defaultdict(list)
    for other in others:
        by_company[same_job.company_key(other.company_name)].append(other)
    return [
        job for job in candidates
        if not any(
            (other.created_at, other.id) < (job.created_at, job.id)
            and _read(job).same(_read(other), any_level=True)
            and places.agree(job.location_raw, other.location_raw)
            for other in by_company[same_job.company_key(job.company_name)]
        )
    ]


async def _new_jobs(db: AsyncSession, keys: set[str], since: datetime.datetime) -> dict[str, list]:
    rows = (await db.execute(
        select(*_COLUMNS, Job_Post.posted_at).where(on_jobs_page(), Job_Post.created_at > since)
    )).all()
    candidates = [row for row in rows if company_key(row.company_name or "") in keys]
    if not candidates:
        return {}
    wanted = {same_job.company_key(row.company_name) for row in candidates}
    names = [
        name for name in await db.scalars(select(Job_Post.company_name).distinct())
        if name and same_job.company_key(name) in wanted
    ]
    others = (await db.execute(
        select(*_COLUMNS).where(Job_Post.company_name.in_(names), Job_Post.added_by_student.is_(False))
    )).all()
    resolver, _ = await _build_resolvers(await db.connection())
    found = defaultdict(list)
    for job in originals(candidates, others, same_job.Places(resolver)):
        found[company_key(job.company_name)].append(job)
    return found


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


async def _notify(db: AsyncSession, applicant_id: uuid.UUID, key: str, jobs: list) -> bool:
    follow = await db.get(Company_Follow, (applicant_id, key), with_for_update=True)
    if follow is None:
        await db.commit()
        return False
    seen = set(follow.seen_job_ids)
    new = [
        job for job in jobs
        if job.id not in seen
        and job.created_at > follow.created_at
        and (job.posted_at is None or job.posted_at >= follow.created_at - POSTED_SLACK)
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
    follow.seen_job_ids = [*follow.seen_job_ids, *(job.id for job in new)]
    picked = sorted((job for job in new if job.id in fits), key=lambda job: job.created_at, reverse=True)
    if not picked:
        await db.commit()
        return False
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
        fresh = await _new_jobs(
            db, {f.company_key for f in follows}, min(f.created_at for f in follows)
        )
        await db.commit()
        sent = 0
        for follow in follows:
            if follow.company_key not in fresh:
                continue
            try:
                sent += await _notify(db, follow.applicant_id, follow.company_key, fresh[follow.company_key])
            except Exception:
                logger.exception("Follow notice failed for applicant %s", follow.applicant_id)
                await db.rollback()
        return sent
