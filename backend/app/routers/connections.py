"""Possible connections for a job (services/connections.py,
docs/connections.md): people the applicant could reach out to about it.

GET  /jobs/{job_id}/connections   -> Connections
     For a job the Jobs page lists: the contacts its posting names, and
     people searches for its recruiters, hiring team, people in the same
     role and, for a signed-in applicant, alumni of their schools (from the
     education entries in their experience bank). Signed out, there are no
     alumni searches. 404 for a job that isn't listed. Reads only.

POST /autofill/connections   PageConnectionsRequest -> Connections
     The same for the page the extension has open: its saved posting when
     the address matches one (listed, or one this applicant tracks), else
     the page's own company, title and text. Applicant accounts only.

POST /connections/note   NoteRequest -> NoteReply
     A short first message to one possible connection, written by the
     large model from the applicant's experience bank. The applicant edits
     it and sends it themselves; HireLoop sends nothing. Counts against the
     drafted-answer limit (`AI_AUTOFILL_CAP`, Feature.AUTOFILL), 429 past
     it, 503 when no model answers.

HireLoop never opens a search link or reads the page it leads to: the
applicant opens it in their own browser. Posting contacts are read from the
description on each request and never stored.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM, ScoutUnavailable

from app.db import get_session
from app.deps import get_current_account, get_signed_in_applicant_id
from app.models.jobs import Job_Post
from app.models.profiles import Applicant_Profile
from app.queries.autofill import posting_for_page
from app.queries.connections import schools_of
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.connections import (
    Connections,
    NoteReply,
    NoteRequest,
    PageConnectionsRequest,
    PostingContactOut,
    SearchLinkOut,
)
from app.services import autofill as helper
from app.services import connections as found
from app.services import postings
from app.services.ai_messages import AIMessages
from app.services.bank import bank_response, load_bank
from app.services.identity import load_identity
from app.services.models import get_large_llm
from app.services.usage import Feature, count_use, uses_left

router = APIRouter(tags=["connections"])

AI = AIMessages(
    spent="You've used today's drafted answers, so no note was written. They reset at midnight UTC.",
    offline="The AI model isn't reachable, so no note was written.",
    lost="The AI model's answer didn't make sense, so no note was written. Try again.",
)


class NoteReading(BaseModel):
    """The model's answer, checked before it reaches the applicant."""

    note: str = Field(max_length=4000)


def _applicant(account: AuthenticatedAccount) -> uuid.UUID:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only applicant accounts can look for connections.")
    return account.id


def _answer(
    company: str,
    title: str,
    description: str | None,
    schools: list[str],
    domain: str | None = None,
    job_posting_id: uuid.UUID | None = None,
) -> Connections:
    links = found.search_links(company, title, schools, domain)
    return Connections(
        company=company,
        title=title,
        schools=found.pick_schools(schools) if company else [],
        contacts=[PostingContactOut(**vars(c)) for c in found.contacts_in_posting(description)],
        searches=[SearchLinkOut(**vars(link)) for link in links],
        job_posting_id=job_posting_id,
    )


@router.get("/jobs/{job_id}/connections", response_model=Connections)
async def job_connections(
    job_id: uuid.UUID,
    applicant_id: uuid.UUID | None = Depends(get_signed_in_applicant_id),
    session: AsyncSession = Depends(get_session),
) -> Connections:
    job = await postings.listed(session, job_id)
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That job isn't open any more.")
    schools = await schools_of(session, applicant_id) if applicant_id else []
    return _answer(job.company_name or "", job.title or "", job.description, schools, job.company_domain, job.id)


@router.post("/autofill/connections", response_model=Connections)
async def page_connections(
    body: PageConnectionsRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Connections:
    applicant_id = _applicant(account)
    schools = await schools_of(session, applicant_id)
    job = await posting_for_page(session, applicant_id, body.page_url)
    if job is not None:
        # An application form rarely shows the description; the saved
        # posting has it.
        return _answer(
            job.company_name or body.company or "", job.title or body.title or "",
            job.description or body.posting, schools, job.company_domain, job.id,
        )
    return _answer(body.company or "", body.title or "", body.posting, schools)


async def _job_for_note(session: AsyncSession, body: NoteRequest) -> tuple[str, str | None, str]:
    job: Job_Post | None = None
    if body.job_posting_id is not None:
        job = await postings.listed(session, body.job_posting_id)
    if job is not None:
        return job.company_name or body.company or "", job.title or body.title, job.description or body.posting
    return body.company or "", body.title, body.posting


@router.post("/connections/note", response_model=NoteReply)
async def draft_note(
    body: NoteRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    session: AsyncSession = Depends(get_session),
) -> NoteReply:
    applicant_id = _applicant(account)
    company, title, posting = await _job_for_note(session, body)
    if not company:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Name the company first.")
    left = await uses_left(session, applicant_id, Feature.AUTOFILL)
    if left <= 0:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, AI.spent)
    profile = await session.get(Applicant_Profile, applicant_id)
    facts = helper.facts_text(bank_response(await load_bank(session, applicant_id)), profile.headline if profile else None)
    messages = found.note_prompt(
        body.kind, facts, company=company, title=title, name=body.name, school=body.school, posting=posting,
    )
    identity = await load_identity(session, account)
    try:
        reading = await llm.complete_json(messages, NoteReading, identity=identity, max_tokens=1500)
    except ScoutUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, AI.failure(exc)) from exc
    await count_use(session, applicant_id, Feature.AUTOFILL)
    await session.commit()
    return NoteReply(note=helper.trimmed(reading.note, 140), uses_left=left - 1)
