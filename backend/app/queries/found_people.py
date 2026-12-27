import uuid

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.found_people import Found_People as Row
from app.services.connections import FoundPerson
from app.services.linkedin_import import plain_key

COMPANIES_KEPT = 300


async def save_people(session: AsyncSession, applicant_id: uuid.UUID, company: str, people: list[FoundPerson]) -> None:
    kept = [vars(person) for person in people]
    row = insert(Row).values(applicant_id=applicant_id, company_key=plain_key(company), people=kept)
    await session.execute(row.on_conflict_do_update(
        index_elements=[Row.applicant_id, Row.company_key], set_={"people": kept, "found_at": func.now()}))
    newest = (
        select(Row.company_key).where(Row.applicant_id == applicant_id)
        .order_by(Row.found_at.desc(), Row.company_key).limit(COMPANIES_KEPT)
    )
    await session.execute(delete(Row).where(Row.applicant_id == applicant_id, Row.company_key.not_in(newest)))


async def saved_people(session: AsyncSession, applicant_id: uuid.UUID, *names: str) -> Row | None:
    keys = {key for name in names if (key := plain_key(name))}
    if not keys:
        return None
    return await session.scalar(
        select(Row).where(Row.applicant_id == applicant_id, Row.company_key.in_(keys))
        .order_by(Row.found_at.desc()).limit(1)
    )
