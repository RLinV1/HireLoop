import uuid

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.dto import job_post_status
from app.models.duplicates import Duplicate_Report
from app.models.jobs import Job_Post
from app.services.postings import OPEN

CLOSED_BY_ADMIN = "closed_by_admin"


async def close_jobs(db: AsyncSession, ids: list[uuid.UUID]) -> list[uuid.UUID]:
    """Close open jobs for everyone, past any later import, and settle their
    reports other than duplicate ones. Answers the jobs it closed."""
    closed = list(await db.scalars(update(Job_Post).where(Job_Post.id.in_(ids), OPEN).values(
        status=job_post_status.closed, closed_reason=CLOSED_BY_ADMIN, closes_at=func.now(), embedding=None,
        updated_at=func.now(),
    ).returning(Job_Post.id).execution_options(synchronize_session=False)))
    await db.execute(update(Duplicate_Report).where(
        Duplicate_Report.job_id.in_(ids), Duplicate_Report.status == "open", Duplicate_Report.reason != "duplicate",
        Duplicate_Report.job_id.in_(select(Job_Post.id).where(Job_Post.status == job_post_status.closed)),
    ).values(status="dismissed").execution_options(synchronize_session=False))
    return closed


async def reopen_jobs(db: AsyncSession, ids: list[uuid.UUID]) -> int:
    result = await db.execute(update(Job_Post).where(
        Job_Post.id.in_(ids), Job_Post.closed_reason == CLOSED_BY_ADMIN,
    ).values(
        status=job_post_status.published, closed_reason=None, closes_at=None, updated_at=func.now(),
    ).execution_options(synchronize_session=False))
    return result.rowcount
