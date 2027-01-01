"""
Writing a cover letter, and the library's rows (docs/cover_letters.md).

`generate` is one entry for POST /letters/generate and POST /autofill/cover-letter.
The applicant's writer setting (Settings > AI Models) picks who writes:
`local` calls the stack's model now (counted as one `cover_letter` AI use,
only when it answers); `claude` leaves a `claude_requests` row and a
`pending` letter that the applicant's own Claude fills over the MCP server
(`save_claude_letter`). Services flush and never commit; the router commits.
"""

import asyncio
import datetime
import logging
import uuid
from collections.abc import Callable

from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM, ScoutUnavailable

from app.auto_apply import truth
from app.auto_apply.queries import fetch_profile_facts
from app.auto_apply.written import bank_facts
from app.models.claude_requests import Claude_Request
from app.models.cover_letters import Cover_Letter
from app.models.jobs import Job_Post
from app.models.profiles import Applicant_Profile
from app.queries import cover_letters as queries
from app.queries.applicant_lock import lock_applicant
from app.schemas.auth import AuthenticatedAccount
from app.schemas.cover_letters import (
    ClaimOut,
    GenerateIn,
    Letter,
    LetterJob,
    LetterReading,
)
from app.services import ai_writer, document_names, postings
from app.services import autofill as helper
from app.services import cover_letters as letters
from app.services.ai_messages import AIMessages
from app.services.bank import bank_response, load_bank
from app.services.identity import load_applicant_identity, load_identity
from app.services.usage import Feature, count_use, uses_left

logger = logging.getLogger(__name__)

AI = AIMessages(
    spent="You've used today's written cover letters. They reset at midnight UTC.",
    offline="The AI can't be reached right now. Check that Ollama is running, then try again.",
    lost="The AI's answer came back in the wrong shape. Try again.",
)
# The same cap routers/claude_requests.py puts on forms waiting for Claude.
MAX_OPEN_REQUESTS = 20
# A request Claude has not answered in this long is given up (connector WAIT).
WAIT = datetime.timedelta(hours=24)


class LetterError(Exception):
    """A refusal the router turns into an HTTP error."""

    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


def _job_view(job: Job_Post | None, seen: tuple[str | None, str | None]) -> LetterJob | None:
    if job is None:
        return None
    company, title = seen
    return LetterJob(id=job.id, company=company, title=title, url=job.apply_url, logo_url=postings.seen_logo(job, company)[1])


async def own_facts(db: AsyncSession, applicant_id: uuid.UUID) -> list[str]:
    identity = await load_applicant_identity(db, applicant_id)
    private = [identity.name, identity.email, identity.phone, *identity.links] if identity else []
    return [*bank_facts(await load_bank(db, applicant_id)), *await fetch_profile_facts(db, applicant_id),
            *(x for x in private if x)]


def _checked(row: Cover_Letter) -> bool:
    return row.source == "ollama" and row.status == "ready"


async def views(db: AsyncSession, rows: list[Cover_Letter]) -> list[Letter]:
    """The `Letter` shape of each row, with its job's company, title, link and logo."""
    jobs = await queries.jobs_by_id(db, {r.job_id for r in rows if r.job_id})
    # A job a student added shows the company and title its letter's owner typed (postings.seen_text).
    seen = {
        (r.applicant_id, r.job_id): await postings.seen_text(db, r.applicant_id, jobs[r.job_id])
        for r in rows if r.job_id in jobs
    }
    checked = [r for r in rows if _checked(r)]
    texts = {
        r.id: await postings.seen_description(db, r.applicant_id, jobs[r.job_id])
        for r in checked if r.job_id in jobs
    }
    own = {a: await own_facts(db, a) for a in {r.applicant_id for r in checked}}
    work = [
        (r.id, r.applicant_id, r.text, r.company, r.title, texts.get(r.id) or "")
        for r in checked
    ]
    found = await asyncio.to_thread(letters.claims_for, own, work) if work else {}

    return [
        Letter(
            id=r.id, name=r.name, source=r.source, status=r.status, error=r.error, text=r.text, job_id=r.job_id,
            company=r.company, title=r.title, page_url=r.page_url, filename=r.filename,
            has_file=bool(r.storage_path), is_default=r.is_default, edited=r.edited,
            created_at=r.created_at, updated_at=r.updated_at,
            job=_job_view(jobs.get(r.job_id), seen.get((r.applicant_id, r.job_id), (None, None))),
            claims=[ClaimOut.model_validate(c) for c in found.get(r.id, [])],
        )
        for r in rows
    ]


async def view(db: AsyncSession, row: Cover_Letter) -> Letter:
    return (await views(db, [row]))[0]


async def expire_pending(db: AsyncSession, applicant_id: uuid.UUID) -> None:
    """A pending letter whose Claude request is gone (the applicant took the
    form back, or it passed a day) will never be filled: mark it failed so
    the screen says so and the applicant can try again."""
    cutoff = datetime.datetime.now(datetime.UTC) - WAIT
    await db.execute(
        update(Cover_Letter)
        .where(
            Cover_Letter.applicant_id == applicant_id, Cover_Letter.status == "pending",
            (Cover_Letter.claude_request_id.is_(None)) | (Cover_Letter.created_at < cutoff),
        )
        .values(status="failed", error="Claude didn't write this letter. Ask again.")
    )


async def generate(
    db: AsyncSession, account: AuthenticatedAccount, body: GenerateIn, llm: LLM
) -> Cover_Letter:
    """One new letter for a job. Raises LetterError."""
    applicant_id = account.id
    job = None
    if body.job_id is not None:
        job = await postings.reachable(db, body.job_id, applicant_id)
        if job is None:
            raise LetterError(404, "No such job.")
    saved = await postings.seen_description(db, applicant_id, job) if job else None
    posting = (body.posting or saved or "").strip()
    if job is None and not posting:
        raise LetterError(422, "Send a job or the posting's text.")
    base = None
    if body.base_letter_id is not None:
        base = await queries.get_letter(db, applicant_id, body.base_letter_id)
        if base is None or base.status != "ready":
            raise LetterError(404, "No such letter to start from.")
    seen_company, seen_title = await postings.seen_text(db, applicant_id, job) if job else (None, None)
    company = body.company or seen_company
    title = body.title or seen_title
    page_url = body.page_url or (job.apply_url if job else None)

    if await ai_writer.writer(db, applicant_id, body.writer) == "claude":
        return await _ask_claude(db, applicant_id, job, posting, company, title, page_url)
    return await _write_local(
        db, account, llm, job, posting, company, title, page_url, base, body.notes, body.max_words)


async def _write_local(
    db: AsyncSession, account: AuthenticatedAccount, llm: LLM, job: Job_Post | None, posting: str,
    company: str | None, title: str | None, page_url: str | None, base: Cover_Letter | None, notes: str | None,
    max_words: int | None = None,
) -> Cover_Letter:
    applicant_id = account.id
    if await uses_left(db, applicant_id, Feature.COVER_LETTER) <= 0:
        raise LetterError(429, AI.spent)
    profile = await db.get(Applicant_Profile, applicant_id)
    facts = helper.facts_text(bank_response(await load_bank(db, applicant_id)), profile.headline if profile else None)
    messages = letters.letter_prompt(
        facts, posting, company=company, title=title, base=base.text if base else None, notes=notes,
        max_words=max_words)
    identity = await load_identity(db, account)
    try:
        reading = await llm.complete_json(messages, LetterReading, identity=identity, max_tokens=4000)
    except ScoutUnavailable as exc:
        raise LetterError(502, AI.failure(exc)) from exc
    body = letters.letter_body(reading.letter)
    words = letters.word_count(body)
    if body and (letters.too_short(words, max_words) or letters.too_long(words, max_words)):
        body, reading = await _again(llm, messages, reading, body, identity, max_words)
    if body:
        own = [*await own_facts(db, applicant_id), *([notes] if notes else [])]
        if base and (base.source in ("own", "upload") or base.edited):
            own.append(base.text)
        body = await _truer(
            llm, messages, reading, body, identity, max_words,
            lambda text: letters.claims(text, own, company=company, title=title, posting=posting))
    text = letters.fill_placeholders(body, identity)
    if not text:
        need = "; ".join(m.strip() for m in reading.missing if m.strip())
        raise LetterError(502, "The AI could not write a letter from what your experience bank holds."
                          + (f" It needs: {need}." if need else ""))
    await count_use(db, applicant_id, Feature.COVER_LETTER)
    row = Cover_Letter(
        id=uuid.uuid4(), applicant_id=applicant_id, name=await _name(db, applicant_id, company, title), source="ollama",
        job_id=job.id if job else None, company=company, title=title, page_url=page_url,
        text=letters.framed(text, identity, datetime.datetime.now(datetime.UTC).date(), company), status="ready",
    )
    db.add(row)
    await db.flush()
    return row


async def _name(db: AsyncSession, applicant_id: uuid.UUID, company: str | None, title: str | None) -> str:
    return await document_names.free_name(
        db, applicant_id, letters.default_name(company, title), limit=letters.NAME_MAX)


async def _again(
    llm: LLM, messages: list, first: LetterReading, body: str, identity, max_words: int | None,
) -> tuple[str, LetterReading]:
    """Ask once more when the body came out too short (or over the user's
    limit), and keep whichever body is nearer the range. A failed second ask
    keeps the first letter."""
    again = [*messages, {"role": "assistant", "content": first.model_dump_json()},
             {"role": "user", "content": letters.retry_note(letters.word_count(body), max_words)}]
    try:
        second = await llm.complete_json(again, LetterReading, identity=identity, max_tokens=4000)
    except ScoutUnavailable as exc:
        logger.warning("The longer letter failed; keeping the short one: %s", exc)
        return body, first
    other = letters.letter_body(second.letter)
    nearer = other and _off(other, max_words) < _off(body, max_words)
    return (other, second) if nearer else (body, first)


def _off(body: str, max_words: int | None) -> int:
    low, high = letters.word_range(max_words)
    words = letters.word_count(body)
    return max(low - words, words - high, 0)


async def _truer(
    llm: LLM, messages: list, first: LetterReading, body: str, identity, max_words: int | None,
    check: Callable[[str], list[truth.Claim]],
) -> str:
    found = check(body)
    if not found:
        return body
    again = [*messages, {"role": "assistant", "content": first.model_dump_json()},
             {"role": "user", "content": letters.claims_note(found)}]
    try:
        second = await llm.complete_json(again, LetterReading, identity=identity, max_tokens=4000)
    except ScoutUnavailable as exc:
        logger.warning("The second letter failed; keeping the first: %s", exc)
        return body
    other = letters.letter_body(second.letter)
    words = letters.word_count(other)
    usable = other and (
        not (letters.too_short(words, max_words) or letters.too_long(words, max_words))
        or _off(other, max_words) <= _off(body, max_words))
    return other if usable and len(check(other)) < len(found) else body


async def _ask_claude(
    db: AsyncSession, applicant_id: uuid.UUID, job: Job_Post | None, posting: str,
    company: str | None, title: str | None, page_url: str | None,
) -> Cover_Letter:
    # The same lock as the extension's own requests (routers/claude_requests.py),
    # so letters asked for at once can't all pass MAX_OPEN_REQUESTS.
    await lock_applicant(db, applicant_id)
    since = datetime.datetime.now(datetime.UTC) - WAIT
    await db.execute(delete(Claude_Request).where(
        Claude_Request.applicant_id == applicant_id, Claude_Request.created_at < since))
    await expire_pending(db, applicant_id)
    waiting = await db.scalar(select(func.count()).select_from(Claude_Request).where(
        Claude_Request.applicant_id == applicant_id, Claude_Request.answered_at.is_(None)))
    if waiting >= MAX_OPEN_REQUESTS:
        raise LetterError(429, f"{MAX_OPEN_REQUESTS} forms already wait for Claude. Ask Claude to answer them, "
                               "or wait a day.")
    request = Claude_Request(
        id=uuid.uuid4(), applicant_id=applicant_id, page_url=page_url or "", company=company, title=title,
        posting=posting, questions=[], answers={}, wants_cover_letter=True,
    )
    db.add(request)
    await db.flush()
    row = Cover_Letter(
        id=uuid.uuid4(), applicant_id=applicant_id, name=await _name(db, applicant_id, company, title), source="claude",
        job_id=job.id if job else None, company=company, title=title, page_url=page_url or None, text="",
        status="pending", claude_request_id=request.id,
    )
    db.add(row)
    await db.flush()
    return row


async def save_claude_letter(db: AsyncSession, applicant_id: uuid.UUID, request: Claude_Request) -> Cover_Letter:
    """The MCP tool `save_cover_letter` also lands the letter in the library:
    one row per request. A pending row made by `generate` is filled; a form
    sent from the extension's Ask Claude gets a new row, linked to the listed
    posting at its page address when there is one."""
    text = (request.cover_letter or "").strip()
    row = await queries.by_request(db, applicant_id, request.id)
    if row is None:
        job_id = None
        if request.page_url:
            job_id = await db.scalar(select(Job_Post.id).where(
                or_(Job_Post.apply_url == request.page_url, Job_Post.form_url.in_(helper.named_form_links(request.page_url))),
                postings.LISTED,
            ).order_by(Job_Post.id).limit(1))
        row = Cover_Letter(
            id=uuid.uuid4(), applicant_id=applicant_id, name=await _name(db, applicant_id, request.company, request.title),
            source="claude", job_id=job_id, company=request.company, title=request.title,
            page_url=request.page_url or None, claude_request_id=request.id,
        )
        db.add(row)
    row.text, row.status, row.error, row.edited = text, "ready", None, False
    await db.flush()
    return row
