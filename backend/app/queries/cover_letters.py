"""The SQL behind the cover-letter library (routers/cover_letters.py)."""

import uuid

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.cover_letters import Cover_Letter
from app.models.jobs import Job_Post


async def list_letters(db: AsyncSession, applicant_id: uuid.UUID) -> list[Cover_Letter]:
    """The applicant's letters, last changed first."""
    return list((await db.scalars(
        select(Cover_Letter).where(Cover_Letter.applicant_id == applicant_id)
        .order_by(Cover_Letter.updated_at.desc(), Cover_Letter.id)
    )).all())


async def get_letter(db: AsyncSession, applicant_id: uuid.UUID, letter_id: uuid.UUID) -> Cover_Letter | None:
    """One of the applicant's letters, or None (also for another's)."""
    return await db.scalar(select(Cover_Letter).where(
        Cover_Letter.id == letter_id, Cover_Letter.applicant_id == applicant_id))


async def count_uploads(db: AsyncSession, applicant_id: uuid.UUID) -> int:
    return await db.scalar(select(func.count()).select_from(Cover_Letter).where(
        Cover_Letter.applicant_id == applicant_id, Cover_Letter.source == "upload")) or 0


async def count_own(db: AsyncSession, applicant_id: uuid.UUID) -> int:
    """The letters the applicant typed or pasted (POST /letters)."""
    return await db.scalar(select(func.count()).select_from(Cover_Letter).where(
        Cover_Letter.applicant_id == applicant_id, Cover_Letter.source == "own")) or 0


async def by_hash(db: AsyncSession, applicant_id: uuid.UUID, digest: str | None) -> Cover_Letter | None:
    """The applicant's letter whose file read to the same text."""
    if digest is None:
        return None
    return await db.scalar(select(Cover_Letter).where(
        Cover_Letter.applicant_id == applicant_id, Cover_Letter.text_hash == digest))


async def by_request(db: AsyncSession, applicant_id: uuid.UUID, request_id: uuid.UUID) -> Cover_Letter | None:
    """The letter that answers one Ask Claude request."""
    return await db.scalar(select(Cover_Letter).where(
        Cover_Letter.applicant_id == applicant_id, Cover_Letter.claude_request_id == request_id
    ).with_for_update())


async def clear_default(db: AsyncSession, applicant_id: uuid.UUID, *, besides: uuid.UUID | None = None) -> None:
    """No letter is the default (but `besides`), before another is made one:
    the unique index allows a single default per applicant."""
    query = update(Cover_Letter).where(
        Cover_Letter.applicant_id == applicant_id, Cover_Letter.is_default.is_(True))
    if besides is not None:
        query = query.where(Cover_Letter.id != besides)
    # updated_at stays: losing the default is not a change the applicant made to that letter.
    await db.execute(query.values(is_default=False, updated_at=Cover_Letter.updated_at))


async def jobs_by_id(db: AsyncSession, job_ids: set[uuid.UUID]) -> dict[uuid.UUID, Job_Post]:
    """The postings the letters are for. Their company, title, link and logo
    are public job data, so no listing check is made here: a letter can only
    name a posting `postings.reachable` let its owner attach."""
    if not job_ids:
        return {}
    rows = await db.scalars(select(Job_Post).where(Job_Post.id.in_(job_ids)))
    return {j.id: j for j in rows}


def _norm(column):
    return func.lower(func.btrim(column))


async def for_job(
    db: AsyncSession, applicant_id: uuid.UUID, *,
    job_id: uuid.UUID | None, page_url: str | None, company: str | None, title: str | None,
) -> Cover_Letter | None:
    """The newest ready letter for this job: by posting id, else by page
    address, else by the same company and title (ignoring case)."""
    ready = (Cover_Letter.applicant_id == applicant_id, Cover_Letter.status == "ready")
    newest = (Cover_Letter.updated_at.desc(), Cover_Letter.id)
    if job_id is not None:
        found = await db.scalar(select(Cover_Letter).where(*ready, Cover_Letter.job_id == job_id).order_by(*newest))
        if found is not None:
            return found
    if page_url:
        found = await db.scalar(select(Cover_Letter).where(*ready, Cover_Letter.page_url == page_url).order_by(*newest))
        if found is not None:
            return found
    if company and title:
        return await db.scalar(select(Cover_Letter).where(
            *ready, _norm(Cover_Letter.company) == company.strip().lower(),
            _norm(Cover_Letter.title) == title.strip().lower(),
        ).order_by(*newest))
    return None


async def default_letter(db: AsyncSession, applicant_id: uuid.UUID) -> Cover_Letter | None:
    return await db.scalar(select(Cover_Letter).where(
        Cover_Letter.applicant_id == applicant_id, Cover_Letter.is_default.is_(True),
        Cover_Letter.status == "ready"))
