import datetime
import uuid

from sqlalchemy import ColumnElement, String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.applications import Job_Application
from app.models.built_resume import Built_Resume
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


async def count_activity(db: AsyncSession) -> dict[str, int]:
    now = datetime.datetime.now(datetime.UTC)
    day, week, month = (now - datetime.timedelta(days=days) for days in (1, 7, 30))
    seen = Applicant_Profile.last_seen_at

    def total(model, *where):
        return select(func.count()).select_from(model).where(*where).scalar_subquery()

    found = await db.execute(
        select(
            func.count().filter(seen >= now - datetime.timedelta(minutes=5)).label("online"),
            func.count().filter(seen >= day).label("active_today"),
            func.count().filter(Applicant_Profile.created_at >= week).label("new_users"),
            total(Fill_Event, Fill_Event.created_at >= month, Fill_Event.final_step.is_not(False))
            .label("forms_filled"),
            total(Job_Application, Job_Application.stage.not_in(BEFORE_APPLIED), Job_Application.applied_at >= month)
            .label("applications_sent"),
            total(Job_Application, Job_Application.stage.in_(IN_PROGRESS_STAGES)).label("in_progress"),
        ).select_from(Applicant_Profile)
    )
    return dict(found.one()._mapping)


async def hold_account(db: AsyncSession, account_id: uuid.UUID) -> None:
    await db.execute(select(func.pg_advisory_xact_lock(func.hashtextextended(f"admin-account:{account_id}", 0))))


async def get_user(db: AsyncSession, account_id: uuid.UUID) -> Applicant_Profile | None:
    return await db.scalar(select(Applicant_Profile).where(Applicant_Profile.id == account_id))
