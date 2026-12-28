import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.ai_settings import AI_Preference


async def writer(session: AsyncSession, applicant_id: uuid.UUID, asked: str | None = None) -> str:
    if get_settings().hireloop_hosted:
        return "claude"
    if asked is not None:
        return asked
    pref = await session.get(AI_Preference, applicant_id)
    return pref.writer if pref else "local"
