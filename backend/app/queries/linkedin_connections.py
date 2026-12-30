"""The reads and writes of an applicant's imported LinkedIn connections.
Every one takes the applicant's id: no query here crosses accounts."""

import datetime
import uuid

from sqlalchemy import delete, func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auto_apply.briefs import company_key
from app.models.linkedin_connections import Linkedin_Connection as Row
from app.services.connections import JobFit, job_fit
from app.services.linkedin_import import same_company

SHOWN = 10
SPELLINGS_READ = 200
PEOPLE_READ = 1000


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


async def people_at(
    session: AsyncSession, applicant_id: uuid.UUID, *names: str, title: str = "",
) -> tuple[list[tuple[Row, JobFit]], int]:
    """At most `SHOWN` people at the company written as any of `names`
    (`same_company`) with how each relates to the job `title` (`job_fit`), the
    most related first and then the newest connection, and how many there are."""
    keys = {key for name in names if (key := company_key(name))}
    if not keys:
        return [], 0
    mine = (Row.applicant_id == applicant_id, Row.company_key.in_(keys))
    written = await session.execute(select(Row.company).where(*mine).distinct().limit(SPELLINGS_READ))
    spellings = [company for company in written.scalars() if any(same_company(name, company) for name in names)]
    if not spellings:
        return [], 0
    found = await session.execute(
        select(Row, func.count().over())
        .where(*mine, Row.company.in_(spellings))
        .order_by(Row.connected_on.desc().nulls_last(), Row.name, Row.position_in_file)
        .limit(PEOPLE_READ)
    )
    rows = found.all()
    people = sorted(((row[0], job_fit(row[0].position, title)) for row in rows), key=lambda found: found[1].rank)
    return people[:SHOWN], rows[0][1] if rows else 0
