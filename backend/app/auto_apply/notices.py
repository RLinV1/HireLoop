"""The bell's notification for a job Auto Apply could not finish."""
import uuid

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.jobs import Job_Post
from app.models.notification import Notification
from app.services import postings

TYPE = "auto_apply"
TITLE = "Auto Apply Couldn't Finish"


def _unread(applicant_id: uuid.UUID, job_id: uuid.UUID) -> list:
    return [
        Notification.applicant_id == applicant_id,
        Notification.type == TYPE,
        Notification.read_at.is_(None),
        Notification.data.contains([{"job_id": str(job_id)}]),
    ]


async def add(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID) -> None:
    if await db.scalar(select(Notification.id).where(*_unread(applicant_id, job_id)).limit(1)):
        return
    job = await db.get(Job_Post, job_id)
    if job is None:
        return
    company, title = await postings.seen_text(db, applicant_id, job)
    title, company = (title or "A job")[:100], (company or "")[:60]
    name = f"{title} at {company}" if company else title
    db.add(Notification(
        applicant_id=applicant_id, type=TYPE, title=TITLE, body=f"{name} needs you.",
        data=[{"job_id": str(job_id), "title": title, "company": company}],
    ))


async def clear(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID) -> None:
    await db.execute(update(Notification).where(*_unread(applicant_id, job_id)).values(read_at=func.now()))
