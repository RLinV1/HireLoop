"""Tailor under /applicants/{applicant_id}/tailor (KAN-217;
`docs/tailor_resume.md`). Both routes check the token's account owns
`applicant_id` first. The rules live in `app/services/tailor.py`; the truth
rule in `app/services/truth_rule.py`.

Both bodies name the source the student picked: exactly one of
`built_resume_id` (its choices) or `uploaded_resume_id` (the entries and
skills it owns, everything else hidden; built in memory, never saved; an
upload that owns nothing is read into the bank first). 422 for neither or
both.

POST /applicants/{id}/tailor/match  TailorMatchRequest {job_posting_id, source} -> TailorMatch
     The source's keyword match, for the student to pick the missing
     keywords to add (`in_experiences`: those the whole bank already shows,
     KAN-587), and the posting's tailored resume if it has one. It
     extracts the posting's keywords once (cached on the posting) and saves
     what reading an upload that owned nothing wrote. Free while KAN-319
     lifts the limit. 404 a posting the Jobs page does not list or a source
     not the applicant's; 409 an upload read as nothing; 503 when the model
     cannot extract the keywords.
POST /applicants/{id}/tailor        TailorRun {job_posting_id, source, skills} -> TailorRunResult
     One run, saved as the posting's one tailored resume with no
     confirmation: rewordings (as bullet variants for the posting), each
     entry's bullets by rank, and the picked missing keywords as skills of
     that resume only, placed by the model's answer. Answers with what it
     changed (`edits`), which the editor marks and can revert until Save.
     A posting that already has a tailored resume gets it replaced in
     place: the same id, name and star, every choice and its own skills
     and wordings made again (Back to Choose Keywords, 2026-10-26). A source
     that is that tailored resume answers 422 before any model call. It
     tailors only what the source shows. The run also saves the job
     posting to the student's Tracker (a `saved` application,
     in the same commit; one already queued or applied keeps its stage),
     so it leaves the Jobs page (KAN-217).
     Free while KAN-319 lifts the limit: no Tailor use is checked or
     counted, and uses_left is always the cap. 404 as above; 409 an empty
     bank (send the student to intake) or an upload read as nothing; 503
     when the model fails or answers out of schema (nothing saved).
POST /applicants/{id}/tailor/stream TailorRun -> NDJSON
     The same run, streamed so the Tailor screen can name its phase. Every
     check before the model call answers as above, as an HTTP status. Then
     one JSON object per line: {"type": "phase", "phase": "asking"} as the
     prompt goes to the model, {"type": "phase", "phase": "generating"}
     once its answer is back, then {"type": "done", "result":
     TailorRunResult} or {"type": "error", "status", "message"} with the
     JSON route's status and message for a failure after the first line.
     With My Claude as the writer (Settings > AI Models), the line after
     the checks is {"type": "waiting", "request_id"} instead: the run is
     left for the applicant's own Claude (`tailor_requests`), which saves
     it over MCP (`save_tailored_resume`). The stream then ends.
GET  /applicants/{id}/tailor/requests/{request_id} -> TailorRequestStatus
     A run left for Claude: pending, done (with the TailorRunResult the
     screen opens) or failed (with why). 404 one not the applicant's.
"""

import uuid
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM, ScoutUnavailable

from app.db import get_session, get_sessionmaker
from app.deps import assert_applicant_owns, get_current_account
from app.models.tailor_requests import Tailor_Request
from app.schemas.auth import AuthenticatedAccount
from app.schemas.tailor import (
    TailorDone,
    TailorFailed,
    TailorMatch,
    TailorMatchRequest,
    TailorPhase,
    TailorReading,
    TailorRequestStatus,
    TailorRun,
    TailorRunResult,
    TailorWaiting,
)
from app.services import ai_writer, built_resumes, keywords, tailor, tailor_run
from app.services.bank import load_bank
from app.services.identity import load_identity
from app.services.models import get_large_llm, get_small_llm
from app.services.resume_view import all_chosen, build_view
from app.services.tailor_run import AI, Refused

# KAN-319: the Tailor limit is lifted for now; restore a check in _steps.
# from app.services.usage import Feature, count_use, uses_left

router = APIRouter(prefix="/applicants/{applicant_id}/tailor", tags=["tailor"])

# Kept here for the tests that name them.
_name = tailor_run.name


def _http(exc: Refused) -> HTTPException:
    return HTTPException(exc.status, exc.detail)


@router.post("/match", response_model=TailorMatch)
async def match(
    body: TailorMatchRequest,
    applicant_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    keywords_llm: LLM = Depends(get_small_llm),
    session: AsyncSession = Depends(get_session),
) -> TailorMatch:
    assert_applicant_owns(account, applicant_id)
    try:
        job = await tailor_run.posting(session, applicant_id, body.job_posting_id)
        # Before the bank loads: an uploaded source that owns nothing is read into it.
        choices, _, _ = await tailor_run.source_of(session, applicant_id, body)
    except Refused as exc:
        raise _http(exc) from exc
    bank = await load_bank(session, applicant_id, local_to=tailor_run.own(body))
    try:
        found, _ = await keywords.ensure(job, keywords_llm)
    except ScoutUnavailable as exc:
        raise HTTPException(503, AI.failure(exc)) from exc
    matched, missing = keywords.match(build_view(bank, choices), found)
    # The missing ones the whole bank already shows, which the keyword step
    # groups first (KAN-587).
    shown = keywords.in_experiences(build_view(bank, all_chosen(bank)), missing)
    tailored = await built_resumes.tailored_for(session, applicant_id, job.id)
    # One commit: the keyword cache and what reading an uploaded source wrote.
    await session.commit()
    return TailorMatch(
        job_posting_id=job.id,
        tailored_resume_id=tailored.id if tailored else None,
        weak_match=tailor.weak_match(job),
        matched=matched,
        missing=missing,
        in_experiences=shown,
    )


@router.post("", response_model=TailorRunResult | TailorWaiting)
async def run(
    body: TailorRun,
    applicant_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    keywords_llm: LLM = Depends(get_small_llm),
    session: AsyncSession = Depends(get_session),
) -> TailorRunResult | TailorWaiting:
    assert_applicant_owns(account, applicant_id)
    async for step in _steps(session, applicant_id, account, llm, keywords_llm, body):
        if isinstance(step, TailorRunResult | TailorWaiting):
            return step
    raise AssertionError("a run always ends with its result")


@router.get("/requests/{request_id}", response_model=TailorRequestStatus)
async def claude_request(
    applicant_id: uuid.UUID,
    request_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> TailorRequestStatus:
    assert_applicant_owns(account, applicant_id)
    row = await session.get(Tailor_Request, request_id)
    if row is None or row.applicant_id != applicant_id:
        raise HTTPException(404, "Tailor run not found")
    return TailorRequestStatus(
        id=row.id, status=row.status, error=row.error,
        result=TailorRunResult.model_validate(row.result) if row.status == "done" and row.result else None,
    )


@router.post("/stream")
async def run_streamed(
    body: TailorRun,
    applicant_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    keywords_llm: LLM = Depends(get_small_llm),
) -> StreamingResponse:
    assert_applicant_owns(account, applicant_id)
    # Its own session: the request's may be closed once streaming starts.
    session = get_sessionmaker()()
    steps = _steps(session, applicant_id, account, llm, keywords_llm, body)
    try:
        # Every check before the model call runs here, so a refusal (404,
        # 409, a keyword extraction's 503) is still an HTTP status.
        first = await anext(steps)
    except BaseException:
        await session.close()
        raise
    return StreamingResponse(_ndjson(_streamed(first, steps, session)), media_type="application/x-ndjson")


Line = TailorPhase | TailorDone | TailorFailed | TailorWaiting


async def _streamed(
    first: TailorPhase | TailorWaiting, steps: AsyncIterator[TailorPhase | TailorRunResult | TailorWaiting],
    session: AsyncSession,
) -> AsyncIterator[Line]:
    """The run's lines after its checks passed: each phase, then `done` with
    the result, or `error` with what the JSON route would have answered, or
    `waiting` when the run was left for the applicant's Claude."""
    try:
        yield first
        try:
            async for step in steps:
                yield TailorDone(result=step) if isinstance(step, TailorRunResult) else step
        except HTTPException as exc:
            detail = exc.detail
            message = detail if isinstance(detail, str) else detail.get("message", "Tailor failed.")
            yield TailorFailed(status=exc.status_code, message=message)
    finally:
        # A reader who leaves mid-run stops the run before its session goes.
        await steps.aclose()
        await session.close()


async def _ndjson(events: AsyncIterator[Line]) -> AsyncIterator[bytes]:
    async for event in events:
        yield event.model_dump_json().encode() + b"\n"


async def _steps(
    session: AsyncSession, applicant_id: uuid.UUID, account: AuthenticatedAccount,
    llm: LLM, keywords_llm: LLM, body: TailorRun,
) -> AsyncIterator[TailorPhase | TailorRunResult | TailorWaiting]:
    """One run: a phase line before and after the model call, then the
    result; or, with My Claude as the writer, one `waiting` line. `llm`
    (large) writes the proposals; `keywords_llm` (small) reads the posting's
    keywords, as every extraction does. Raises HTTPException as the JSON
    route answers; the stream turns one raised after its first line into
    an `error` line. The rules live in services/tailor_run.py."""
    try:
        prep = await tailor_run.prepare(session, applicant_id, body, keywords_llm)
        if await ai_writer.writer(session, applicant_id) == "claude":
            row = await tailor_run.ask_claude(session, applicant_id, body, prep)
            await session.commit()
            yield TailorWaiting(request_id=row.id)
            return
    except Refused as exc:
        raise _http(exc) from exc

    identity = await load_identity(session, account)
    yield TailorPhase(phase="asking")
    try:
        reading = await llm.complete_json(
            prep.prompt(), TailorReading, identity=identity, max_tokens=tailor.REPLY_TOKENS)
    except ScoutUnavailable as exc:
        raise HTTPException(503, AI.failure(exc)) from exc
    yield TailorPhase(phase="generating")
    try:
        yield await tailor_run.save(session, applicant_id, account.full_name, prep, reading)
    except Refused as exc:
        raise _http(exc) from exc
