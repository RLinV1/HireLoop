"""The reads behind possible connections (routers/connections.py)."""

import datetime
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.bank import Bank_Entry
from app.models.dto import bank_section

# An entry with no dates (or still running) sorts as the newest.
_FAR = datetime.date(9999, 12, 1)


async def schools_of(session: AsyncSession, applicant_id: uuid.UUID) -> list[str]:
    """The schools in the applicant's education entries, newest first, each
    once. Used only to build alumni searches; never sent anywhere else."""
    rows = await session.execute(
        select(Bank_Entry.organization, Bank_Entry.end_month, Bank_Entry.start_month)
        .where(
            Bank_Entry.applicant_id == applicant_id,
            Bank_Entry.section == bank_section.education,
            Bank_Entry.organization.is_not(None),
        )
    )
    entries = sorted(rows.all(), key=lambda r: (r.end_month or r.start_month or _FAR), reverse=True)
    seen: dict[str, str] = {}
    for row in entries:
        name = " ".join(row.organization.split())
        if name and name.lower() not in seen:
            seen[name.lower()] = name
    return list(seen.values())

