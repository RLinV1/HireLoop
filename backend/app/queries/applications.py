"""
job_applications' queries, behind routers/applications.py: when an applicant
marked a job as applied and with which sent resume (KAN-267), and marking
it; saving a job and taking it back out (KAN-261). Auto apply's queue reads
and writes the same rows (auto_apply/queries.py).
"""

import datetime
import re
import uuid
from typing import Any, NamedTuple
from urllib.parse import parse_qs, urlsplit

from sqlalchemy import Text, and_, case, cast, delete, func, not_, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import undefer

from app.auto_apply.hosts import SYSTEM_HOSTS
from app.models.applications import Job_Application
from app.models.dto import BEFORE_APPLIED, application_stage, job_post_status
from app.models.jobs import Job_Post
from app.models.sent_resume import Sent_Resume
from app.queries.jobs.filters import LISTED, OPEN
from app.queries.notifications import clear_auto_apply
from app.services.added_logos import added_logo
from app.services.autofill import named_form_links
from app.services.job_links import page_path, posting_name, same_page
from app.services.postings import ADDED, tracked_by, typed_text

# mark_applied's default: leave the application's sent resume as it is.
KEEP: Any = object()


class AppliedMark(NamedTuple):
    applied_at: datetime.datetime | None
    sent_resume_id: uuid.UUID | None


async def fetch_applied_at(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID
) -> datetime.datetime | None:
    '''when this applicant marked this job as applied, or None. A job only
    queued for auto apply has no applied_at, so it reads None too'''
    return await db.scalar(
        select(Job_Application.applied_at).where(
            Job_Application.applicant_id == applicant_id,
            Job_Application.job_id == job_id,
        )
    )


async def fetch_applied(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID) -> AppliedMark:
    '''when this applicant marked this job as applied and the sent resume it
    names; both None with no application. A job moved back to a stage before
    applied keeps its date in the row but reads None here, as one never
    applied does'''
    row = (await db.execute(
        select(
            case((Job_Application.stage.in_(BEFORE_APPLIED), None), else_=Job_Application.applied_at),
            Job_Application.sent_resume_id,
        ).where(
            Job_Application.applicant_id == applicant_id,
            Job_Application.job_id == job_id,
        )
    )).first()
    return AppliedMark(*row) if row else AppliedMark(None, None)


async def sent_to_job(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, sent_resume_id: uuid.UUID
) -> bool:
    '''whether the sent resume is this applicant's and was sent to this job
    posting: the only one its application may name. The foreign key backs
    the first half; the posting is checked here'''
    return await db.scalar(select(Sent_Resume.id).where(
        Sent_Resume.id == sent_resume_id,
        Sent_Resume.applicant_id == applicant_id,
        Sent_Resume.job_posting_id == job_id,
    )) is not None


async def mark_applied(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, sent_resume_id: Any = KEEP
) -> datetime.datetime | None:
    '''
    marks this job as applied and answers when, or None for a job that isn't
    in the feed, and isn't a scraped posting this applicant already has an
    application on (`postings.tracked_by`): one they added from its form
    (KAN-515), whose tracked tab's submit marks it, or one the feed closed
    since (KAN-544). Another student's added job is a 404, as it is to read.
    With `sent_resume_id` (checked by `sent_to_job` first), the application
    names that sent resume, or none for None; the default leaves what it
    names as it is
    '''
    listed = await db.scalar(
        select(Job_Post.id).where(Job_Post.id == job_id, or_(LISTED, tracked_by(applicant_id)))
    )
    if listed is None:
        return None
    # A job queued, skipped or left to the applicant by auto apply becomes
    # applied, dated now: a date it holds from before is no submit's (an
    # insert that took the column's now() default). One already applied
    # keeps its first date (coalesce), so a second click, or two tabs at
    # once, never moves the day; only the resume it names can change. One
    # past applied (interviewing, offer, rejected; KAN-413) keeps its stage
    # and date: "Did You Apply?" on its page names the resume, and must not
    # move the application back.
    link = {} if sent_resume_id is KEEP else {"sent_resume_id": sent_resume_id}
    await db.execute(
        insert(Job_Application)
        .values(applicant_id=applicant_id, job_id=job_id, stage=application_stage.applied,
                applied_at=func.now(), **link)
        .on_conflict_do_update(
            index_elements=["applicant_id", "job_id"],
            set_={
                # Named as the stages before applied, which every database
                # has (dto.BEFORE_APPLIED says why)
                "stage": case(
                    (Job_Application.stage.in_(BEFORE_APPLIED), application_stage.applied),
                    else_=Job_Application.stage,
                ),
                "applied_at": case(
                    (Job_Application.stage.in_(BEFORE_APPLIED), func.now()),
                    else_=func.coalesce(Job_Application.applied_at, func.now()),
                ),
                **link,
            },
        )
    )
    await clear_auto_apply(db, applicant_id, job_id)
    await db.commit()
    return await fetch_applied_at(db, applicant_id, job_id)


async def application_stage_of(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID
) -> application_stage | None:
    '''this applicant's stage for this job, or None when they have no application for it'''
    return await db.scalar(select(Job_Application.stage).where(
        Job_Application.applicant_id == applicant_id,
        Job_Application.job_id == job_id,
    ))


async def keep_saved(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID) -> None:
    '''
    puts this job on the applicant's Tracker as saved, unless it
    already has an application (queued, applied...), which keeps its stage:
    saving never moves one back. Checks nothing and never commits: the
    caller has checked the job is listed and owns the transaction (the Save
    button, a Tailor run, KAN-217)
    '''
    # applied_at NULL in place of the column's now() default, as a queued
    # insert writes it: nobody applied to a saved job
    await db.execute(
        insert(Job_Application)
        .values(
            applicant_id=applicant_id,
            job_id=job_id,
            stage=application_stage.saved,
            applied_at=None,
        )
        .on_conflict_do_nothing(index_elements=["applicant_id", "job_id"])
    )


async def saved_postings(db: AsyncSession, applicant_id: uuid.UUID) -> list[tuple[Job_Post, str, str | None]]:
    rows = await db.execute(
        select(
            Job_Post,
            typed_text(Job_Post.title, Job_Application.title),
            typed_text(Job_Post.company_name, Job_Application.company_name),
        )
        .join(Job_Application, Job_Application.job_id == Job_Post.id)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.stage == application_stage.saved)
        .options(undefer(Job_Post.keywords), undefer(Job_Post.keywords_hash))
        .order_by(Job_Application.created_at.desc(), Job_Post.id)
    )
    return [(row[0], row[1], row[2]) for row in rows]


async def save_job(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID
) -> application_stage | None:
    '''
    keeps this job as saved and answers its stage, or None for a job that
    isn't in the feed. A job that already has an application (queued,
    applied...) keeps it and answers that stage: saving never moves one back
    '''
    listed = await db.scalar(select(Job_Post.id).where(Job_Post.id == job_id, LISTED))
    if listed is None:
        return None
    await keep_saved(db, applicant_id, job_id)
    await db.commit()
    return await db.scalar(
        select(Job_Application.stage).where(
            Job_Application.applicant_id == applicant_id,
            Job_Application.job_id == job_id,
        )
    )


async def start_job(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID
) -> application_stage | None:
    listed = await db.scalar(
        select(Job_Post.id).where(Job_Post.id == job_id, or_(LISTED, and_(ADDED, tracked_by(applicant_id)))))
    if listed is None:
        return None
    await db.execute(
        insert(Job_Application)
        .values(
            applicant_id=applicant_id,
            job_id=job_id,
            stage=application_stage.in_progress,
            applied_at=None,
        )
        .on_conflict_do_update(
            index_elements=["applicant_id", "job_id"],
            set_={"stage": application_stage.in_progress},
            where=Job_Application.stage == application_stage.saved,
        )
    )
    await db.commit()
    return await application_stage_of(db, applicant_id, job_id)


async def unsave_job(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID
) -> application_stage | None:
    '''
    takes this job out of saved or in progress and answers None, or answers
    the stage it has instead when it is past both: a queued or applied job
    is a record, not a bookmark, so this never deletes it. A job never saved
    is None too
    '''
    removed = await db.scalar(
        delete(Job_Application)
        .where(
            Job_Application.applicant_id == applicant_id,
            Job_Application.job_id == job_id,
            Job_Application.stage.in_((application_stage.saved, application_stage.in_progress)),
        )
        .returning(Job_Application.job_id)
    )
    if removed is not None:
        await db.commit()
        return None
    return await db.scalar(
        select(Job_Application.stage).where(
            Job_Application.applicant_id == applicant_id,
            Job_Application.job_id == job_id,
        )
    )


_FORM_PAGE = r"^(jobs\.ashbyhq\.com/.+)/application$|^(jobs\.(?:eu\.)?lever\.co/.+)/apply$"


def _bare_link(link):
    """a link without its scheme, www., query, fragment or trailing slash, in lower case, and on Ashby and
    Lever without the form page's own /application or /apply: the part that names the posting (KAN-542). bare_link is the same rule in Python, for the feed import"""
    no_scheme = func.regexp_replace(link, r"^[a-z][a-z0-9+.-]*://(www\.)?", "", "i")
    page = func.lower(func.rtrim(func.split_part(func.split_part(no_scheme, "#", 1), "?", 1), "/"))
    return func.regexp_replace(page, _FORM_PAGE, r"\1\2")


def bare_link(url: str) -> str:
    """_bare_link's rule in Python: the feed import compares a few added jobs with the whole feed"""
    no_scheme = re.sub(r"^[a-z][a-z0-9+.-]*://(www\.)?", "", url, flags=re.IGNORECASE)
    page = no_scheme.split("#", 1)[0].split("?", 1)[0].rstrip("/").lower()
    return re.sub(_FORM_PAGE, r"\1\2", page)


def greenhouse_job(url: str | None) -> str | None:
    '''
    the Greenhouse job id a link names, whatever its form, or None: the hosted
    form on either host (boards. or job-boards.greenhouse.io/<board>/jobs/<id>),
    the embedded one (embed/job_app?for=<board>&token=<id>), or a company page
    that shows the posting (?gh_jid=<id>). Greenhouse's job ids are unique
    across boards, so the id alone names the job (the Fill engine's jobOf)
    '''
    if not url:
        return None
    try:
        parts = urlsplit(url)
        host = (parts.hostname or "").lower()
    except ValueError:
        return None
    query = parse_qs(parts.query)
    if host == "greenhouse.io" or host.endswith(".greenhouse.io"):
        if m := re.match(r"/[\w-]+/jobs/(\d+)(?:/|$)", parts.path):
            return m[1]
        if parts.path.startswith("/embed/job_app"):
            token = query.get("token", [""])[0]
            return token if token.isdigit() else None
    gh_jid = query.get("gh_jid", [""])[0]
    return gh_jid if gh_jid.isdigit() else None


def eightfold_job(url: str | None) -> str | None:
    '''
    the Eightfold job a link names, as its host and id ("acme.eightfold.ai/996478597866"),
    or None: the posting (/careers/job/<id>), or the form and the listing page
    (/careers/apply?pid=<id>, /careers?pid=<id>). Ids are unique only within
    one host, so the host is part of the name
    '''
    if not url:
        return None
    try:
        parts = urlsplit(url)
        host = (parts.hostname or "").lower().removeprefix("www.")
    except ValueError:
        return None
    if not any(host == known or host.endswith(f".{known}") for known in SYSTEM_HOSTS["eightfold"]):
        return None
    if m := re.match(r"/careers/job/(\d+)(?:[/-]|$)", parts.path):
        return f"{host}/{m[1]}"
    pid = parse_qs(parts.query).get("pid", [""])[0]
    return f"{host}/{pid}" if re.match(r"/careers(?:/|$)", parts.path) and pid.isdigit() else None


_WORKDAY_JOB = re.compile(
    r"/(?:[a-z]{2}(?:-[a-z]{2})?/)?(?P<site>[^/]+(?:/[^/]+)*?)/(?:job|details)/(?:[^/]+/)?[^/]*_(?P<id>[^/_]+)"
    r"(?:/apply(?:/.*)?)?/?",
    re.IGNORECASE,
)


def workday_job(url: str | None) -> str | None:
    if not url:
        return None
    try:
        parts = urlsplit(url)
        host = (parts.hostname or "").lower()
    except ValueError:
        return None
    if not any(host.endswith(f".{known}") for known in SYSTEM_HOSTS["workday"]):
        return None
    m = _WORKDAY_JOB.fullmatch(parts.path)
    return f"{host}/{m['site'].lower()}/{m['id']}" if m else None


def hiring_system_job(url: str | None) -> str | None:
    '''the job a link names by its hiring system's own id, whatever the link's form, or None'''
    return greenhouse_job(url) or eightfold_job(url) or workday_job(url) or posting_name(url)


async def same_job_where(db: AsyncSession, url: str, where) -> uuid.UUID | None:
    '''
    the posting in `where` whose apply link or form names the same job as
    `url` (hiring_system_job), or, for a link that holds no job id, is the
    same page (same_page); None otherwise
    '''
    job = hiring_system_job(url)
    path = page_path(url)
    if job is None and path.count("/") < 2:
        return None
    # The id appears in every form of the link; the LIKE narrows to a few rows, hiring_system_job decides.

    def near(link):
        if job is None:
            return link.icontains(path, autoescape=True)
        host = job.partition("/")[0] if "/" in job else ""
        return and_(link.icontains(host, autoescape=True), link.icontains(job.rpartition("/")[2], autoescape=True))

    def is_it(link: str | None) -> bool:
        return hiring_system_job(link) == job if job else same_page(link, url)

    rows = (await db.execute(
        select(Job_Post.id, Job_Post.apply_url, Job_Post.form_url)
        .where(or_(near(Job_Post.apply_url), near(Job_Post.form_url)), where)
        .order_by(Job_Post.id)
    )).all()
    return next((row.id for row in rows if is_it(row.apply_url) or (row.form_url and is_it(row.form_url))), None)


async def _job_by_link(db: AsyncSession, url: str, where) -> uuid.UUID | None:
    '''the posting in `where` whose apply link is the page at `url`, by listed_job_by_link's rules'''
    exact = await db.scalar(select(Job_Post.id).where(Job_Post.apply_url == url, where))
    if exact is not None:
        return exact
    same = await same_job_where(db, url, where)
    if same is not None:
        return same
    named = await db.scalar(
        select(Job_Post.id).where(Job_Post.form_url.in_(named_form_links(url)), where).order_by(Job_Post.id).limit(1)
    )
    if named is not None:
        return named
    if eightfold_job(url) is not None:
        return None
    # Many postings carry their id only in the query (36 Waymo jobs share careers.withwaymo.com/jobs): the bare
    # link names one of them only when it is the only one, else the wrong job would be saved, or marked applied.
    bare = (await db.scalars(
        select(Job_Post.id).where(_bare_link(Job_Post.apply_url) == _bare_link(url), where).limit(2)
    )).all()
    return bare[0] if len(bare) == 1 else None


async def applied_to_page(db: AsyncSession, applicant_id: uuid.UUID, url: str):
    mine = (Job_Application.applicant_id == applicant_id, Job_Application.stage.not_in(BEFORE_APPLIED))
    where = Job_Post.id.in_(select(Job_Application.job_id).where(*mine))
    job_id = (
        await db.scalar(select(Job_Post.id).where(Job_Post.apply_url == url, where).limit(1))
        or await same_job_where(db, url, where)
        or await kept_job_by_link(db, url, where)
    )
    if job_id is None:
        return None
    return (await db.execute(
        select(Job_Application.job_id, Job_Application.stage, Job_Application.applied_at)
        .where(*mine, Job_Application.job_id == job_id)
    )).one()


async def listed_job_by_link(db: AsyncSession, url: str) -> uuid.UUID | None:
    '''
    the feed's job whose apply link is the page at `url` (the toolbar popup's
    Save to HireLoop, KAN-401; the panel's Track on HireLoop, KAN-424), the same
    link first, else the same Greenhouse, Eightfold or Workday job in any link form (KAN-526), else
    the form the posting's own job list names (form_url), else
    the same page without its scheme, www., query, fragment or trailing slash, in any
    case (KAN-542), but only when exactly one listed job has it; None otherwise
    '''
    return await _job_by_link(db, url, LISTED) or await kept_job_by_link(db, url, LISTED)


async def kept_job_by_link(db: AsyncSession, url: str, where) -> uuid.UUID | None:
    merged = Job_Post.merged_into.is_not(None)
    job_id = await db.scalar(select(Job_Post.id).where(Job_Post.apply_url == url, merged)) or await same_job_where(
        db, url, merged)
    if job_id is None:
        return None
    while into := await db.scalar(select(Job_Post.merged_into).where(Job_Post.id == job_id)):
        job_id = into
    return await db.scalar(select(Job_Post.id).where(Job_Post.id == job_id, where))


# A scraped job no feed lists now: one a student added (KAN-515), or one the feed closed or paused
_NOT_LISTED = and_(Job_Post.company_id.is_(None), not_(LISTED))


async def job_with_link(db: AsyncSession, url: str) -> tuple[uuid.UUID, bool] | None:
    '''
    the scraped job no feed lists whose apply link is the page at `url`, by
    listed_job_by_link's rules: a job a student added from that form
    (KAN-515), or one the feed import closed. With whether it is open (OPEN).
    None when there is none
    '''
    job_id = await kept_job_by_link(db, url, _NOT_LISTED) or await _job_by_link(db, url, _NOT_LISTED)
    if job_id is None:
        return None
    return job_id, bool(await db.scalar(select(OPEN.label("open")).where(Job_Post.id == job_id)))


async def add_job(db: AsyncSession, url: str, company: str, title: str) -> uuid.UUID | None:
    '''
    keeps the job a student added from its form (KAN-515) and answers its id:
    a new row marked added_by_student. Never touches a job that already has
    the link: a closed scraped job stays closed, with the feed's company and
    title, so no student can reopen or rewrite it for everyone (the router
    refuses that form, or tracks it as it is). None when the link is a
    company's own posting. Its logo sources come from a posting of the same
    company in the catalog, else the employer's own site
    (services/added_logos.py), so its card shows a logo, not initials.
    Flushes; the caller commits
    '''
    domain, logo = await added_logo(db, url, company)
    job_id = await db.scalar(
        insert(Job_Post).values(
            apply_url=url, company_name=company, title=title,
            status=job_post_status.published, added_by_student=True,
            company_domain=domain, company_logo_url=logo,
        )
        .on_conflict_do_nothing(index_elements=["apply_url"])
        .returning(Job_Post.id)
    )
    # Another student's add of the same form at once: theirs is the job.
    return job_id or await db.scalar(
        select(Job_Post.id).where(Job_Post.apply_url == url, Job_Post.company_id.is_(None)))


def _own_description(job_id: uuid.UUID, description: str | None):
    return (
        select(cast(description, Text))
        .where(Job_Post.id == job_id, Job_Post.description.is_(None))
        .scalar_subquery()
    )


async def _keep_added(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, company: str, title: str,
    description: str | None, stage: application_stage, moves: tuple[application_stage, ...],
) -> application_stage:
    new = insert(Job_Application).values(
        applicant_id=applicant_id, job_id=job_id, stage=stage, applied_at=None,
        company_name=company, title=title, description=_own_description(job_id, description))
    await db.execute(new.on_conflict_do_update(
        index_elements=["applicant_id", "job_id"],
        set_={
            "stage": case((Job_Application.stage.in_(moves), stage), else_=Job_Application.stage),
            "description": func.coalesce(new.excluded.description, Job_Application.description),
        },
    ))
    await db.commit()
    return await application_stage_of(db, applicant_id, job_id)


async def hold_for_writing(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, company: str, title: str,
    description: str | None = None,
) -> application_stage:
    '''
    gives this applicant's application for this job the needs_you stage, as
    Write with Claude on a form they opened themselves does (KAN-470): a new
    one, or a saved, in progress or queued one, so a batch never opens it. One
    past the form (applied, skipped...) keeps its stage. A new one keeps the
    company and title given, which this student sees on an added job
    (postings.typed_text, KAN-542). Answers the stage; commits
    '''
    return await _keep_added(
        db, applicant_id, job_id, company, title, description, application_stage.needs_you,
        (application_stage.saved, application_stage.in_progress, application_stage.queued))


async def track(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, company: str, title: str,
    started: bool = False, description: str | None = None,
) -> application_stage:
    '''
    puts this job on this applicant's Applications Tracker for Apply
    (`track_only`, KAN-544, KAN-545): a new application at saved, with the
    company and title given (as hold_for_writing keeps them); one they have
    keeps its stage, as save_job does. Apply sets the stage after. With
    `started` (Fill pressed on its form), the new application is at
    in_progress instead, and a saved one moves there; any other stage stays,
    so queued, needs_you and skipped (auto apply's) and applied or later
    never move. A `description` sent again replaces the applicant's own; none
    sent keeps it, and a posting with its own text stores none. Answers the
    stage; commits
    '''
    stage = application_stage.in_progress if started else application_stage.saved
    return await _keep_added(
        db, applicant_id, job_id, company, title, description, stage, (application_stage.saved,))
