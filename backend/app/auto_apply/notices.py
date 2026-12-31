"""The bell's notification for a job Auto Apply could not finish."""
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.jobs import Job_Post
from app.models.notification import Notification
from app.queries.notifications import AUTO_APPLY, unread_auto_apply
from app.services import postings

TITLE = "Auto Apply Couldn't Finish"


async def add(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID) -> None:
    if await db.scalar(select(Notification.id).where(*unread_auto_apply(applicant_id, job_id)).limit(1)):
        return
    job = await db.get(Job_Post, job_id)
    if job is None:
        return
    company, title = await postings.seen_text(db, applicant_id, job)
    title, company = (title or "A job")[:100], (company or "")[:60]
    name = f"{title} at {company}" if company else title
    db.add(Notification(
        applicant_id=applicant_id, type=AUTO_APPLY, title=TITLE, body=f"{name} needs you.",
        data=[{"job_id": str(job_id), "title": title, "company": company}],
    ))
