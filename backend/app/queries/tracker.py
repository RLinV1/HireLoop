"""
The Applications Tracker's own writes (KAN-413, docs/email_tracker.md): an
application's stage set by hand, and the dated events on it, behind
routers/tracker.py. job_applications' other queries are in
applications.py (Save, Applied) and auto_apply/queries.py (the queue).
"""

import datetime
import uuid
from typing import NamedTuple

from sqlalchemy import (
    Row,
    Select,
    case,
    delete,
    exists,
    func,
    insert,
    or_,
    select,
    tuple_,
    update,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.application_events import Application_Event
from app.models.applications import Job_Application
from app.models.built_resume import Built_Resume
from app.models.dto import (
    APPLIED_STAGES,
    BEFORE_APPLIED,
    application_event_kind,
    application_event_source,
    application_event_status,
    application_stage,
)
from app.models.jobs import Job_Post
from app.models.resume import Resume
from app.models.sent_resume import Sent_Resume
from app.queries.notifications import clear_auto_apply
from app.services.postings import ADDED

# How far along each stage is. An event moves its application only forward
# (`advance`): a late "thanks for applying" must not undo an interview.
# Rejected is last, so a rejection moves any stage, and nothing but the
# student's own stage menu moves a rejected application again.
_RANK = {
    application_stage.saved: 0,
    application_stage.queued: 0,
    application_stage.needs_you: 0,
    application_stage.skipped: 0,
    application_stage.in_progress: 1,
    application_stage.applied: 2,
    application_stage.interviewing: 3,
    application_stage.offer: 4,
    application_stage.rejected: 5,
}

# The stage each kind of event means. An assessment or anything else leaves
# the stage as it is.
_STAGE_OF = {
    application_event_kind.confirmation: application_stage.applied,
    application_event_kind.interview: application_stage.interviewing,
    application_event_kind.offer: application_stage.offer,
    application_event_kind.rejection: application_stage.rejected,
}


class NewEvent(NamedTuple):
    kind: application_event_kind
    title: str
    at: datetime.datetime | None
    on_day: datetime.date | None
    note: str | None
    meeting_url: str | None
    ends_at: datetime.datetime | None = None
    sender: str | None = None
    gmail_message_id: str | None = None


async def fetch_stage(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID
) -> application_stage | None:
    '''the application's stage, or None when the applicant has none for
    this job'''
    return await db.scalar(
        select(Job_Application.stage).where(
            Job_Application.applicant_id == applicant_id,
            Job_Application.job_id == job_id,
        )
    )


async def _move(
    db: AsyncSession,
    applicant_id: uuid.UUID,
    job_id: uuid.UUID,
    stage: application_stage,
    applied_on: datetime.date | None = None,
    since: datetime.datetime | None = None,
) -> None:
    # Every stage set here is applied or later, so it is dated: `applied_on`
    # when given, else the day it was first applied, else now (a job saved,
    # then interviewing), or the day of the email that says so (`since`).
    await db.execute(
        update(Job_Application)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == job_id)
        .values(
            stage=stage,
            applied_at=applied_noon(applied_on)
            if applied_on
            else func.coalesce(Job_Application.applied_at, since or func.now()),
        )
    )


def applied_noon(day: datetime.date) -> datetime.datetime:
    '''a day the student applied on, as an instant: 12:00 UTC, which is the
    same day everywhere from UTC-11 to UTC+11, so the tracker shows the day
    given in the student's own time zone'''
    return datetime.datetime.combine(day, datetime.time(12), datetime.UTC)


async def set_stage(
    db: AsyncSession,
    applicant_id: uuid.UUID,
    job_id: uuid.UUID,
    stage: application_stage,
    applied_on: datetime.date | None = None,
) -> application_stage | None:
    '''
    the stage menu: moves the application to `stage`, any direction, and
    answers it; None when there is no application. `stage` is applied or
    later, in_progress (the board's first column takes any job back; only
    the stage changes, so the applied date, the sent resume and the events
    stay), or (Apply, KAN-544) needs_you, which only an application not
    applied yet takes: AlreadyApplied otherwise, so a record never goes
    back to needs_you. in_progress and needs_you leave applied_at as it
    is and ignore `applied_on`.
    `applied_on`, when given, becomes its applied date (the Tracker Sheet
    import, KAN-545)
    '''
    current = await fetch_stage(db, applicant_id, job_id)
    if current is None:
        return None
    if stage in APPLIED_STAGES:
        await _move(db, applicant_id, job_id, stage, applied_on)
    else:
        assert stage in (application_stage.needs_you, application_stage.in_progress)
        if stage == application_stage.needs_you and current in APPLIED_STAGES:
            raise AlreadyApplied(current)
        await db.execute(
            update(Job_Application)
            .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == job_id)
            .values(stage=stage)
        )
    if stage != application_stage.needs_you:
        await clear_auto_apply(db, applicant_id, job_id)
    await db.commit()
    return stage


async def set_notes(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, notes: str) -> bool:
    '''replaces the notes on an application; False when there is no application'''
    found = await db.scalar(
        update(Job_Application)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == job_id)
        .values(notes=notes if notes.strip() else None)
        .returning(Job_Application.job_id)
    )
    if found is None:
        return False
    await db.commit()
    return True


async def set_apply_by(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, apply_by: datetime.date | None
) -> bool:
    '''
    a saved job's Apply by (KAN-429): the student's own day to apply by, or
    None to clear it. Any stage takes one; the Calendar shows it only until
    the job is applied to. False when there is no application
    '''
    found = await db.scalar(
        update(Job_Application)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == job_id)
        .values(apply_by=apply_by)
        .returning(Job_Application.job_id)
    )
    if found is None:
        return False
    await db.commit()
    return True


async def dismiss_follow_up(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID) -> bool:
    '''settles the suggestion to follow up on an application, for good.
    False when there is no application'''
    found = await db.scalar(
        update(Job_Application)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == job_id)
        .values(follow_up_dismissed_at=func.coalesce(Job_Application.follow_up_dismissed_at, func.now()))
        .returning(Job_Application.job_id)
    )
    if found is None:
        return False
    await db.commit()
    return True


def advance(current: application_stage, kind: application_event_kind) -> application_stage | None:
    '''the stage an event of `kind` moves an application at `current` to,
    or None when it stays: only forward, never back'''
    target = _STAGE_OF.get(kind)
    if target is None or _RANK[target] <= _RANK[current]:
        return None
    return target


async def add_event(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, new: NewEvent
) -> tuple[Application_Event, application_stage] | None:
    '''
    Add Event: keeps one the student typed (accepted from the start) and
    moves the application forward when the event says so (an interview to
    interviewing). Answers the event and the application's stage after it;
    None when there is no application
    '''
    current = await fetch_stage(db, applicant_id, job_id)
    if current is None:
        return None
    event = Application_Event(
        applicant_id=applicant_id,
        job_id=job_id,
        kind=new.kind,
        status=application_event_status.accepted,
        source=application_event_source.manual,
        title=new.title,
        at=new.at,
        ends_at=new.ends_at,
        on_day=new.on_day,
        note=new.note,
        meeting_url=new.meeting_url,
        decided_at=func.now(),
    )
    db.add(event)
    stage = advance(current, new.kind)
    if stage is not None:
        await _move(db, applicant_id, job_id, stage)
    await db.commit()
    await db.refresh(event)
    return event, stage or current


class NoCursor(Exception):
    '''the event a page starts after is not the applicant's, or is gone'''


async def _page(
    db: AsyncSession, applicant_id: uuid.UUID, query: Select, limit: int, before: uuid.UUID | None
) -> list[Application_Event]:
    if before is not None:
        last = (await db.execute(
            select(Application_Event.created_at, Application_Event.id)
            .where(Application_Event.applicant_id == applicant_id, Application_Event.id == before)
        )).one_or_none()
        if last is None:
            raise NoCursor()
        query = query.where(tuple_(Application_Event.created_at, Application_Event.id) < tuple_(*last))
    return list((await db.scalars(
        query.order_by(Application_Event.created_at.desc(), Application_Event.id.desc()).limit(limit)
    )).all())


async def fetch_events(
    db: AsyncSession,
    applicant_id: uuid.UUID,
    status: application_event_status = application_event_status.accepted,
    limit: int = 50,
    before: uuid.UUID | None = None,
) -> list[Application_Event]:
    '''
    one page of the applicant's events in `status`, newest added first.
    `before` is the last event of the page above
    '''
    return await _page(db, applicant_id, select(Application_Event).where(
        Application_Event.applicant_id == applicant_id,
        Application_Event.status == status,
    ), limit, before)


class AlreadyApplied(Exception):
    '''needs_you asked for an application that is applied or
    later; its stage stays'''

    def __init__(self, stage: application_stage):
        super().__init__(stage)
        self.stage = stage


class NotProposed(Exception):
    '''the event was accepted or dismissed already'''


class NoApplication(Exception):
    '''the event names no application, or one the applicant does not have'''


async def _proposed(
    db: AsyncSession, applicant_id: uuid.UUID, event_id: uuid.UUID
) -> Application_Event | None:
    # Locked until the commit: an accept and a dismiss sent at once (or two
    # accepts naming different jobs) would otherwise both see it proposed.
    event = await db.scalar(
        select(Application_Event).where(
            Application_Event.id == event_id, Application_Event.applicant_id == applicant_id
        ).with_for_update()
    )
    if event is not None and event.status != application_event_status.proposed:
        raise NotProposed
    return event


async def accept_event(
    db: AsyncSession, applicant_id: uuid.UUID, event_id: uuid.UUID, job_id: uuid.UUID | None
) -> tuple[Application_Event, application_stage] | None:
    '''
    an update's Accept: puts a proposed event on the tracker, on `job_id`
    when given (an unmatched email's pick) else the application
    it was matched to, and moves that application forward as Add Event
    does. None when the applicant has no such event; NotProposed when it
    was decided already; NoApplication when it names no application the
    applicant has
    '''
    event = await _proposed(db, applicant_id, event_id)
    if event is None:
        return None
    target = job_id or event.job_id
    current = await fetch_stage(db, applicant_id, target) if target else None
    if current is None:
        raise NoApplication
    event.job_id = target
    event.status = application_event_status.accepted
    event.decided_at = func.now()
    # Deciding on an email reads it, as acting on one in Gmail does
    event.read_at = func.coalesce(Application_Event.read_at, func.now())
    stage = advance(current, event.kind)
    if stage is not None:
        since = event.at if event.source == application_event_source.gmail else None
        await _move(db, applicant_id, target, stage, since=since)
    await db.commit()
    await db.refresh(event)
    return event, stage or current


async def dismiss_event(db: AsyncSession, applicant_id: uuid.UUID, event_id: uuid.UUID) -> bool:
    '''an update's dismiss cross: keeps the event
    off the tracker. False when the applicant has no such event;
    NotProposed when it was decided already'''
    event = await _proposed(db, applicant_id, event_id)
    if event is None:
        return False
    event.status = application_event_status.dismissed
    event.decided_at = func.now()
    event.read_at = func.coalesce(Application_Event.read_at, func.now())
    await db.commit()
    return True


async def mark_read(
    db: AsyncSession, applicant_id: uuid.UUID, event_ids: list[uuid.UUID], read: bool
) -> bool:
    '''
    the Inbox's Mark as Read and Mark as Unread (KAN-427), on every email
    named, all or none: False, with nothing written, when any id is not one
    of the applicant's emails. Read keeps the first time it was read (an
    email read again stays read since then); unread clears it
    '''
    ids = set(event_ids)
    marked = await db.scalars(
        update(Application_Event)
        .where(
            Application_Event.id.in_(ids),
            Application_Event.applicant_id == applicant_id,
            Application_Event.source == application_event_source.gmail,
        )
        .values(read_at=func.coalesce(Application_Event.read_at, func.now()) if read else None)
        .returning(Application_Event.id)
    )
    if len(set(marked.all())) != len(ids):
        await db.rollback()
        return False
    await db.commit()
    return True


async def set_offer(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, offer: dict | None) -> bool:
    '''replaces what the applicant typed about an offer; False when there is
    no application'''
    found = await db.scalar(
        update(Job_Application)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.job_id == job_id)
        .values(offer=offer)
        .returning(Job_Application.job_id)
    )
    if found is None:
        return False
    await db.commit()
    return True


async def delete_application(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID) -> bool:
    removed = (await db.execute(
        delete(Job_Application)
        .where(
            Job_Application.applicant_id == applicant_id,
            Job_Application.job_id == job_id,
            Job_Application.stage != application_stage.skipped,
        )
        .returning(Job_Application.job_id, Job_Application.applied_at)
    )).first()
    if removed is None:
        return False
    await clear_auto_apply(db, applicant_id, job_id)
    if removed.applied_at is not None and not await db.scalar(
        select(Job_Post.id).where(Job_Post.id == job_id, ADDED)
    ):
        await db.execute(insert(Job_Application).values(
            applicant_id=applicant_id, job_id=job_id, stage=application_stage.skipped, applied_at=None,
        ))
    await db.commit()
    return True


async def delete_event(db: AsyncSession, applicant_id: uuid.UUID, event_id: uuid.UUID) -> bool:
    '''deletes one of the events the applicant added by hand; False when they
    have no such event. One read from an email is never deleted: every email
    stays in the Inbox as a record. The application's stage stays where it
    is: the student sets it from the stage menu'''
    removed = await db.scalar(
        delete(Application_Event)
        .where(
            Application_Event.id == event_id,
            Application_Event.applicant_id == applicant_id,
            Application_Event.source == application_event_source.manual,
        )
        .returning(Application_Event.id)
    )
    if removed is None:
        return False
    await db.commit()
    return True


def _emails(applicant_id: uuid.UUID) -> tuple:
    return (
        Application_Event.applicant_id == applicant_id,
        Application_Event.source == application_event_source.gmail,
    )


async def fetch_emails(
    db: AsyncSession,
    applicant_id: uuid.UUID,
    limit: int = 50,
    before: uuid.UUID | None = None,
    job_id: uuid.UUID | None = None,
) -> list[Application_Event]:
    '''one page of the events read from the applicant's email, whatever
    their status, newest first by when each was read: the Inbox (an email
    stays a record after it is accepted or left off the tracker). `job_id`
    keeps one application's'''
    query = select(Application_Event).where(*_emails(applicant_id))
    if job_id is not None:
        query = query.where(Application_Event.job_id == job_id)
    return await _page(db, applicant_id, query, limit, before)


async def count_emails(db: AsyncSession, applicant_id: uuid.UUID) -> tuple[int, int]:
    '''how many emails there are, and how many are unread'''
    total, read = (await db.execute(
        select(func.count(), func.count(Application_Event.read_at)).where(*_emails(applicant_id))
    )).one()
    return total, total - read


def needs_review(current: application_stage | None, kind: application_event_kind) -> bool:
    '''
    whether an email waits for the student. Only one that would move its
    application (an interview, an offer, a rejection that `advance` takes
    forward) or that matched no application (current is None) asks; the
    rest (an assessment, an update, or a move the
    application is already past) are filed onto their application at once.
    Decided 2026-10-27 (docs/email_tracker.md, open question 2): asking
    about every email was busywork
    '''
    return current is None or advance(current, kind) is not None


async def file_email(
    db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID | None, new: NewEvent
) -> Application_Event:
    '''
    keeps one email the email tracker read: filed onto its application
    (accepted) when `needs_review` says no, else proposed for the Inbox.
    Filing never moves a stage, since only an email that would move one
    asks. services/gmail_reading.py is its caller
    '''
    current = await fetch_stage(db, applicant_id, job_id) if job_id else None
    asks = needs_review(current, new.kind)
    event = Application_Event(
        applicant_id=applicant_id,
        job_id=job_id if current is not None else None,
        kind=new.kind,
        status=application_event_status.proposed if asks else application_event_status.accepted,
        source=application_event_source.gmail,
        title=new.title,
        at=new.at,
        on_day=new.on_day,
        note=new.note,
        meeting_url=new.meeting_url,
        sender=new.sender,
        gmail_message_id=new.gmail_message_id,
        decided_at=None if asks else func.now(),
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return event


async def fetch_resume_replies(db: AsyncSession, applicant_id: uuid.UUID) -> list[Row]:
    interviewed = or_(
        Job_Application.stage.in_((application_stage.interviewing, application_stage.offer)),
        (Job_Application.stage == application_stage.rejected) & exists().where(
            Application_Event.applicant_id == Job_Application.applicant_id,
            Application_Event.job_id == Job_Application.job_id,
            Application_Event.status == application_event_status.accepted,
            Application_Event.kind.in_((application_event_kind.interview, application_event_kind.assessment)),
        ),
    )
    tailored = Built_Resume.job_posting_id.is_not(None)
    applied = (
        select(
            case(
                (Sent_Resume.id.is_(None), "none"),
                (tailored, "tailored"),
                (func.coalesce(Built_Resume.id, Resume.id).is_not(None), "resume"),
                (Sent_Resume.storage_path.like("%/sent/%"), "resume"),
                else_="deleted",
            ).label("kind"),
            case((tailored, None), else_=func.coalesce(Built_Resume.id, Resume.id)).label("resume_id"),
            case(
                (tailored, None),
                else_=func.coalesce(Built_Resume.name, Resume.original_filename, Sent_Resume.name),
            ).label("name"),
            or_(Job_Application.stage == application_stage.rejected, interviewed).label("replied"),
            interviewed.label("interviewed"),
        )
        .select_from(Job_Application)
        .outerjoin(Sent_Resume, Sent_Resume.id == Job_Application.sent_resume_id)
        .outerjoin(Built_Resume, Built_Resume.id == Sent_Resume.built_resume_id)
        .outerjoin(Resume, Resume.id == Sent_Resume.uploaded_resume_id)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.stage.not_in(BEFORE_APPLIED))
        .subquery()
    )
    applications = func.count()
    return list(await db.execute(
        select(
            applied.c.kind,
            applied.c.name,
            applications.label("applications"),
            func.count().filter(applied.c.replied).label("replies"),
            func.count().filter(applied.c.interviewed).label("interviews"),
        )
        .group_by(applied.c.kind, applied.c.resume_id, applied.c.name)
        .order_by(applications.desc(), applied.c.kind, applied.c.name)
    ))
