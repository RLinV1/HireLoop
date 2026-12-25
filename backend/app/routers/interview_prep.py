"""Interview prep for one application (services/interview_prep.py).

GET  /applicants/{id}/applications/{job_id}/interview-prep -> InterviewPrepState
     The prep kept for the application, null when none was written, and who
     writes it: "here" (the applicant's own API key, else the stack's model)
     or "claude" (their own Claude, over MCP). A story whose experience was
     deleted since is left out. 404 with no application.
POST the same path -> InterviewPrepState
     Writes it, in place of an earlier one. The model picks experiences by
     handle, so each story is the applicant's own words. Counts against the
     drafted-answer limit unless their own key writes it (429 past it). 409
     when Claude writes it, 422 without a description, 503 when no model
     answers or nothing it wrote could be kept.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM, ScoutUnavailable

from app.config import get_settings
from app.db import get_session
from app.deps import get_current_account, owned_applicant
from app.models.ai_settings import AI_Key, AI_Preference
from app.routers.autofill import pick_drafter
from app.schemas.auth import AuthenticatedAccount
from app.schemas.interview_prep import InterviewPrepState
from app.services import ai_keys, interview_prep
from app.services.ai_messages import AIMessages
from app.services.identity import load_identity
from app.services.models import get_large_llm
from app.services.usage import Feature, count_use, uses_left

router = APIRouter(prefix="/applicants/{applicant_id}/applications/{job_id}/interview-prep", tags=["tracker"])

AI = AIMessages(
    spent="You've used today's drafted answers, so no interview prep was written. They reset at midnight UTC.",
    offline="The AI model isn't reachable, so no interview prep was written.",
    lost="The AI model's answer didn't make sense, so no interview prep was written. Try again.",
)
NO_APPLICATION = "You have no application for that job."
NO_POSTING = "HireLoop doesn't have this job's description, so it can't suggest questions."
ASK_CLAUDE = "Your Claude writes this. Ask it to prepare you for your HireLoop interviews."


async def _writer(db: AsyncSession, applicant_id: uuid.UUID) -> str:
    if await db.get(AI_Key, applicant_id) is not None:
        return "here"
    chosen = await db.get(AI_Preference, applicant_id)
    return "claude" if get_settings().hireloop_hosted or (chosen and chosen.writer == "claude") else "here"


@router.get("", response_model=InterviewPrepState)
async def get_prep(
    job_id: uuid.UUID,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    db: AsyncSession = Depends(get_session),
) -> InterviewPrepState:
    if await interview_prep.job_of(db, applicant_id, job_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    kept = await interview_prep.kept_prep(db, applicant_id, job_id)
    prep = interview_prep.shown(kept, await interview_prep.bank_of(db, applicant_id)) if kept else None
    return InterviewPrepState(prep=prep, writer=await _writer(db, applicant_id))


@router.post("", response_model=InterviewPrepState)
async def write_prep(
    job_id: uuid.UUID,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    db: AsyncSession = Depends(get_session),
) -> InterviewPrepState:
    job = await interview_prep.job_of(db, applicant_id, job_id)
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NO_APPLICATION)
    if not job.posting.strip():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, NO_POSTING)
    if await _writer(db, applicant_id) == "claude":
        raise HTTPException(status.HTTP_409_CONFLICT, ASK_CLAUDE)
    drafter, counted = await pick_drafter(db, applicant_id, llm)
    if counted and await uses_left(db, applicant_id, Feature.AUTOFILL) <= 0:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, AI.spent)
    bank = await interview_prep.bank_of(db, applicant_id)
    try:
        reading = await drafter.complete_json(
            interview_prep.prompt(bank, job), interview_prep.PrepReading,
            identity=await load_identity(db, account), max_tokens=4000)
    except ScoutUnavailable as exc:
        detail = str(exc) if isinstance(exc, ai_keys.DraftFailed) else AI.failure(exc)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail) from exc
    if counted:
        await count_use(db, applicant_id, Feature.AUTOFILL)
    prep = await interview_prep.save(db, applicant_id, job, reading, bank)
    await db.commit()
    if prep is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, AI.lost)
    return InterviewPrepState(prep=interview_prep.shown(prep, bank), writer="here")
