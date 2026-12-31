import uuid

from sqlalchemy import or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.duplicates import Duplicate_Report, Duplicate_Report_Job
from app.models.jobs import Job_Post
from app.models.notification import Notification
from app.queries.admin_accounts import admin_ids
from app.schemas.duplicates import JobReport
from app.services.postings import LISTED, seen_text, tracked_by

DUPLICATE_REPORT = "duplicate_report"
TITLE = "Job Reported"


class CantReport(Exception):
    pass


async def report_job(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, report: JobReport) -> None:
    others = set(report.job_ids) - {job_id}
    if report.reason == "duplicate" and not others:
        raise CantReport("Pick at least one other job.")
    if report.keep_id and report.keep_id not in {job_id, *others}:
        raise CantReport("Keep one of the jobs you picked.")
    seen = {job.id: job for job in await db.scalars(select(Job_Post).where(
        Job_Post.id.in_({job_id, *others}), or_(LISTED, tracked_by(applicant_id))))}
    if len(seen) < len(others) + 1:
        raise CantReport("One of these jobs is gone. Load the page again.")
    report_id = await db.scalar(insert(Duplicate_Report).values(
        applicant_id=applicant_id, job_id=job_id, reason=report.reason, keep_id=report.keep_id, note=report.note or None,
    ).on_conflict_do_nothing().returning(Duplicate_Report.id))
    if report_id is None:
        raise CantReport("You already reported this job. An admin will look at it.")
    if others:
        await db.execute(insert(Duplicate_Report_Job), [{"report_id": report_id, "job_id": other} for other in others])
    company, title = await seen_text(db, applicant_id, seen[job_id])
    await _tell_admins(db, title or "A job", company or "")


async def _tell_admins(db: AsyncSession, title: str, company: str) -> None:
    admins = await admin_ids(db, get_settings().admins)
    told = set(await db.scalars(select(Notification.applicant_id).where(
        Notification.applicant_id.in_(admins), Notification.type == DUPLICATE_REPORT,
        Notification.read_at.is_(None))))
    name = f"{title[:100]} at {company[:60]}" if company else title[:100]
    db.add_all(Notification(
        applicant_id=admin, type=DUPLICATE_REPORT, title=TITLE, body=f"{name} was reported.",
    ) for admin in admins if admin not in told)


async def reported_jobs(db: AsyncSession, report_id: uuid.UUID) -> set[uuid.UUID] | None:
    report = await db.scalar(select(Duplicate_Report).where(
        Duplicate_Report.id == report_id, Duplicate_Report.status == "open").with_for_update())
    if report is None:
        return None
    return {report.job_id, *await db.scalars(
        select(Duplicate_Report_Job.job_id).where(Duplicate_Report_Job.report_id == report_id))}


async def settle(db: AsyncSession, report_id: uuid.UUID, status: str) -> bool:
    return await db.scalar(update(Duplicate_Report).where(
        Duplicate_Report.id == report_id, Duplicate_Report.status == "open",
    ).values(status=status).returning(Duplicate_Report.id)) is not None
