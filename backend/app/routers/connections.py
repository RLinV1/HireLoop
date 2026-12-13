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

POST /connections/search   WebSearchRequest -> WebSearchReply
     People for one job, found by a model that searches the web live
     (SCOUT_ENDPOINTS_SEARCH: Groq's groq/compound or Perplexity's sonar).
     The model is told the company, the role and the applicant's schools,
     nothing else about them. Each person comes with the page that names
     them; HireLoop never opens it. Shown once and never stored. 503 when
     no search model is set or none answers; counts against the
     drafted-answer limit like a note, 429 past it.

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
    FoundPersonOut,
    NoteReply,
    NoteRequest,
    PageConnectionsRequest,
    PostingContactOut,
    SearchLinkOut,
    WebSearchReply,
    WebSearchRequest,
)
from app.services import autofill as helper
from app.services import connections as found
from app.services import postings
from app.services.ai_messages import AIMessages
from app.services.bank import bank_response, load_bank
from app.services.identity import load_identity
from app.services.models import get_large_llm, get_search_llm, search_enabled
from app.services.usage import Feature, count_use, uses_left

router = APIRouter(tags=["connections"])

AI = AIMessages(
    spent="You've used today's drafted answers, so no note was written. They reset at midnight UTC.",
    offline="The AI model isn't reachable, so no note was written.",
    lost="The AI model's answer didn't make sense, so no note was written. Try again.",
)


SEARCH = AIMessages(
    spent="You've used today's drafted answers, so the web search didn't run. They reset at midnight UTC.",
    offline="The web search model isn't reachable, so no one was found. Try again later.",
    lost="The web search model's answer didn't make sense. Try again.",
)
NO_SEARCH = "Web search isn't set up. Set SCOUT_ENDPOINTS_SEARCH to a model that searches the web."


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
        web_search=search_enabled(),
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


@router.post("/connections/search", response_model=WebSearchReply)
async def search_people(
    body: WebSearchRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM | None = Depends(get_search_llm),
    session: AsyncSession = Depends(get_session),
) -> WebSearchReply:
    applicant_id = _applicant(account)
    if llm is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, NO_SEARCH)
    job: Job_Post | None = None
    if body.job_posting_id is not None:
        job = await postings.listed(session, body.job_posting_id)
    company = (job.company_name if job else None) or body.company or ""
    title = (job.title if job else None) or body.title
    if not company:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Name the company first.")
    left = await uses_left(session, applicant_id, Feature.AUTOFILL)
    if left <= 0:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, SEARCH.spent)
    schools = await schools_of(session, applicant_id)
    messages = found.search_prompt(company, title, schools, job.company_domain if job else None)
    identity = await load_identity(session, account)
    # Plain text, not a JSON schema: search models (Groq's compound) take
    # no response_format. `people_in_reply` checks what comes back.
    try:
        reply = "".join([part async for part in llm.stream(messages, identity=identity)])
    except ScoutUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, SEARCH.failure(exc)) from exc
    await count_use(session, applicant_id, Feature.AUTOFILL)
    await session.commit()
    people = [FoundPersonOut(**vars(person)) for person in found.people_in_reply(reply)]
    return WebSearchReply(people=people, uses_left=left - 1)
