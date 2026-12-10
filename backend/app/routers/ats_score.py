"""The ATS score under /applicants/{applicant_id}/ats-score
(docs/ats_score.md).

POST /applicants/{id}/ats-score   AtsScoreRequest -> AtsScoreResponse
     How well one resume reads to a hiring system's screen for one posting,
     0-100, with its checks, the posting's keywords (found or not) and what
     to fix. The resume: `built_resume_id`, `resume_id` (an upload), or
     neither for the default resume (404 when there is none). The posting:
     `job_posting_id` (one the Jobs page lists, or a tailored resume's own;
     else 404), or `title` and `description` as a page shows them, which
     is how the extension scores the posting the user has open. Nothing is
     written unless `refine` runs the model.

     The score comes from rules alone (`services/ats_score.py`). Keywords
     are the posting's cached model reading when it has one, else the
     skills catalog's names in its text. With `refine`, the small model
     reads the posting's keywords (cached on a listed posting, as Tailor's)
     and adds up to 5 suggestions. That costs one Tailor use. A refine that
     cannot run (no uses left, no model, a bad reply) still answers 200 with
     the rules' report and `refine_note` saying why.
"""

import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import undefer
from workit_scout.llm import LLM, ScoutUnavailable

from app.db import get_session
from app.deps import owned_applicant
from app.models.jobs import Job_Post
from app.models.profiles import Applicant_Profile
from app.models.resume import Resume
from app.schemas.ats_score import (
    AtsCheck,
    AtsKeyword,
    AtsScoreRequest,
    AtsScoreResponse,
    AtsSuggestion,
)
from app.schemas.keywords import Keyword
from app.services import ats_refine, ats_score, keywords, postings
from app.services import built_resumes as built
from app.services.ai_messages import AIMessages
from app.services.bank import NotFound
from app.services.identity import load_applicant_identity
from app.services.models import get_small_llm
from app.services.usage import Feature, count_use, uses_left

log = logging.getLogger(__name__)

router = APIRouter(prefix="/applicants/{applicant_id}/ats-score", tags=["ats-score"])

AI = AIMessages(
    spent="You've used today's Tailor runs, so this score has no AI suggestions. They reset at midnight UTC.",
    offline="The AI model isn't reachable, so this score has no AI suggestions.",
    lost="The AI model's answer didn't make sense, so this score has no AI suggestions.",
)

@router.post("", response_model=AtsScoreResponse)
async def score(
    body: AtsScoreRequest,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    llm: LLM = Depends(get_small_llm),
    session: AsyncSession = Depends(get_session),
) -> AtsScoreResponse:
    resume, kind, resume_id, name, tailored_to = await _resume(session, applicant_id, body)

    job: Job_Post | None = None
    posting_id = body.job_posting_id
    if posting_id is not None:
        if posting_id == tailored_to:
            # A tailored resume keeps its own posting's score after it closes.
            job = await session.get(
                Job_Post, posting_id, options=[undefer(Job_Post.keywords), undefer(Job_Post.keywords_hash)])
        else:
            job = await postings.listed(session, posting_id, keywords=True)
        if job is None:
            raise HTTPException(404, "Job posting not found")
        title, description = job.title, job.description
    else:
        title, description = (body.title or "").strip(), body.description

    found = keywords.cached(job) if job is not None else None
    keywords_from = "model" if found is not None else "rules"

    refined: list[AtsSuggestion] = []
    note: str | None = None
    if body.refine:
        found_by_model, refined, note = await _refine(
            session, applicant_id, llm, job, title, description, resume, found)
        if found_by_model is not None:
            found, keywords_from = found_by_model, "model"

    if found is None:
        found = ats_score.posting_keywords(title, description, job.company_name if job is not None else None)
    report = ats_score.score(resume, title, found)
    return AtsScoreResponse(
        score=report.score,
        resume_kind=kind,
        resume_id=resume_id,
        resume_name=name,
        job_posting_id=job.id if job is not None else None,
        job_title=title,
        checks=[AtsCheck(id=c.id, label=c.label, points=c.points, max=c.max, detail=c.detail) for c in report.checks],
        keywords=[AtsKeyword(keyword=k.keyword, kind=k.kind, found=k.found) for k in report.keywords],
        keywords_from=keywords_from,
        suggestions=[AtsSuggestion(priority=s.priority, text=s.text) for s in report.suggestions] + refined,
        refined=bool(refined),
        refine_note=note,
    )


async def _resume(session: AsyncSession, applicant_id: uuid.UUID, body: AtsScoreRequest):
    """(ResumeText, kind, id, name, the posting it was tailored to)."""
    built_id, upload_id = body.built_resume_id, body.resume_id
    if built_id is None and upload_id is None:
        profile = await session.get(Applicant_Profile, applicant_id)
        built_id = profile.default_built_resume_id if profile else None
        upload_id = profile.default_resume_id if profile and built_id is None else None
        if built_id is None and upload_id is None:
            raise HTTPException(404, "Add or build a resume first")
    if built_id is not None:
        try:
            row, view = await built.load_view(session, applicant_id, built_id)
            header = await built.load_header_identity(session, applicant_id)
        except NotFound:
            raise HTTPException(404, "Resume not found")
        text = ats_score.from_view(view, email=header.email, phone=header.phone)
        return text, "built", row.id, row.name, row.job_posting_id
    upload = await session.get(Resume, upload_id)
    if upload is None or upload.applicant_id != applicant_id:
        raise HTTPException(404, "Resume not found")
    return ats_score.from_upload(upload.raw_text), "uploaded", upload.id, upload.original_filename or "Resume", None


async def _refine(
    session: AsyncSession,
    applicant_id: uuid.UUID,
    llm: LLM,
    job: Job_Post | None,
    title: str,
    description: str | None,
    resume: ats_score.ResumeText,
    found: list[Keyword] | None,
) -> tuple[list[Keyword] | None, list[AtsSuggestion], str | None]:
    """(the model's keywords or None, its suggestions, why it did not run)."""
    if await uses_left(session, applicant_id, Feature.TAILOR) <= 0:
        return None, [], AI.spent
    identity = await load_applicant_identity(session, applicant_id)
    if identity is None:
        return None, [], AI.offline
    model_keywords: list[Keyword] | None = None
    try:
        if found is None:
            if job is not None:
                model_keywords, _ = await keywords.ensure(job, llm)
            else:
                model_keywords = await keywords.read(title, description, llm)
        suggestions = await ats_refine.suggest(llm, title, description, resume, identity)
    except ScoutUnavailable as exc:
        log.warning("ATS refine failed: %s", type(exc).__name__)
        if model_keywords is not None:
            await count_use(session, applicant_id, Feature.TAILOR)
            await session.commit()
        return model_keywords, [], AI.failure(exc)
    await count_use(session, applicant_id, Feature.TAILOR)
    # One commit: a listed posting's keyword cache and the count.
    await session.commit()
    found_by_model = [AtsSuggestion(priority=p, text=t, by="model") for p, t in suggestions]
    return model_keywords, found_by_model, None

