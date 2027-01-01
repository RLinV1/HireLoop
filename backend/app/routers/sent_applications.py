"""
What each application sent (W11, `docs/desktop_application_auto_apply.md`):
the extension keeps the answers of the form it filled on HireLoop, so nothing
of them stays on the student's machine, and the application's page shows them
under What You Sent (Answers So Far while it is in progress).

PUT /applicants/{id}/applications/{job_id}/sent  SentApplicationBody -> 204
    Each question the form asked and the answer it showed, with `ai` on an
    answer HireLoop AI wrote, in the form's order. 404 with no application.
    A password, PIN or SSN answer never comes: the app cuts it out
    (apply.records.SECRET).
    The final copy (no `draft`), at the student's own Submit: 409 while the
    application is not applied or later (the app writes the stage first). It
    replaces a kept draft, and answers 409 only when a final copy is kept
    already, which the app reads as kept (a send it retried after HireLoop
    took it). At most `sent_application_daily_cap` a day (429), so one
    account in a loop can't fill form_questions, which keeps every
    question's words for good. It may name the `resume` the form took
    ({"kind": "uploaded"|"built", "id"}), kept as a sent resume for the job
    posting (services/sent_resumes.py, as "Did You Apply?" does) and named on
    the application, and the `cover_letter` ({"id"}), whose name and text are
    kept frozen with the answers. Both must be the student's own; one that
    is not, was deleted or whose PDF cannot be made is left out and the
    answers are kept all the same: the answer is then 200 with
    {"resume_kept", "cover_letter_kept"} (false for the one left out, null
    for one not named), in place of 204.
    A draft ("draft": true), while the application is in progress, queued or
    needs_you (409 at any other stage, so a late draft never overwrites what
    was sent), saves as the student types: it replaces the draft before it,
    an empty list clears it, and it takes no resume or cover letter (422). It
    uses its own cap, `sent_application_draft_daily_cap`, never the final
    copy's. 409 when a final copy is kept. A draft stays readable, and says
    so, when the student marks the job applied by hand, until the final
    copy replaces it. "I didn't submit this" (finish unsubmitted) turns a
    final copy back into a draft (auto_apply/queries.py, reopen_sent), so
    the real submit later keeps its own answers.
    Each question's words are kept once for every application
    (form_questions), and the answers as [question id, answer, 1 when AI
    wrote it]: on the Fill engine's 25 saved forms, 2.4 KB an application at
    the median, from 4.1 KB with the words and key names.
GET /applicants/{id}/applications/{job_id}/sent -> SentApplication
    The answers, `draft` (true while they are not the final copy) and the
    frozen `cover_letter` ({"name", "text"}) or null. 404 with none saved.

Applicant accounts only, and only their own id (owned_applicant). The
answers are the student's own and go to no model.
"""

import hashlib
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy import delete, func, select, text, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import owned_applicant
from app.models.applications import Form_Question, Job_Application, Sent_Application
from app.models.cover_letters import Cover_Letter
from app.models.dto import APPLIED_STAGES, application_stage
from app.schemas.sent_applications import (
    SentAnswer,
    SentApplication,
    SentApplicationBody,
    SentKept,
    SentLetter,
    SentResumeRef,
)
from app.services import sent_resumes
from app.services.bank import NotFound
from app.services.daily_caps import Capped, take_daily
from app.services.resume_render import TectonicUnavailable

router = APIRouter(prefix="/applicants/{applicant_id}/applications/{job_id}/sent", tags=["tracker"])

# The 409 for a second send: the app (apply.workit.record_applied) reads it as kept.
KEPT = "HireLoop has what this application sent already."

DRAFT_STAGES = (application_stage.in_progress, application_stage.queued, application_stage.needs_you)


@router.put("", status_code=status.HTTP_204_NO_CONTENT)
async def put_sent(
    job_id: uuid.UUID,
    body: SentApplicationBody,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> Response:
    stage = await db.scalar(select(Job_Application.stage).where(
        Job_Application.applicant_id == applicant_id, Job_Application.job_id == job_id))
    if stage is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You have no application for that job.")
    if body.draft:
        if stage not in DRAFT_STAGES:
            raise HTTPException(status.HTTP_409_CONFLICT, "Only an application not sent yet keeps a draft.")
    elif stage not in APPLIED_STAGES:
        raise HTTPException(status.HTTP_409_CONFLICT, "Only an application you sent keeps what it sent.")
    kept = await db.get(Sent_Application, (applicant_id, job_id), populate_existing=True)
    if kept is not None and not kept.draft:
        raise HTTPException(status.HTTP_409_CONFLICT, KEPT)
    await take_daily(db, applicant_id, Capped.SENT_APPLICATION_DRAFT if body.draft else Capped.SENT_APPLICATION)
    if body.draft and not body.answers:
        await db.execute(delete(Sent_Application).where(
            Sent_Application.applicant_id == applicant_id, Sent_Application.job_id == job_id,
            Sent_Application.draft))
        await db.commit()
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    ids = await _question_ids(db, [answer.question for answer in body.answers])
    answers = [[ids[a.question], a.answer, *([1] if a.ai else [])] for a in body.answers]
    letter = None if body.draft or body.cover_letter is None else await db.scalar(
        select(Cover_Letter).where(Cover_Letter.id == body.cover_letter.id, Cover_Letter.applicant_id == applicant_id))
    values = {
        "answers": answers, "draft": body.draft, "sent_at": func.now(),
        "cover_letter_name": letter and letter.name, "cover_letter_text": letter and letter.text,
    }
    added = await db.scalar(pg_insert(Sent_Application).values(
        applicant_id=applicant_id, job_id=job_id, **values,
    ).on_conflict_do_update(
        index_elements=[Sent_Application.applicant_id, Sent_Application.job_id],
        set_=values, where=Sent_Application.draft,
    ).returning(Sent_Application.job_id))
    if added is None:  # two saves at once, or a draft after the final: the final is kept
        raise HTTPException(status.HTTP_409_CONFLICT, KEPT)
    resume_kept = None if body.resume is None else await _keep_resume(db, applicant_id, job_id, body.resume)
    await db.commit()
    letter_kept = None if body.cover_letter is None else letter is not None
    if resume_kept is not False and letter_kept is not False:
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    return JSONResponse(SentKept(resume_kept=resume_kept, cover_letter_kept=letter_kept).model_dump())


@router.get("", response_model=SentApplication)
async def get_sent(
    job_id: uuid.UUID,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> SentApplication:
    row = await db.get(Sent_Application, (applicant_id, job_id))
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nothing was kept of what this application sent.")
    words = dict((await db.execute(select(Form_Question.id, Form_Question.text).where(
        Form_Question.id.in_({item[0] for item in row.answers})))).all())
    return SentApplication(
        sent_at=row.sent_at, draft=row.draft,
        cover_letter=None if row.cover_letter_name is None
        else SentLetter(name=row.cover_letter_name, text=row.cover_letter_text or ""),
        answers=[
            SentAnswer(question=words[item[0]], answer=item[1], ai=len(item) > 2 and item[2] == 1)
            for item in row.answers if item[0] in words])


async def _keep_resume(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID, ref: SentResumeRef) -> bool:
    send = sent_resumes.send_uploaded if ref.kind == "uploaded" else sent_resumes.send_built
    try:
        async with db.begin_nested():
            sent = await send(db, applicant_id, ref.id, job_posting_id=job_id)
            await db.execute(update(Job_Application).where(
                Job_Application.applicant_id == applicant_id, Job_Application.job_id == job_id,
            ).values(sent_resume_id=sent.row.id))
    except (NotFound, TectonicUnavailable, SQLAlchemyError):
        return False
    return True


async def _question_ids(db: AsyncSession, questions: list[str]) -> dict[str, int]:
    """Each question's id in form_questions, its words added first where no form asked them before. Found by md5, as
    the unique index is, then matched by the words themselves. A question stored already adds no row (an insert that
    finds one still uses up an id)."""
    texts = sorted(set(questions))  # in one order for every send: two sends adding the same words never deadlock
    if not texts:
        return {}
    found = await _stored(db, texts)
    new = [t for t in texts if t not in found]
    if new:
        await db.execute(text("INSERT INTO form_questions (text) SELECT unnest(CAST(:texts AS text[]))"
                              " ON CONFLICT ((md5(text))) DO NOTHING"), {"texts": new})
        found = await _stored(db, texts)
    return found


async def _stored(db: AsyncSession, texts: list[str]) -> dict[str, int]:
    hashes = [hashlib.md5(t.encode()).hexdigest() for t in texts]
    rows = (await db.execute(select(Form_Question.id, Form_Question.text).where(
        func.md5(Form_Question.text).in_(hashes)))).all()
    return {words: id_ for id_, words in rows}
