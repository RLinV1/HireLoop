"""The extension panel's resume and ATS score (docs/extension-resume.md).

GET  /autofill/resumes?page_url=   -> ResumeOptions
     Every resume the extension may attach (uploads with a stored file, and
     built resumes), the starred one marked, and `picked`: the one the form
     gets (`services/autofill.pick_resume`: tailored to this page's posting,
     else starred, else the newest upload). `job_posting_id` is the saved
     posting the page belongs to, matched by address
     (`queries/autofill.posting_for_page`). Reads only.

GET  /autofill/resumes/{kind}/{id}/file -> the resume's file
     An upload's stored file, or a built resume rendered as a PDF (503 when
     the PDF cannot be made). 404 for a resume that is not the applicant's.

POST /autofill/ats-score   PageScoreRequest -> AtsScoreResponse
     The ATS score (docs/ats_score.md) of one resume (else the picked one)
     against the open page: its saved posting when the address matches one
     (an application form rarely shows the description), else the page's
     title and text. Same rules, refine and limits as
     POST /applicants/{id}/ats-score, which it calls.
"""

import asyncio
import logging
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM

from app.config import get_settings
from app.db import get_session, get_supabase
from app.deps import get_current_account
from app.queries.autofill import posting_for_page, resume_rows, upload_path
from app.routers import ats_score as ats_router
from app.schemas.ats_score import AtsScoreRequest, AtsScoreResponse
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.autofill import PageScoreRequest, ResumeOption, ResumeOptions
from app.services import built_resumes as built
from app.services import postings, stored_files
from app.services.autofill import ResumeRow, pick_resume
from app.services.bank import NotFound
from app.services.models import get_small_llm
from app.services.resume_render import TectonicUnavailable, render

log = logging.getLogger(__name__)

router = APIRouter(prefix="/autofill", tags=["autofill"])


def _applicant(account: AuthenticatedAccount) -> uuid.UUID:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only applicant accounts can fill applications.")
    return account.id


def _view_url(row: ResumeRow) -> str:
    path = f"/resumes/{row.id}" if row.kind == "built" else f"/resumes/uploaded/{row.id}"
    return get_settings().web_url.rstrip("/") + path


def _option(row: ResumeRow, posting_id: uuid.UUID | None) -> ResumeOption:
    return ResumeOption(
        kind=row.kind, id=row.id, name=row.name, starred=row.starred,
        tailored_here=posting_id is not None and row.job_posting_id == posting_id,
        view_url=_view_url(row),
    )


@router.get("/resumes", response_model=ResumeOptions)
async def list_resumes(
    page_url: str | None = Query(None, max_length=2000),
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> ResumeOptions:
    applicant_id = _applicant(account)
    rows = await resume_rows(session, applicant_id)
    job = await posting_for_page(session, applicant_id, page_url)
    posting_id = job.id if job is not None else None
    picked = pick_resume(rows, posting_id)
    return ResumeOptions(
        resumes=[_option(r, posting_id) for r in rows],
        picked=_option(picked, posting_id) if picked is not None else None,
        job_posting_id=posting_id,
    )


@router.get("/resumes/{kind}/{resume_id}/file")
async def resume_file(
    kind: Literal["uploaded", "built"],
    resume_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Response:
    applicant_id = _applicant(account)
    row = next((r for r in await resume_rows(session, applicant_id) if r.kind == kind and r.id == resume_id), None)
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Resume not found")
    if kind == "built":
        return await _built_pdf(session, applicant_id, row)
    path = await upload_path(session, applicant_id, resume_id)
    try:
        data = await stored_files.read(get_supabase, path) if path else None
    except Exception:
        log.exception("Failed to read a resume file for the extension")
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not open the resume")
    if data is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Resume file not found")
    return Response(
        data,
        media_type=stored_files.media_type(path),
        headers={"Content-Disposition": stored_files.attachment(row.name)},
    )


async def _built_pdf(session: AsyncSession, applicant_id: uuid.UUID, row: ResumeRow) -> Response:
    try:
        resume, view = await built.load_view(session, applicant_id, row.id)
        identity = await built.load_header_identity(session, applicant_id)
    except NotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Resume not found")
    try:
        rendered = await asyncio.to_thread(render, view, identity, resume.template, built.page_of(resume))
    except TectonicUnavailable as exc:
        log.error("resume render for the extension failed: %s", exc)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The PDF could not be made. Try again.") from exc
    return Response(
        rendered.pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": stored_files.attachment(built.file_name(resume.name, "pdf"))},
    )


@router.post("/ats-score", response_model=AtsScoreResponse)
async def page_score(
    body: PageScoreRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_small_llm),
    session: AsyncSession = Depends(get_session),
) -> AtsScoreResponse:
    applicant_id = _applicant(account)
    job = await posting_for_page(session, applicant_id, body.page_url)
    resume_kind, resume_id = body.resume_kind, body.resume_id
    if resume_id is None or resume_kind is None:
        picked = pick_resume(await resume_rows(session, applicant_id), job.id if job else None)
        if picked is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Add or build a resume first")
        resume_kind, resume_id = picked.kind, picked.id
    which = {"built_resume_id": resume_id} if resume_kind == "built" else {"resume_id": resume_id}
    seen = await postings.for_resume(session, job.id, applicant_id) if job is not None else None
    if job is not None and seen is not None and (seen.description or not isinstance(seen, postings.AddedJob)):
        # A listed posting, or one they added with its text: its id, so its cached keywords are used and a
        # refine caches what the model reads.
        request = AtsScoreRequest(**which, job_posting_id=job.id, refine=body.refine)
    elif job is not None:
        # One only this applicant tracks: its saved text.
        _, title = await postings.seen_text(session, applicant_id, job)
        description = await postings.seen_description(session, applicant_id, job) or body.posting
        request = AtsScoreRequest(**which, title=title or "This job", description=description, refine=body.refine)
    else:
        title = body.title or "This job"
        request = AtsScoreRequest(**which, title=title, description=body.posting, refine=body.refine)
    return await ats_router.score(request, applicant_id=applicant_id, llm=llm, session=session)
