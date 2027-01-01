import re
import uuid

from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.models.applications import Job_Application
from app.models.duplicates import Job_Merge
from app.models.jobs import Job_Post
from app.scraper.same_job import company_key, read_title
from app.services.job_links import form_company, posting_company
from app.services.merge_jobs import CantMerge, merge_jobs
from app.services.postings import ADDED, LISTED


async def join_form_copy(db: AsyncSession, job_id: uuid.UUID, applicant_id: uuid.UUID) -> uuid.UUID:
    form = await db.scalar(select(Job_Post).where(
        Job_Post.id == job_id, ADDED, Job_Post.merged_into.is_(None),
        ~exists().where(Job_Merge.dropped_id == Job_Post.id)))
    company = form and form_company(form.apply_url)
    if not company:
        return job_id
    title = read_title(form.title)
    tracked = await db.execute(
        select(Job_Post.id, Job_Post.company_name, Job_Post.title, Job_Post.apply_url)
        .join(Job_Application, Job_Application.job_id == Job_Post.id)
        .where(Job_Application.applicant_id == applicant_id, LISTED).order_by(Job_Post.id))
    same = [job.id for job in tracked
            if title.same(read_title(job.title))
            and company in (posting_company(job.apply_url), _plain(job.company_name), company_key(job.company_name))]
    if len(same) != 1:
        return job_id
    try:
        await merge_jobs(db, same[0], job_id, None)
    except CantMerge:
        return job_id
    return same[0]


async def join_form_copies(engine: AsyncEngine) -> int:
    joined = 0
    async with AsyncSession(engine) as db:
        forms = (await db.execute(
            select(Job_Application.job_id, Job_Application.applicant_id)
            .join(Job_Post, Job_Post.id == Job_Application.job_id)
            .where(ADDED, Job_Post.merged_into.is_(None), Job_Post.apply_url.icontains("/oneclick-ui/", autoescape=True))
            .order_by(Job_Application.job_id, Job_Application.applicant_id)
        )).all()
        for job_id, applicant_id in forms:
            joined += await join_form_copy(db, job_id, applicant_id) != job_id
            await db.commit()
    return joined


def _plain(name: str | None) -> str:
    return re.sub(r"[^a-z0-9]", "", (name or "").lower())
