"""
Which job postings a student can reach: the ones the Jobs page lists. One
rule for the Jobs page, Scout, Tailor, the keyword match and Apply, so a
company's draft or a closed posting is never read, matched or applied to by
a route that forgot the status check.
"""

import uuid
from dataclasses import dataclass

from sqlalchemy import and_, case, exists, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import undefer

from app.models.applications import Job_Application
from app.models.dto import job_post_status
from app.models.jobs import Job_Post

# A published scraped job, or one a student added from its form (KAN-515):
# open to the applications that hold it. Company jobs stay off the Jobs page
# until the company side ships a listing of its own.
OPEN = and_(Job_Post.company_id.is_(None), Job_Post.status == job_post_status.published)
# A published scraped job: the Jobs page's. A job a student added is theirs
# alone, so every feed, count and lookup that reads LISTED leaves it out;
# only a query of an applicant's own applications reads OPEN.
LISTED = and_(OPEN, Job_Post.added_by_student.is_(False))

# A job a student added (KAN-515, POST /jobs/added-by-link): open, on no
# feed. The feed import clears the flag when it lists the same job.
ADDED = and_(Job_Post.company_id.is_(None), Job_Post.added_by_student.is_(True))


def typed_text(posting_column, typed_column):
    """The posting's company or title as one student sees it: on an added
    job (ADDED), the text that student typed when they added it (their
    application's `typed_column`), never another student's; else the
    posting's own. Labeled as the posting's column, so to_listing reads it.
    Use it in each query that shows a student's applications."""
    return case((ADDED, func.coalesce(typed_column, posting_column)), else_=posting_column).label(posting_column.key)


SEEN_DESCRIPTION = func.coalesce(Job_Post.description, Job_Application.description).label("description")


def typed_logo(posting_column):
    """The posting's logo source (company_domain or company_logo_url) as one
    student sees it: on an added job (ADDED) whose company that student typed
    differently, none, since the posting's logo was found for the first
    adder's company (services/added_logos.py); else the posting's own. The
    caller may fill a missing logo from the link (added_logos.own_site).
    Needs own_application's join, as typed_text does."""
    differs = func.lower(func.trim(Job_Application.company_name)) != func.lower(func.trim(Job_Post.company_name))
    return case((and_(ADDED, differs), None), else_=posting_column).label(posting_column.key)


def seen_logo(job: Job_Post, company: str | None) -> tuple[str | None, str | None]:
    """typed_logo for a loaded posting: its (company_domain, company_logo_url)
    for a student who sees it under `company` (seen_text). On an added job
    under another company than the posting's, the employer's own site from
    its link, if any, never the first adder's company's logo."""
    added = getattr(job, "company_id", None) is None and getattr(job, "added_by_student", False)
    same = (company or "").strip().casefold() == (job.company_name or "").strip().casefold()
    if not added or same or not company:
        return job.company_domain, job.company_logo_url
    from app.services.added_logos import own_site

    return own_site(job.apply_url) or (None, None)


def own_application(applicant_id: uuid.UUID):
    """The ON clause that joins this applicant's own application to a
    posting (outer join it), so typed_text can read their typed text."""
    return and_(Job_Application.job_id == Job_Post.id, Job_Application.applicant_id == applicant_id)


async def seen_text(session: AsyncSession, applicant_id: uuid.UUID, job: Job_Post) -> tuple[str | None, str | None]:
    """The company and title of `job` as this applicant sees them
    (typed_text): on a job they added, what they typed, never the text of
    the student who added the same link first. Every reader of a job that a
    student may have added (postings.reachable) shows and prompts with
    these, not job.company_name and job.title."""
    if getattr(job, "company_id", None) is not None or not getattr(job, "added_by_student", False):
        return job.company_name, job.title
    row = (await session.execute(
        select(Job_Application.company_name, Job_Application.title)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == job.id)
    )).first()
    if row is None:
        return job.company_name, job.title
    return row.company_name or job.company_name, row.title or job.title


async def seen_description(session: AsyncSession, applicant_id: uuid.UUID, job: Job_Post) -> str | None:
    return job.description or await session.scalar(
        select(Job_Application.description)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == job.id)
    )


@dataclass
class AddedJob:
    """A job this applicant added, as Tailor and the ATS score read it: their
    own company, title and description, with its keywords cached on their
    application, never on the posting others share (ADR 0008)."""

    id: uuid.UUID
    company_name: str | None
    title: str
    description: str | None
    company_domain: str | None
    company_logo_url: str | None
    application: Job_Application

    @property
    def keywords(self) -> list[dict] | None:
        return self.application.keywords

    @keywords.setter
    def keywords(self, found: list[dict] | None) -> None:
        self.application.keywords = found

    @property
    def keywords_hash(self) -> str | None:
        return self.application.keywords_hash

    @keywords_hash.setter
    def keywords_hash(self, value: str | None) -> None:
        self.application.keywords_hash = value


def added_job(job: Job_Post, application: Job_Application) -> AddedJob:
    company = application.company_name or job.company_name
    domain, logo = seen_logo(job, company)
    return AddedJob(
        id=job.id, company_name=company, title=application.title or job.title,
        description=job.description or application.description,
        company_domain=domain, company_logo_url=logo, application=application)


async def for_resume(
    session: AsyncSession, posting_id: uuid.UUID, applicant_id: uuid.UUID, *, tailored: bool = False,
) -> Job_Post | AddedJob | None:
    """The job a resume is tailored to or scored against, its cached keywords
    loaded: a listed posting, or one this applicant added, as they see it.
    `tailored` also takes a posting that has closed, for the resume already
    tailored to it."""
    job = await session.scalar(
        select(Job_Post).where(Job_Post.id == posting_id)
        .options(undefer(Job_Post.keywords), undefer(Job_Post.keywords_hash)))
    if job is None or job.company_id is not None or not job.added_by_student:
        return job if tailored else await listed(session, posting_id, keywords=True)
    application = await session.scalar(
        select(Job_Application)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == posting_id)
        .options(undefer(Job_Application.description), undefer(Job_Application.keywords),
                 undefer(Job_Application.keywords_hash)))
    return added_job(job, application) if application else None


async def listed(session: AsyncSession, posting_id: uuid.UUID, *, keywords: bool = False) -> Job_Post | None:
    """The listed posting with this id, or None (unknown, draft, paused,
    closed, or a company's own). `keywords` loads the cached keywords too."""
    query = select(Job_Post).where(Job_Post.id == posting_id, LISTED)
    if keywords:
        query = query.options(undefer(Job_Post.keywords), undefer(Job_Post.keywords_hash))
    return await session.scalar(query)


def tracked_by(applicant_id: uuid.UUID):
    """A scraped posting this applicant has an application on, whatever its
    status: one a student added (ADDED), or one the feed closed or paused
    after they tracked it (KAN-544). Only the tracker and the student's own
    writes on it (applied, a Sent resume) reach it."""
    return and_(Job_Post.company_id.is_(None), exists().where(
        Job_Application.applicant_id == applicant_id, Job_Application.job_id == Job_Post.id))


async def reachable(session: AsyncSession, posting_id: uuid.UUID, applicant_id: uuid.UUID) -> Job_Post | None:
    """The posting, when it is listed or tracked by this applicant; else None."""
    return await session.scalar(
        select(Job_Post).where(Job_Post.id == posting_id, or_(LISTED, tracked_by(applicant_id))))
