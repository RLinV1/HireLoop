import datetime
import uuid

from sqlalchemy import ColumnElement, String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.applications import Job_Application
from app.models.built_resume import Built_Resume
from app.models.daily_counts import ACTIVE, Daily_Count
from app.models.dto import APPLIED_STAGES, BEFORE_APPLIED, application_stage
from app.models.fill_events import Fill_Event
from app.models.profiles import Applicant_Profile
from app.models.resume import Resume

PAGE_SIZE = 50
IN_PROGRESS_STAGES = (application_stage.queued, application_stage.needs_you, application_stage.in_progress)


def _admin(owners: list[str]) -> ColumnElement[bool]:
    return or_(
        Applicant_Profile.is_admin,
        func.lower(Applicant_Profile.email).in_(owners),
        cast(Applicant_Profile.id, String).in_(owners),
    )


async def admin_ids(db: AsyncSession, owners: list[str]) -> list:
    return list(await db.scalars(select(Applicant_Profile.id).where(_admin(owners)).order_by(Applicant_Profile.id)))


def _jobs(*stages: application_stage):
    return (
        select(func.count())
        .where(Job_Application.applicant_id == Applicant_Profile.id, Job_Application.stage.in_(stages))
        .scalar_subquery()
    )


def _owned(model):
    return select(func.count()).where(model.applicant_id == Applicant_Profile.id).scalar_subquery()


async def list_users(db: AsyncSession, owners: list[str], q: str, admins: bool, page: int) -> tuple[list, int]:
    where = []
    if q:
        where.append(or_(
            Applicant_Profile.email.icontains(q, autoescape=True),
            Applicant_Profile.full_name.icontains(q, autoescape=True),
        ))
    if admins:
        where.append(_admin(owners))
    total = await db.scalar(select(func.count()).select_from(Applicant_Profile).where(*where))
    found = await db.execute(
        select(
            Applicant_Profile.id,
            Applicant_Profile.email,
            Applicant_Profile.full_name,
            Applicant_Profile.is_admin,
            Applicant_Profile.created_at,
            Applicant_Profile.onboarding_completed_at,
            _jobs(application_stage.saved).label("saved"),
            _jobs(*IN_PROGRESS_STAGES).label("in_progress"),
            _jobs(*APPLIED_STAGES).label("applied"),
            (_owned(Resume) + _owned(Built_Resume)).label("resumes"),
        )
        .where(*where)
        .order_by(Applicant_Profile.created_at.desc(), Applicant_Profile.id)
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
    )
    return list(found.all()), total


async def count_users(db: AsyncSession, owners: list[str]) -> tuple[int, int]:
    found = await db.execute(
        select(func.count(), func.count().filter(_admin(owners))).select_from(Applicant_Profile)
    )
    users, admins = found.one()
    return users, admins


async def count_now(db: AsyncSession) -> dict[str, int]:
    since = datetime.datetime.now(datetime.UTC) - datetime.timedelta(minutes=5)
    online = select(func.count()).where(Applicant_Profile.last_seen_at >= since)
    in_progress = select(func.count()).where(Job_Application.stage.in_(IN_PROGRESS_STAGES))
    found = await db.execute(
        select(online.scalar_subquery().label("online"), in_progress.scalar_subquery().label("in_progress"))
    )
    return dict(found.one()._mapping)


async def read_stats(db: AsyncSession, days: int) -> tuple[list[dict], list[dict]]:
    today = datetime.datetime.now(datetime.UTC).date()
    first = today - datetime.timedelta(days=days - 1)
    since = datetime.datetime.combine(first, datetime.time.min, datetime.UTC)
    fills = (
        func.count().filter(Fill_Event.final_step.is_not(False)).label("applications_filled"),
        func.count().filter(Fill_Event.failed > 0).label("pages_with_failures"),
        func.sum(Fill_Event.filled).label("fields_filled"),
        func.sum(Fill_Event.failed).label("fields_failed"),
        func.sum(Fill_Event.needs_you).label("fields_need_you"),
    )

    def utc_day(column):
        return func.date(func.timezone("UTC", column)).label("day")

    joined = utc_day(Applicant_Profile.created_at)
    sent = utc_day(Job_Application.applied_at)
    filled = utc_day(Fill_Event.created_at)
    by_day = {
        first + datetime.timedelta(days=ago): {"day": first + datetime.timedelta(days=ago)} for ago in range(days)
    }
    for query in (
        select(Daily_Count.day, func.count().label("active_users"))
        .where(Daily_Count.kind == ACTIVE, Daily_Count.day >= first).group_by(Daily_Count.day),
        select(joined, func.count().label("new_users"))
        .where(Applicant_Profile.created_at >= since).group_by(joined),
        select(sent, func.count().label("applications_sent"))
        .where(Job_Application.stage.not_in(BEFORE_APPLIED), Job_Application.applied_at >= since).group_by(sent),
        select(filled, *fills).where(Fill_Event.created_at >= since).group_by(filled),
    ):
        for row in await db.execute(query):
            if row.day in by_day:
                by_day[row.day].update(row._mapping)
    systems = await db.execute(
        select(Fill_Event.job_system, *fills)
        .where(Fill_Event.created_at >= since)
        .group_by(Fill_Event.job_system)
        .order_by(fills[0].desc(), Fill_Event.job_system)
    )
    return list(by_day.values()), [dict(row._mapping) for row in systems]


async def hold_account(db: AsyncSession, account_id: uuid.UUID) -> None:
    await db.execute(select(func.pg_advisory_xact_lock(func.hashtextextended(f"admin-account:{account_id}", 0))))


async def get_user(db: AsyncSession, account_id: uuid.UUID) -> Applicant_Profile | None:
    return await db.scalar(select(Applicant_Profile).where(Applicant_Profile.id == account_id))
