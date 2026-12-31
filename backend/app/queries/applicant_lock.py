"""One advisory lock per applicant, for a cap counted before an insert
(routers/CLAUDE.md, "A cap counted before an insert takes a lock first").
Every cap on one applicant's rows takes this same lock, so the Claude
requests a letter leaves and those the extension leaves are counted against
MAX_OPEN in turn. It ends with the transaction."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession


def lock_key(applicant_id: uuid.UUID) -> int:
    """A signed 64-bit advisory lock key for one applicant."""
    return int.from_bytes(applicant_id.bytes[:8], "big", signed=True)


async def lock_applicant(db: AsyncSession, applicant_id: uuid.UUID) -> None:
    await db.execute(select(func.pg_advisory_xact_lock(lock_key(applicant_id))))
