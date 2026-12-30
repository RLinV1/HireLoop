"""Possible connections for a job (services/connections.py,
docs/connections.md): people the applicant could reach out to about it.

GET  /jobs/{job_id}/connections   -> Connections
     For a job the Jobs page lists, or, signed in, one the applicant tracks
     (an auto-tracked job the Jobs page doesn't list, or a posting that
     closed after they applied): the contacts its posting names, and people
     searches for its recruiters, hiring team, people in the same role and,
     for a signed-in applicant, alumni of their schools (from the education
     entries in their experience bank). Signed out, there are no alumni
     searches. 404 for any other job, another applicant's tracked job
     included. Reads only. Signed in, `known` holds the people the applicant
     imported from their own LinkedIn connections who work at the company
     (routers/linkedin_connections.py), at most 10 of
     `known_total`, those related to the job first (`kind`, `why`).

POST /connections/note   NoteRequest -> NoteReply
     A short first message to one possible connection, written by the
     large model from the applicant's experience bank. The applicant edits
     it and sends it themselves; HireLoop sends nothing. Counts against the
     drafted-answer limit (`AI_AUTOFILL_CAP`, Feature.AUTOFILL), 429 past
     it, 503 when no model answers.

POST /connections/search   WebSearchRequest -> WebSearchReply
     People for one job, found by a model that searches the web live
     (the applicant's own Anthropic or OpenAI key, else
     SCOUT_ENDPOINTS_SEARCH: Groq's groq/compound or Perplexity's sonar).
     The model is told the company, the role and the applicant's schools,
     nothing else about them. Each person comes with the page that names
     them; HireLoop never opens it. Kept for this applicant, in place of an
     earlier search of the company, and given back as `found`. 503 when no
     search model is set or none answers. The stack's model counts against
     the drafted-answer limit like a note, 429 past it; an own key doesn't.

HireLoop never opens a search link or reads the page it leads to: the
applicant opens it in their own browser. Posting contacts are read from the
description on each request and never stored.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM, ScoutUnavailable

from app.auto_apply import truth
from app.db import get_session
from app.deps import get_current_account, get_signed_in_applicant_id
from app.models.ai_settings import AI_Key
from app.models.jobs import Job_Post
from app.models.profiles import Applicant_Profile
from app.queries.connections import schools_of
from app.queries.found_people import save_people, saved_people
from app.queries.linkedin_connections import people_at, summary
from app.routers.autofill import pick_drafter
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.connections import (
    Connections,
    FoundPersonOut,
    NoteReply,
    NoteRequest,
    PostingContactOut,
    SearchLinkOut,
    WebSearchReply,
    WebSearchRequest,
)
from app.schemas.cover_letters import ClaimOut
from app.schemas.linkedin_connections import KnownPersonOut
from app.services import ai_keys, postings, site_secrets
from app.services import autofill as helper
from app.services import connections as found
from app.services.ai_messages import AIMessages
from app.services.bank import bank_response, load_bank
from app.services.identity import load_identity
from app.services.letter_writer import own_facts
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
NO_SEARCH = "Finding people needs your own API key. Add one in AI settings, or ask Claude or ChatGPT."
BROKEN_KEY = "Your saved API key can't be read anymore. Add it again in AI settings."


class NoteReading(BaseModel):
    """The model's answer, checked before it reaches the applicant."""

    note: str = Field(max_length=4000)


def _applicant(account: AuthenticatedAccount) -> uuid.UUID:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only applicant accounts can look for connections.")
    return account.id


async def add_known(session: AsyncSession, applicant_id: uuid.UUID, answer: Connections, *names: str) -> None:
    people, answer.known_total = await people_at(session, applicant_id, *names, title=answer.title)
    answer.known = [
        KnownPersonOut.model_validate(person).model_copy(update={"kind": fit.kind, "why": fit.why})
        for person, fit in people
    ]
    answer.can_import = not people and not (await summary(session, applicant_id))[0]


async def can_search(session: AsyncSession, applicant_id: uuid.UUID) -> bool:
    return search_enabled() or await session.get(AI_Key, applicant_id) is not None


async def add_found(
    session: AsyncSession, applicant_id: uuid.UUID, answer: Connections, *names: str, domain: str | None = None
) -> None:
    row = await saved_people(session, applicant_id, *names)
    if row is not None:
        answer.found = [FoundPersonOut.model_validate(person) for person in row.people]
        answer.found_at = row.found_at
    answer.web_search = await can_search(session, applicant_id)
    if answer.company:
        answer.claude_prompt = found.claude_prompt(answer.company, answer.title, answer.schools, domain)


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
        company_domain=domain,
    )


@router.get("/jobs/{job_id}/connections", response_model=Connections)
async def job_connections(
    job_id: uuid.UUID,
    applicant_id: uuid.UUID | None = Depends(get_signed_in_applicant_id),
    session: AsyncSession = Depends(get_session),
) -> Connections:
    job = await (postings.reachable(session, job_id, applicant_id) if applicant_id else postings.listed(session, job_id))
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That job isn't open any more.")
    schools = await schools_of(session, applicant_id) if applicant_id else []
    company, title = await postings.seen_text(session, applicant_id, job) if applicant_id else (job.company_name, job.title)
    description = await postings.seen_description(session, applicant_id, job) if applicant_id else job.description
    answer = _answer(company or "", title or "", description, schools, job.company_domain, job.id)
    if applicant_id:
        await add_known(session, applicant_id, answer, answer.company)
        await add_found(session, applicant_id, answer, answer.company, domain=job.company_domain)
    return answer


def _said(exc: ScoutUnavailable, messages: AIMessages) -> str:
    return str(exc) if isinstance(exc, ai_keys.DraftFailed) else messages.failure(exc)


async def _job_for_note(
    session: AsyncSession, body: NoteRequest, applicant_id: uuid.UUID
) -> tuple[str, str | None, str]:
    job: Job_Post | None = None
    if body.job_posting_id is not None:
        job = await postings.reachable(session, body.job_posting_id, applicant_id)
    if job is not None:
        company, title = await postings.seen_text(session, applicant_id, job)
        description = await postings.seen_description(session, applicant_id, job)
        return company or body.company or "", title or body.title, description or body.posting
    return body.company or "", body.title, body.posting


@router.post("/connections/note", response_model=NoteReply)
async def draft_note(
    body: NoteRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    session: AsyncSession = Depends(get_session),
) -> NoteReply:
    applicant_id = _applicant(account)
    company, title, posting = await _job_for_note(session, body, applicant_id)
    if not company:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Name the company first.")
    left = await uses_left(session, applicant_id, Feature.AUTOFILL)
    writer, counted = await pick_drafter(session, applicant_id, llm)
    if counted and left <= 0:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, AI.spent)
    profile = await session.get(Applicant_Profile, applicant_id)
    facts = helper.facts_text(bank_response(await load_bank(session, applicant_id)), profile.headline if profile else None)
    messages = found.note_prompt(
        body.kind, facts, company=company, title=title, name=body.name, school=body.school, posting=posting,
    )
    identity = await load_identity(session, account)
    try:
        reading = await writer.complete_json(messages, NoteReading, identity=identity, max_tokens=1500)
    except ScoutUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, _said(exc, AI)) from exc
    note = helper.trimmed(reading.note, 140)
    claims = truth.unsupported(
        note, await own_facts(session, applicant_id),
        [t for t in (company, title, body.name, body.school) if t], posting=posting, company=company, spelled=True,
    )
    if counted:
        await count_use(session, applicant_id, Feature.AUTOFILL)
        await session.commit()
        left -= 1
    return NoteReply(note=note, uses_left=max(0, left), claims=[ClaimOut.model_validate(c) for c in claims])


@router.post("/connections/search", response_model=WebSearchReply)
async def search_people(
    body: WebSearchRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM | None = Depends(get_search_llm),
    session: AsyncSession = Depends(get_session),
) -> WebSearchReply:
    applicant_id = _applicant(account)
    key = await session.get(AI_Key, applicant_id)
    if key is None and llm is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, NO_SEARCH)
    job: Job_Post | None = None
    if body.job_posting_id is not None:
        job = await postings.reachable(session, body.job_posting_id, applicant_id)
    seen_company, seen_title = await postings.seen_text(session, applicant_id, job) if job else (None, None)
    company = seen_company or body.company or ""
    title = seen_title or body.title
    if not company:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Name the company first.")
    left = await uses_left(session, applicant_id, Feature.AUTOFILL)
    if key is None and left <= 0:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, SEARCH.spent)
    schools = await schools_of(session, applicant_id)
    messages = found.search_prompt(company, title, schools, job.company_domain if job else None)
    identity = await load_identity(session, account)
    # Plain text, not a JSON schema: search models (Groq's compound) take
    # no response_format. `people_in_reply` checks what comes back.
    try:
        if key is not None:
            api_key = ai_keys.open_sealed(key.sealed, applicant_id, key.provider)
            reply = await ai_keys.search_web(key.provider, api_key, messages, identity=identity)
            people = found.on_pages(found.people_in_reply(reply.text), reply.pages)
        else:
            text = "".join([part async for part in llm.stream(messages, identity=identity)])
            people = found.people_in_reply(text)
    except (ai_keys.KeyBroken, site_secrets.KeyMissing):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, BROKEN_KEY) from None
    except ScoutUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, _said(exc, SEARCH)) from exc
    if people:
        await save_people(session, applicant_id, company, people)
    if key is None:
        await count_use(session, applicant_id, Feature.AUTOFILL)
        left -= 1
    await session.commit()
    return WebSearchReply(people=[FoundPersonOut(**vars(person)) for person in people], uses_left=max(0, left))
