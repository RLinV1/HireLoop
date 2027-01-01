import uuid

from sqlalchemy import and_, func, literal, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.applications import Job_Application
from app.models.dto import job_post_status
from app.models.duplicates import Duplicate_Report, Duplicate_Report_Job, Job_Merge
from app.models.jobs import Job_Post
from app.models.profiles import Applicant_Profile
from app.queries.applications import job_with_link, listed_job_by_link
from app.schemas.duplicates import (
    DuplicateJob,
    DuplicateOption,
    MergeEntry,
    ReportEntry,
)
from app.scraper.same_job import norm
from app.services.postings import LISTED, own_application, typed_text

PAGE_SIZE = 20
OPTIONS = 20
CLOSE = 0.6


async def count_open(db: AsyncSession) -> int:
    return await db.scalar(
        select(func.count()).select_from(Duplicate_Report).where(Duplicate_Report.status == "open")) or 0


async def count_deleted(db: AsyncSession) -> int:
    return await db.scalar(
        select(func.count()).select_from(Job_Merge).where(Job_Merge.restored_at.is_(None))) or 0


def _plain(words):
    return func.trim(func.regexp_replace(func.lower(words), "[^a-z0-9]+", " ", "g"))


async def list_options(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, q: str
) -> list[DuplicateOption]:
    typed_company = typed_text(Job_Post.company_name, Job_Application.company_name)
    typed_title = typed_text(Job_Post.title, Job_Application.title)
    company, title = typed_company.element, typed_title.element
    here = (await db.execute(
        select(typed_title, typed_company).select_from(Job_Post)
        .outerjoin(Job_Application, own_application(applicant_id)).where(Job_Post.id == job_id)
    )).first()
    if here is None:
        return []
    q = q.strip()
    same_company = func.coalesce(_plain(company) == norm(here.company_name), False)
    words = [word for word in (part.strip(",.;:()[]|\"'") for part in q.split()[:8]) if any(map(str.isalnum, word))]
    exact = literal(True)
    if q.lower().startswith(("http://", "https://")):
        found = await listed_job_by_link(db, q) or (await job_with_link(db, q) or (None,))[0]
        wanted = Job_Post.id == found
    elif words:
        exact = and_(*(or_(*(text.icontains(word, autoescape=True) for text in (
            title, company, Job_Post.location_label, Job_Post.location_raw))) for word in words))
        wanted = or_(exact, func.word_similarity(q, func.concat_ws(" ", title, company)) >= CLOSE)
    else:
        wanted = or_(same_company, _plain(title) == norm(here.title))
    rows = await db.execute(
        select(Job_Post.id, typed_title, typed_company, Job_Post.location_label, Job_Post.location_raw,
               Job_Post.posted_at, Job_Post.apply_url)
        .outerjoin(Job_Application, own_application(applicant_id))
        .where(
            Job_Post.id != job_id, Job_Post.company_id.is_(None), Job_Post.merged_into.is_(None),
            or_(LISTED, Job_Application.job_id.is_not(None)), wanted)
        .order_by(func.coalesce(exact, False).desc(), same_company.desc(),
                  func.similarity(title, here.title or "").desc(),
                  Job_Post.posted_at.desc().nulls_last(), Job_Post.id)
        .limit(OPTIONS)
    )
    return [
        DuplicateOption(id=row.id, title=row.title, company=row.company_name or "",
                        location=row.location_label or row.location_raw, posted_at=row.posted_at,
                        apply_url=row.apply_url or "")
        for row in rows
    ]


async def _jobs(db: AsyncSession, ids: set[uuid.UUID]) -> dict[uuid.UUID, DuplicateJob]:
    people = (
        select(func.count()).where(Job_Application.job_id == Job_Post.id).correlate(Job_Post).scalar_subquery())
    rows = await db.execute(select(
        Job_Post.id, Job_Post.title, Job_Post.company_name, Job_Post.location_label, Job_Post.location_raw,
        Job_Post.posted_at, Job_Post.apply_url, Job_Post.source, Job_Post.status, Job_Post.added_by_student,
        Job_Post.merged_into, people.label("people"),
    ).where(Job_Post.id.in_(ids)))
    return {
        row.id: DuplicateJob(
            id=row.id, title=row.title, company=row.company_name or "", location=row.location_label or row.location_raw,
            posted_at=row.posted_at, apply_url=row.apply_url or "", source=row.source,
            open=row.status == job_post_status.published, added_by_hand=row.added_by_student,
            merged=row.merged_into is not None, people=row.people)
        for row in rows
    }


async def list_reports(db: AsyncSession, page: int) -> list[ReportEntry]:
    rows = (await db.execute(
        select(Duplicate_Report, Applicant_Profile.full_name, Applicant_Profile.email)
        .join(Applicant_Profile, Applicant_Profile.id == Duplicate_Report.applicant_id)
        .where(Duplicate_Report.status == "open")
        .order_by(Duplicate_Report.created_at.desc(), Duplicate_Report.id)
        .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE)
    )).all()
    named = {report.id: [report.job_id] for report, _, _ in rows}
    for report_id, job_id in await db.execute(
        select(Duplicate_Report_Job.report_id, Duplicate_Report_Job.job_id)
        .where(Duplicate_Report_Job.report_id.in_(named)).order_by(Duplicate_Report_Job.job_id)
    ):
        named[report_id].append(job_id)
    jobs = await _jobs(db, {job for ids in named.values() for job in ids})
    return [
        ReportEntry(id=report.id, reason=report.reason, keep_id=report.keep_id, note=report.note, full_name=full_name, email=email, created_at=report.created_at,
                    jobs=[jobs[job] for job in named[report.id]])
        for report, full_name, email in rows
    ]


async def list_deleted(db: AsyncSession, page: int) -> list[MergeEntry]:
    rows = (await db.execute(
        select(Job_Merge, Applicant_Profile.email)
        .outerjoin(Applicant_Profile, Applicant_Profile.id == Job_Merge.admin_id)
        .where(Job_Merge.restored_at.is_(None))
        .order_by(Job_Merge.created_at.desc(), Job_Merge.id)
        .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE)
    )).all()
    jobs = await _jobs(db, {job for merge, _ in rows for job in (merge.kept_id, merge.dropped_id)})
    return [
        MergeEntry(id=merge.id, kept=jobs[merge.kept_id], dropped=jobs[merge.dropped_id], admin_email=email,
                   created_at=merge.created_at)
        for merge, email in rows
    ]
