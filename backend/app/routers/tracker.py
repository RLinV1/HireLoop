"""
The Applications Tracker's own writes (KAN-413, docs/email_tracker.md,
build step 1): an application's stage set by hand, and the dated events on
it. The tracker's read of the applications themselves is auto apply's list,
GET /applicants/{id}/applications (routers/auto_apply.py).

PUT    /applicants/{id}/applications/{job_id}/stage  {"stage": "interviewing"}
       The stage menu: in_progress, applied, interviewing, offer or
       rejected, any direction (a saved or queued job can go straight to one). Answers
       StageSet. An application with no applied date gets today's.
       Optional "applied_on": "2026-10-17" sets the applied date to that
       day instead, also over a date set already (the Tracker Sheet
       import, KAN-545); it is kept as 12:00 UTC, the same day in every
       time zone from UTC-11 to UTC+11. 404 with no application. Apply
       (KAN-544) also sets needs_you (a Handoff, a missing fact or a
       held application) on an application that is not applied: its
       applied date stays empty. 409 when it is applied or later; the
       stage stays. "in_progress" moves any job back to the board's first
       column (the extension sets it too when a form is started): only the
       stage changes, so the applied date, sent resume and events stay,
       though GET /jobs/{id}/applied reads no date until it is applied
       again. saved, skipped and queued are 422 (queued is the batch apply
       queue: the extension would fill the application).
PUT    /applicants/{id}/applications/{job_id}/offer  (schemas/applications.py, OfferDetails)
       What the applicant typed about an offer, whole; nothing typed clears
       it: 204. 404 with no application.
PUT    /applicants/{id}/tracker/stages  {"changes": [{"job_id", "stage"}]}
       The stage menu on many rows at once, 200 at most, each as the route
       above moves one. Answers {"failed": [job ids]}: the rows with no
       application, or already applied for needs_you. The others move.
POST   /applicants/{id}/tracker/delete  {"job_ids": [...]}
       The Tracker's Delete on many rows, 200 at most: 204. A row already
       gone is fine.
DELETE /applicants/{id}/applications/{job_id}/record
       The Tracker's Delete: takes the application off the Tracker at any
       stage, with its events, sent answers and drafted answers (they
       cascade): 204. The sent resume stays in Documents. A job already
       applied to is left as skipped, so no match or batch offers it again
       and the student never applies twice; one they added themselves is
       forgotten, since only listed jobs are offered. 404 with no application, or one
       that is only skipped.
PUT    /applicants/{id}/applications/{job_id}/apply-by  {"apply_by": "2026-11-10"}
       A saved job's Apply by (KAN-429), the student's own day to apply by,
       or null to clear it: 204. 404 with no application.
PUT    /applicants/{id}/applications/{job_id}/notes  {"notes": "..."}
       The applicant's own notes on an application, at most 5,000 characters;
       empty clears them: 204. 404 with no application.
POST   /applicants/{id}/applications/{job_id}/follow-up/dismiss
       The suggestion to follow up on a quiet application is settled and
       not made again: 204. 404 with no application.
GET    /applicants/{id}/events?status=accepted
       The applicant's events in one status, as EventResponses. accepted
       (the default): the events on the tracker, newest added first; the
       timeline, the Calendar and the Dashboard read them, joined to the
       applications by job_id. proposed: Email Updates, newest first,
       with job_id null for one that matched no application (Couldn't
       Match).
POST   /applicants/{id}/applications/{job_id}/events  EventCreate
       Add Event: 201 with EventAdded, the event and the stage after it;
       `ends_at`, after `at`, gives a timed event its end (KAN-429). An
       interview, offer or rejection moves the application forward (an
       interview takes applied to interviewing), never back. 404 with no
       application; 422 without exactly one of `at` (a time with its zone)
       and `on_day` (a date).
DELETE /applicants/{id}/events/{event_id}
       204; the stage stays. 404 for an event not the applicant's.
       50 at a time (?limit=, 100 at most); ?before= takes the id of the
       last event read and answers the page after it, 404 once it is gone.
GET    /applicants/{id}/emails
       The Inbox: every event read from email, whatever its status (an
       accepted or left-off one stays a record), newest first by when it
       was read, as EventResponses. Proposed ones need review
       (queries/tracker.py, needs_review).
       Paged as the events are; ?job_id= keeps one application's.
GET    /applicants/{id}/emails/count  {"total", "unread"}
PUT    /applicants/{id}/emails/read  {"ids": [...], "read": true}
       The Inbox's Mark as Read and Mark as Unread (KAN-427), all or none:
       204. Read keeps the time it was first read; unread clears it. 404
       when any id is not one of the applicant's emails. Opening an email
       sends it with that one id.
POST   /applicants/{id}/events/{event_id}/accept  {"job_id": null}
       An update's Accept: the proposed event goes on the tracker, on
       `job_id` when the body names one (an email that matched none), else
       on the application it matched, which it moves forward as Add Event
       does. Answers EventAdded. 404 for an event not the applicant's; 409
       when it was accepted or dismissed already; 422 when it names no
       application the applicant has.
POST   /applicants/{id}/events/{event_id}/dismiss
       The dismiss cross: 204, and it stays off the
       tracker. 404 for an event not the applicant's; 409 when decided
       already.

Applicant accounts only, and only their own id (owned_applicant).
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import owned_applicant
from app.models.dto import (
    application_event_kind,
    application_event_status,
    application_stage,
)
from app.queries.tracker import (
    AlreadyApplied,
    NewEvent,
    NoApplication,
    NoCursor,
    NotProposed,
    accept_event,
    add_event,
    count_emails,
    delete_application,
    delete_event,
    dismiss_event,
    dismiss_follow_up,
    fetch_emails,
    fetch_events,
    fetch_resume_replies,
    mark_read,
    set_apply_by,
    set_notes,
    set_offer,
    set_stage,
)
from app.schemas.applications import OfferDetails
from app.schemas.tracker import (
    ApplyByChange,
    EmailCounts,
    EmailsRead,
    EventAccept,
    EventAdded,
    EventCreate,
    EventResponse,
    NotesChange,
    ResumeReplies,
    ResumeReplyRow,
    RowsDelete,
    RowsFailed,
    StageChange,
    StageChanges,
    StageSet,
)

router = APIRouter(prefix="/applicants/{applicant_id}", tags=["tracker"])

NO_APPLICATION = "You have no application for that job."
ALREADY_APPLIED = "You already applied to that job."


@router.put("/applications/{job_id}/stage", response_model=StageSet)
async def put_stage(
    job_id: uuid.UUID,
    body: StageChange,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> StageSet:
    """Moves one application to the stage the student picked."""
    try:
        stage = await set_stage(db, applicant_id, job_id, application_stage(body.stage), body.applied_on)
    except AlreadyApplied:
        raise HTTPException(status.HTTP_409_CONFLICT, ALREADY_APPLIED)
    if stage is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    return StageSet(job_id=job_id, stage=stage)


@router.put("/applications/{job_id}/offer", status_code=status.HTTP_204_NO_CONTENT)
async def put_offer(
    job_id: uuid.UUID,
    body: OfferDetails,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    """Replaces what the applicant typed about an offer."""
    typed = body.model_dump(mode="json", exclude_none=True)
    offer = typed if set(typed) - {"pay_per"} else None
    if not await set_offer(db, applicant_id, job_id, offer):
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/tracker/stages", response_model=RowsFailed)
async def put_stages(
    body: StageChanges,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> RowsFailed:
    failed = []
    for row in body.changes:
        try:
            moved = await set_stage(db, applicant_id, row.job_id, application_stage(row.stage), row.applied_on)
        except AlreadyApplied:
            moved = None
        if moved is None:
            failed.append(row.job_id)
    return RowsFailed(failed=failed)


@router.post("/tracker/delete", status_code=status.HTTP_204_NO_CONTENT)
async def remove_applications(
    body: RowsDelete,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    for job_id in body.job_ids:
        await delete_application(db, applicant_id, job_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/applications/{job_id}/record", status_code=status.HTTP_204_NO_CONTENT)
async def remove_application(
    job_id: uuid.UUID,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    if not await delete_application(db, applicant_id, job_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/applications/{job_id}/notes", status_code=status.HTTP_204_NO_CONTENT)
async def put_notes(
    job_id: uuid.UUID,
    body: NotesChange,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    """Replaces the notes on an application."""
    if not await set_notes(db, applicant_id, job_id, body.notes):
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/applications/{job_id}/apply-by", status_code=status.HTTP_204_NO_CONTENT)
async def put_apply_by(
    job_id: uuid.UUID,
    body: ApplyByChange,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    """Sets or clears a saved job's Apply by."""
    if not await set_apply_by(db, applicant_id, job_id, body.apply_by):
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/applications/{job_id}/follow-up/dismiss", status_code=status.HTTP_204_NO_CONTENT)
async def post_follow_up_dismiss(
    job_id: uuid.UUID,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    """Settles the suggestion to follow up on one application."""
    if not await dismiss_follow_up(db, applicant_id, job_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


NO_CURSOR = "That page starts after an event that is gone. Load the list again."

Limit = Annotated[int, Query(ge=1, le=100)]
Before = Annotated[uuid.UUID | None, Query()]


@router.get("/events", response_model=list[EventResponse])
async def list_events(
    event_status: application_event_status = Query(application_event_status.accepted, alias="status"),
    limit: Limit = 50,
    before: Before = None,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> list[EventResponse]:
    """One page of the applicant's events in one status, newest added first."""
    try:
        events = await fetch_events(db, applicant_id, event_status, limit, before)
    except NoCursor as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_CURSOR) from exc
    return [EventResponse.model_validate(e, from_attributes=True) for e in events]


@router.get("/emails", response_model=list[EventResponse])
async def list_emails(
    limit: Limit = 50,
    before: Before = None,
    job_id: uuid.UUID | None = None,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> list[EventResponse]:
    """One page of the applicant's emails, newest first."""
    try:
        emails = await fetch_emails(db, applicant_id, limit, before, job_id)
    except NoCursor as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_CURSOR) from exc
    return [EventResponse.model_validate(e, from_attributes=True) for e in emails]


@router.get("/emails/count", response_model=EmailCounts)
async def get_email_counts(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> EmailCounts:
    """How many emails the applicant has, and how many are unread."""
    total, unread = await count_emails(db, applicant_id)
    return EmailCounts(total=total, unread=unread)


@router.put("/emails/read", status_code=status.HTTP_204_NO_CONTENT)
async def put_emails_read(
    body: EmailsRead,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    """Marks the emails picked read or unread."""
    if not await mark_read(db, applicant_id, body.ids, body.read):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "One of those emails isn't yours or is gone.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/applications/{job_id}/events", response_model=EventAdded, status_code=status.HTTP_201_CREATED
)
async def post_event(
    job_id: uuid.UUID,
    body: EventCreate,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> EventAdded:
    """Adds an event the student typed to one application."""
    added = await add_event(db, applicant_id, job_id, NewEvent(
        kind=application_event_kind(body.kind),
        title=body.title,
        at=body.at,
        ends_at=body.ends_at,
        on_day=body.on_day,
        note=body.note,
        meeting_url=body.meeting_url,
    ))
    if added is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    event, stage = added
    return EventAdded(event=EventResponse.model_validate(event, from_attributes=True), stage=stage)


@router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_event(
    event_id: uuid.UUID,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    """Deletes one of the events the applicant added by hand."""
    if not await delete_event(db, applicant_id, event_id):
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "That event isn't yours, is gone, or came from an email.",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


DECIDED = "That update was already accepted or dismissed."


@router.post("/events/{event_id}/accept", response_model=EventAdded)
async def post_accept(
    event_id: uuid.UUID,
    body: EventAccept | None = None,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> EventAdded:
    """Puts a proposed event on the tracker."""
    try:
        accepted = await accept_event(db, applicant_id, event_id, body.job_id if body else None)
    except NotProposed as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, DECIDED) from exc
    except NoApplication as exc:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Pick one of your applications for it."
        ) from exc
    if accepted is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That update isn't yours or is gone.")
    event, stage = accepted
    return EventAdded(event=EventResponse.model_validate(event, from_attributes=True), stage=stage)


@router.post("/events/{event_id}/dismiss", status_code=status.HTTP_204_NO_CONTENT)
async def post_dismiss(
    event_id: uuid.UUID,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    """Keeps a proposed event off the tracker."""
    try:
        found = await dismiss_event(db, applicant_id, event_id)
    except NotProposed as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, DECIDED) from exc
    if not found:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That update isn't yours or is gone.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/resume-replies", response_model=ResumeReplies)
async def get_resume_replies(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> ResumeReplies:
    rows = await fetch_resume_replies(db, applicant_id)
    return ResumeReplies(rows=[ResumeReplyRow.model_validate(row) for row in rows])
