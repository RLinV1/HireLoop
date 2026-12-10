"""
The browser form helper's reads (routers/autofill.py): the student's
uploaded resumes, newest first, and which one is their default.
"""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.profiles import Applicant_Profile
from app.models.resume import Resume
from app.services.autofill import UploadRow


async def uploads_newest_first(db: AsyncSession, applicant_id: uuid.UUID) -> list[UploadRow]:
    rows = await db.execute(
        select(Resume.id, Resume.original_filename, Resume.storage_path)
        .where(Resume.applicant_id == applicant_id)
        .order_by(Resume.created_at.desc(), Resume.id)
    )
    return [UploadRow(id=r.id, filename=r.original_filename, storage_path=r.storage_path) for r in rows]


async def default_upload_id(db: AsyncSession, applicant_id: uuid.UUID) -> uuid.UUID | None:
    return await db.scalar(
        select(Applicant_Profile.default_resume_id).where(Applicant_Profile.id == applicant_id)
    )
