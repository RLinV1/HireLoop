"""The reads and writes of an applicant's imported LinkedIn connections.
Every one takes the applicant's id: no query here crosses accounts."""

import datetime
import uuid

from sqlalchemy import delete, func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auto_apply.briefs import company_key
from app.models.linkedin_connections import Linkedin_Connection as Row
from app.services.linkedin_import import same_company

SHOWN = 10


async def replace(session: AsyncSession, applicant_id: uuid.UUID, rows: list[dict]) -> None:
    await remove(session, applicant_id)
    await session.execute(
        insert(Row.__table__),
        [{"applicant_id": applicant_id, "position_in_file": at, **row} for at, row in enumerate(rows)],
    )


async def remove(session: AsyncSession, applicant_id: uuid.UUID) -> None:
    await session.execute(delete(Row).where(Row.applicant_id == applicant_id))


async def summary(session: AsyncSession, applicant_id: uuid.UUID) -> tuple[int, datetime.datetime | None]:
    found = await session.execute(
        select(func.count(), func.max(Row.imported_at)).where(Row.applicant_id == applicant_id)
    )
    count, imported_at = found.one()
    return count, imported_at


async def people_at(session: AsyncSession, applicant_id: uuid.UUID, *names: str) -> tuple[list[Row], int]:
    """At most `SHOWN` people at the company written as any of `names`
    (`same_company`), newest connection first, and how many there are."""
    keys = {key for name in names if (key := company_key(name))}
    if not keys:
        return [], 0
    found = await session.execute(
        select(Row)
        .where(Row.applicant_id == applicant_id, Row.company_key.in_(keys))
        .order_by(Row.connected_on.desc().nulls_last(), Row.name, Row.position_in_file)
    )
    people = [row for row in found.scalars().all() if any(same_company(name, row.company) for name in names)]
    return people[:SHOWN], len(people)
