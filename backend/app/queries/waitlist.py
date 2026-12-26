import datetime
import uuid

from sqlalchemy import delete, exists, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.profiles import Applicant_Profile
from app.models.waitlist import Waitlist_Entry

PAGE_SIZE = 50

WITHOUT_ACCOUNT = ~exists().where(func.lower(Applicant_Profile.email) == Waitlist_Entry.email)


async def count_requested_since(db: AsyncSession, since: datetime.datetime) -> int:
    return await db.scalar(select(func.count()).select_from(Waitlist_Entry).where(Waitlist_Entry.created_at >= since))


async def add_request(db: AsyncSession, email: str, reason: str) -> None:
    await db.execute(
        insert(Waitlist_Entry).values(email=email, reason=reason).on_conflict_do_nothing(index_elements=["email"])
    )


async def is_approved(db: AsyncSession, email: str) -> bool:
    return bool(await db.scalar(
        select(Waitlist_Entry.id).where(Waitlist_Entry.email == email.lower(), Waitlist_Entry.status == "approved")
    ))


async def drop_request(db: AsyncSession, email: str) -> None:
    await db.execute(delete(Waitlist_Entry).where(Waitlist_Entry.email == email.lower()))


async def list_entries(db: AsyncSession, status: str, page: int) -> list[Waitlist_Entry]:
    order = Waitlist_Entry.created_at if status == "waiting" else Waitlist_Entry.decided_at.desc()
    return list(await db.scalars(
        select(Waitlist_Entry)
        .where(Waitlist_Entry.status == status, WITHOUT_ACCOUNT)
        .order_by(order, Waitlist_Entry.id)
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
    ))


async def count_by_status(db: AsyncSession) -> dict[str, int]:
    found = await db.execute(
        select(Waitlist_Entry.status, func.count()).where(WITHOUT_ACCOUNT).group_by(Waitlist_Entry.status)
    )
    return {"waiting": 0, "approved": 0, "declined": 0} | {status: count for status, count in found.all()}


async def lock_entry(db: AsyncSession, entry_id: uuid.UUID) -> Waitlist_Entry | None:
    return await db.scalar(
        select(Waitlist_Entry)
        .where(Waitlist_Entry.id == entry_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
