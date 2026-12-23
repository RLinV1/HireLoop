"""The reads and writes of an applicant's imported LinkedIn connections.
Every one takes the applicant's id: no query here crosses accounts."""

import datetime
import uuid

from sqlalchemy import delete, func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.linkedin_connections import Linkedin_Connection as Row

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


async def people_at(session: AsyncSession, applicant_id: uuid.UUID, company_key: str) -> tuple[list[Row], int]:
    """At most `SHOWN` people at the company with this folded key
    (`briefs.company_key`), newest connection first, and how many there are."""
    if not company_key:
        return [], 0
    found = await session.execute(
        select(Row, func.count().over())
        .where(Row.applicant_id == applicant_id, Row.company_key == company_key)
        .order_by(Row.connected_on.desc().nulls_last(), Row.name, Row.position_in_file)
        .limit(SHOWN)
    )
    rows = found.all()
    return [row[0] for row in rows], rows[0][1] if rows else 0
