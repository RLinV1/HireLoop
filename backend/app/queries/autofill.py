"""
The browser form helper's reads (routers/autofill.py,
routers/autofill_resumes.py): the student's resumes and which one is
starred, and the saved posting a job page belongs to.
"""

import uuid

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import undefer

from app.models.applications import Job_Application
from app.models.built_resume import Built_Resume
from app.models.dto import BEFORE_APPLIED
from app.models.jobs import Job_Post
from app.models.profiles import Applicant_Profile
from app.models.resume import Resume
from app.queries.applications import kept_job_by_link, same_job_where
from app.services.autofill import (
    ResumeRow,
    UploadRow,
    named_form_links,
    page_url_candidates,
)
from app.services.postings import LISTED, tracked_by, typed_text


async def uploads_newest_first(db: AsyncSession, applicant_id: uuid.UUID) -> list[UploadRow]:
    rows = await db.execute(
        select(Resume.id, Resume.original_filename, Resume.storage_path)
        .where(Resume.applicant_id == applicant_id)
        .order_by(Resume.created_at.desc(), Resume.id)
    )
    return [UploadRow(id=r.id, filename=r.original_filename, storage_path=r.storage_path) for r in rows]


async def applied_companies(db: AsyncSession, applicant_id: uuid.UUID) -> list[str]:
    company = typed_text(Job_Post.company_name, Job_Application.company_name)
    return list(await db.scalars(
        select(company)
        .join(Job_Application, Job_Application.job_id == Job_Post.id)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.stage.not_in(BEFORE_APPLIED), company.is_not(None))
        .distinct()
    ))


async def default_upload_id(db: AsyncSession, applicant_id: uuid.UUID) -> uuid.UUID | None:
    return await db.scalar(
        select(Applicant_Profile.default_resume_id).where(Applicant_Profile.id == applicant_id)
    )


async def resume_rows(db: AsyncSession, applicant_id: uuid.UUID) -> list[ResumeRow]:
    """Every resume the extension may attach, starred one marked: uploads
    with a stored file, newest first, then built resumes, newest first."""
    profile = (
        await db.execute(
            select(Applicant_Profile.default_resume_id, Applicant_Profile.default_built_resume_id)
            .where(Applicant_Profile.id == applicant_id)
        )
    ).first()
    star_upload = profile.default_resume_id if profile else None
    star_built = profile.default_built_resume_id if profile else None
    uploads = await db.execute(
        select(Resume.id, Resume.original_filename)
        .where(Resume.applicant_id == applicant_id, Resume.storage_path.is_not(None))
        .order_by(Resume.created_at.desc(), Resume.id)
    )
    built = await db.execute(
        select(Built_Resume.id, Built_Resume.name, Built_Resume.job_posting_id)
        .where(Built_Resume.applicant_id == applicant_id)
        .order_by(Built_Resume.created_at.desc(), Built_Resume.id)
    )
    return [
        *(ResumeRow("uploaded", r.id, r.original_filename or "Resume", r.id == star_upload) for r in uploads),
        *(ResumeRow("built", r.id, r.name, r.id == star_built, r.job_posting_id) for r in built),
    ]


async def posting_for_page(db: AsyncSession, applicant_id: uuid.UUID, page_url: str | None) -> Job_Post | None:
    """The saved posting a job page belongs to, by its address
    (`services/autofill.page_url_candidates`), else by its hiring system's job
    id (`same_job_where`): one the Jobs page lists or
    this applicant tracks. The longest matching address wins. Loads the
    posting's cached keywords too, for the ATS score."""
    candidates = page_url_candidates(page_url or "")
    if not candidates:
        return None
    rows = await db.scalars(
        select(Job_Post)
        .where(
            or_(
                Job_Post.apply_url.in_(candidates),
                Job_Post.form_url.in_(named_form_links(page_url or "")),
            ),
            or_(LISTED, tracked_by(applicant_id)),
        )
        .options(undefer(Job_Post.keywords), undefer(Job_Post.keywords_hash))
    )
    found = list(rows)
    if found:
        return max(found, key=lambda j: len(j.apply_url or ""))
    mine = or_(LISTED, tracked_by(applicant_id))
    job_id = await same_job_where(db, page_url or "", mine) or await kept_job_by_link(db, page_url or "", mine)
    if job_id is None:
        return None
    return await db.scalar(
        select(Job_Post).where(Job_Post.id == job_id)
        .options(undefer(Job_Post.keywords), undefer(Job_Post.keywords_hash))
    )


async def upload_path(db: AsyncSession, applicant_id: uuid.UUID, resume_id: uuid.UUID) -> str | None:
    """Where an applicant's upload's file is stored, or None."""
    return await db.scalar(
        select(Resume.storage_path).where(Resume.id == resume_id, Resume.applicant_id == applicant_id))


async def upload_text(db: AsyncSession, applicant_id: uuid.UUID, resume_id: uuid.UUID) -> str | None:
    """An applicant's upload's stored text, or None."""
    return await db.scalar(
        select(Resume.raw_text).where(Resume.id == resume_id, Resume.applicant_id == applicant_id))
