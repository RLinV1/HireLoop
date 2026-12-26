import datetime
import uuid

from sqlalchemy import delete, exists, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.profiles import Applicant_Profile
from app.models.waitlist import Waitlist_Entry

PAGE_SIZE = 50

WITHOUT_ACCOUNT = ~exists().where(func.lower(Applicant_Profile.email) == Waitlist_Entry.email)


async def hold_waitlist(db: AsyncSession) -> None:
    await db.execute(select(func.pg_advisory_xact_lock(func.hashtextextended("waitlist", 0))))


async def is_settled(db: AsyncSession, email: str) -> bool:
    return bool(await db.scalar(
        select(or_(
            exists().where(Waitlist_Entry.email == email, Waitlist_Entry.status.in_(("waiting", "approved"))),
            exists().where(func.lower(Applicant_Profile.email) == email),
        ))
    ))


async def forget_unconfirmed(db: AsyncSession, before: datetime.datetime, keep: int) -> None:
    unconfirmed = Waitlist_Entry.status == "unconfirmed"
    newest = select(Waitlist_Entry.id).where(unconfirmed).order_by(
        Waitlist_Entry.mailed_at.is_(None), Waitlist_Entry.created_at.desc()
    ).limit(keep)
    await db.execute(
        delete(Waitlist_Entry).where(
            unconfirmed, or_(Waitlist_Entry.created_at < before, Waitlist_Entry.id.not_in(newest))
        )
    )


async def count_mailed(db: AsyncSession, since: datetime.datetime, email: str) -> tuple[int, int]:
    found = await db.execute(
        select(func.count(), func.count().filter(Waitlist_Entry.email == email))
        .where(Waitlist_Entry.mailed_at >= since)
    )
    everyone, one = found.one()
    return everyone, one


async def find_by_token(db: AsyncSession, token_hash: str, since: datetime.datetime) -> Waitlist_Entry | None:
    return await db.scalar(
        select(Waitlist_Entry).where(
            Waitlist_Entry.token_hash == token_hash,
            Waitlist_Entry.status == "unconfirmed",
            Waitlist_Entry.created_at >= since,
        ).execution_options(populate_existing=True)
    )


async def drop_others(db: AsyncSession, email: str, keep: uuid.UUID | None) -> None:
    await db.execute(delete(Waitlist_Entry).where(Waitlist_Entry.email == email, Waitlist_Entry.id != keep))


async def is_approved(db: AsyncSession, email: str) -> bool:
    return bool(await db.scalar(
        select(Waitlist_Entry.id).where(Waitlist_Entry.email == email.lower(), Waitlist_Entry.status == "approved")
    ))


async def drop_request(db: AsyncSession, email: str) -> None:
    await db.execute(delete(Waitlist_Entry).where(Waitlist_Entry.email == email.lower()))


async def list_entries(db: AsyncSession, status: str, page: int) -> list[Waitlist_Entry]:
    order = {
        "unconfirmed": Waitlist_Entry.created_at.desc(),
        "waiting": Waitlist_Entry.created_at,
    }.get(status, Waitlist_Entry.decided_at.desc())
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
    return {"unconfirmed": 0, "waiting": 0, "approved": 0, "declined": 0} | {status: count for status, count in found.all()}


async def lock_entry(db: AsyncSession, entry_id: uuid.UUID) -> Waitlist_Entry | None:
    return await db.scalar(
        select(Waitlist_Entry)
        .where(Waitlist_Entry.id == entry_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
