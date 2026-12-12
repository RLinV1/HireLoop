"""SQL for `routers/company_logos.py`."""

from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.jobs import Job_Post


async def domain_known(session: AsyncSession, domain: str) -> bool:
    """Whether some job posting names `domain` as its company's website: the
    only domains the logo route reads."""
    return bool(await session.scalar(select(exists().where(Job_Post.company_domain == domain))))
