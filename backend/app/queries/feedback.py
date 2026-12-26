import uuid

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.feedback import Feedback
from app.models.profiles import Applicant_Profile

PAGE_SIZE = 50


async def count_by_status(db: AsyncSession) -> dict[str, int]:
    found = await db.execute(select(func.count(), func.count(Feedback.done_at)).select_from(Feedback))
    everything, done = found.one()
    return {"new": everything - done, "done": done}


async def list_feedback(db: AsyncSession, done: bool, page: int) -> list:
    found = await db.execute(
        select(
            Feedback.id,
            Feedback.kind,
            Feedback.message,
            Feedback.created_at,
            Feedback.done_at.is_not(None).label("done"),
            Applicant_Profile.full_name,
            Applicant_Profile.email,
        )
        .join(Applicant_Profile, Applicant_Profile.id == Feedback.applicant_id)
        .where(Feedback.done_at.is_not(None) if done else Feedback.done_at.is_(None))
        .order_by(Feedback.created_at.desc(), Feedback.id)
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
    )
    return list(found.all())


async def set_done(db: AsyncSession, feedback_id: uuid.UUID, done: bool) -> bool:
    found = await db.execute(
        update(Feedback)
        .where(Feedback.id == feedback_id)
        .values(done_at=func.coalesce(Feedback.done_at, func.now()) if done else None)
        .returning(Feedback.id)
    )
    return found.scalar_one_or_none() is not None
