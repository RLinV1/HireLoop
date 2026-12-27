"""
One Tailor run, in two halves the local model and the applicant's own Claude
share (docs/tailor_resume.md): `prepare` does every check and reads the
resume, the posting and its keywords; `save` applies a model's reading
under the truth rule and saves the posting's tailored resume. The router
(`routers/tailor.py`) puts the stack's model between them; with My Claude
(Settings > AI Models) it saves a `tailor_requests` row instead, and the MCP
tool `save_tailored_resume` (`connector/hireloop.py`) calls `save` with
Claude's reading (`finish_claude`). Both raise `Refused` with the status and
message the HTTP route answers. Services flush; `save` commits, since a
second first run must be told apart by its IntegrityError.
"""

import datetime
import logging
import re
import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM, ScoutUnavailable

from app.config import get_settings
from app.models.ai_settings import AI_Preference
from app.models.built_resume import Built_Resume
from app.models.jobs import Job_Post
from app.models.tailor_requests import Tailor_Request
from app.queries import applications
from app.schemas.built_resume import BuiltResumeResponse
from app.schemas.tailor import TailorReading, TailorRun, TailorRunResult, TailorSource
from app.services import built_resumes, keywords, postings, tailor
from app.services.ai_messages import AIMessages
from app.services.bank import Bank, NotFound, load_bank
from app.services.postings import AddedJob
from app.services.resume_view import Choices, ResumeView, build_view

logger = logging.getLogger(__name__)

EMPTY_BANK = "Your experience bank is empty. Add what you did first, then Tailor."
ALREADY_TAILORED = "Another run for this posting saved first. Open its tailored resume to see it."
OWN_SOURCE = "Tailor starts from another resume, not this posting's tailored one. Pick the resume you started from."
NOTHING_READ = (
    "HireLoop couldn't read anything from this resume. Pick another, or add what you did on Experiences first."
)
POSTING_CHANGED = "The job posting changed after this Tailor run was asked for. Press Tailor Resume in HireLoop again."
RESUME_CHANGED = (
    "The resume changed after this Tailor run was asked for, so its bullets no longer match. "
    "Press Tailor Resume in HireLoop again."
)
AI = AIMessages(
    spent="You've used today's Tailor runs. They reset at midnight UTC.",
    offline="Tailor can't reach HireLoop's AI right now. Try again in a minute.",
    lost="Tailor couldn't make sense of the AI's answer. Try again.",
)
# A run waits this long for Claude; older ones are no longer handed out.
CLAUDE_WAIT = datetime.timedelta(hours=24)
# Pending Claude runs one applicant may have at once.
MAX_OPEN_REQUESTS = 10


class Refused(Exception):
    """A refusal the router turns into an HTTP error (and the MCP tool into
    a tool error)."""

    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


@dataclass
class Prepared:
    """What a run read before the model call. `save` reads it again, so the
    rank, the prompt, the proposals and the match agree."""

    job: Job_Post | AddedJob
    existing: Built_Resume | None
    source: Choices
    template: str
    page_settings: dict
    bank: Bank
    found: list[keywords.Keyword]
    view: ResumeView
    ranks: dict[uuid.UUID, float]
    matched: list[keywords.Keyword]
    missing: list[keywords.Keyword]
    picked: list[str]

    def prompt(self) -> list[dict[str, str]]:
        return tailor.prompt(self.job, self.found, self.view, self.ranks, self.picked)


def own(body: TailorSource) -> list[uuid.UUID]:
    """The built source whose resume-local skills the run reads, if any."""
    return [body.built_resume_id] if body.built_resume_id else []


async def posting(session: AsyncSession, applicant_id: uuid.UUID, posting_id: uuid.UUID) -> Job_Post | AddedJob:
    job = await postings.for_resume(session, posting_id, applicant_id)
    if job is None:
        raise Refused(404, "Job posting not found")
    return job


async def source_of(session: AsyncSession, applicant_id: uuid.UUID, body: TailorSource) -> tuple[Choices, str, dict]:
    """The picked resume's choices, and the template and page settings a new
    tailored resume takes: a built resume's own, else the defaults (an upload
    has none)."""
    try:
        if body.built_resume_id is not None:
            resume = await built_resumes.get_resume(session, applicant_id, body.built_resume_id)
            return await built_resumes.load_choices(session, resume.id), resume.template, resume.page_settings
        assert body.uploaded_resume_id is not None  # TailorSource checks one is given
        choices = await tailor.upload_source(session, applicant_id, body.uploaded_resume_id)
        return choices, built_resumes.DEFAULT_TEMPLATE, {}
    except NotFound:
        raise Refused(404, "Resume not found")
    except tailor.NothingRead:
        raise Refused(409, NOTHING_READ)


async def writer(session: AsyncSession, applicant_id: uuid.UUID) -> str:
    """Who writes the run: `local` (the stack's model) or `claude` (the
    applicant's own, over MCP), from Settings > AI Models."""
    pref = await session.get(AI_Preference, applicant_id)
    return pref.writer if pref else "local"


async def prepare(
    session: AsyncSession, applicant_id: uuid.UUID, body: TailorRun, keywords_llm: LLM | None,
) -> Prepared:
    """Every check before the model call, and what the run reads. Commits a
    keyword extraction it made (the posting's cache, kept even if the run
    fails). `keywords_llm` may be None when the keywords must be cached
    already (a Claude run's save: its ask cached them)."""
    job = await posting(session, applicant_id, body.job_posting_id)
    # One tailored resume per posting: a second run replaces it in place.
    existing = await built_resumes.tailored_for(session, applicant_id, job.id)
    if existing is not None and body.built_resume_id == existing.id:
        # It would read the lines it is about to clear.
        raise Refused(422, OWN_SOURCE)
    # Before the bank loads: an uploaded source that owns nothing is read into it.
    source, template, page_settings = await source_of(session, applicant_id, body)
    bank = await load_bank(session, applicant_id, local_to=own(body))
    if not bank.entries:
        raise Refused(409, EMPTY_BANK)
    if keywords_llm is None:
        found = keywords.cached(job)
        if found is None:
            raise Refused(409, POSTING_CHANGED)
    else:
        try:
            found, extracted = await keywords.ensure(job, keywords_llm)
        except ScoutUnavailable as exc:
            raise Refused(503, AI.failure(exc)) from exc
        if extracted:
            await session.commit()
    view = build_view(bank, source)
    ranks = await tailor.rank_bullets(session, view, tailor.posting_text(job, found))
    matched, missing = keywords.match(view, found)
    # Only missing keywords can be picked: any other name is ignored.
    asked = {name.casefold() for name in body.skills}
    picked = [k.keyword for k in missing if k.keyword.casefold() in asked]
    return Prepared(job, existing, source, template, page_settings, bank, found, view, ranks, matched, missing,
                    picked)


async def save(
    session: AsyncSession, applicant_id: uuid.UUID, full_name: str, prep: Prepared, reading: TailorReading,
) -> TailorRunResult:
    """Apply `reading` and save it as the posting's one tailored resume, with
    the job on the Tracker as saved, in one commit."""
    bank, view, source, job = prep.bank, prep.view, prep.source, prep.job
    known = tailor.known(view, prep.picked, prep.matched)
    changes, dropped = tailor.propose(bank, view, reading, prep.ranks, prep.found, known)

    # Saved with no confirmation: the editor marks each change and reverts it.
    # A posting's tailored resume is replaced in place, so its id, its name
    # (perhaps renamed) and its star stay.
    if prep.existing is not None:
        resume = prep.existing
        await tailor.clear_run(session, resume.id)
    else:
        resume = Built_Resume(
            id=uuid.uuid4(), applicant_id=applicant_id, name=name(full_name, job), template=prep.template,
            page_settings=prep.page_settings, job_posting_id=job.id)
        session.add(resume)
        await session.flush()
    try:
        variants = await tailor.save_variants(session, bank, job.id, changes, known, prep.found)
    except tailor.BreaksTruthRule as exc:
        await session.rollback()
        raise Refused(422, str(exc))
    choices = tailor.with_changes(bank, source, changes, variants)
    placed = tailor.place_skills(view, prep.picked, reading.placements)
    choices, new = await tailor.place_on(session, applicant_id, resume.id, choices, placed)
    await built_resumes.write_choices(session, resume.id, choices)
    # The job goes on the Tracker as saved, in the same commit (KAN-217). A
    # job already queued or applied keeps its stage.
    await applications.keep_saved(session, applicant_id, job.id)
    try:
        await session.commit()
    except IntegrityError:
        # Two first runs at once: the other saved first (one per posting).
        await session.rollback()
        raise Refused(409, ALREADY_TAILORED)
    except SQLAlchemyError:
        await session.rollback()
        logger.exception("Failed to save the tailored resume")
        raise Refused(500, "Failed to save the tailored resume")

    await session.refresh(resume)
    tailored = await load_bank(session, applicant_id, local_to=[resume.id])
    after_matched, after_missing = keywords.match(build_view(tailored, choices), prep.found)
    default_id = await built_resumes.default_built_id(session, applicant_id)
    return TailorRunResult(
        resume=BuiltResumeResponse(
            id=resume.id, name=resume.name, template=resume.template, job_posting_id=resume.job_posting_id,
            is_default=resume.id == default_id, created_at=resume.created_at,
            edited_at=resume.updated_at, posting_title=job.title, posting_company=job.company_name,
            posting_logo_url=job.company_logo_url, posting_company_domain=job.company_domain,
        ),
        weak_match=tailor.weak_match(job),
        matched=prep.matched,
        missing=prep.missing,
        after_matched=after_matched,
        after_missing=after_missing,
        edits=tailor.edits(view, source, changes, variants, placed, new),
        dropped=dropped,
        uses_left=get_settings().ai_tailor_cap,  # KAN-319: the Tailor limit is lifted
    )


# --- Tailor with my Claude ---------------------------------------------------


def _handles(view: ResumeView) -> dict[str, str]:
    return {k: str(v) for k, v in tailor.handles(view).items()}


async def ask_claude(
    session: AsyncSession, applicant_id: uuid.UUID, body: TailorRun, prep: Prepared,
) -> Tailor_Request:
    """Leave the run for the applicant's own Claude: its prompt and the
    handles it names. Flushes; the router commits."""
    since = datetime.datetime.now(datetime.UTC) - CLAUDE_WAIT
    waiting = (await session.scalars(
        select(Tailor_Request.id).where(
            Tailor_Request.applicant_id == applicant_id, Tailor_Request.status == "pending",
            Tailor_Request.created_at > since)
    )).all()
    if len(waiting) >= MAX_OPEN_REQUESTS:
        raise Refused(429, f"{MAX_OPEN_REQUESTS} Tailor runs already wait for your Claude. Ask Claude to finish them "
                           "first.")
    row = Tailor_Request(
        id=uuid.uuid4(), applicant_id=applicant_id, job_posting_id=prep.job.id,
        built_resume_id=body.built_resume_id, uploaded_resume_id=body.uploaded_resume_id,
        skills=list(body.skills), prompt=prep.prompt(), handles=_handles(prep.view), status="pending",
    )
    session.add(row)
    await session.flush()
    return row


def run_of(row: Tailor_Request) -> TailorRun:
    return TailorRun(job_posting_id=row.job_posting_id, built_resume_id=row.built_resume_id,
                     uploaded_resume_id=row.uploaded_resume_id, skills=list(row.skills))


async def finish_claude(
    session: AsyncSession, row: Tailor_Request, full_name: str, reading: TailorReading,
) -> TailorRunResult:
    """Apply Claude's reading to a pending row and keep the result on it.
    A refusal marks the row failed, with the message, and raises it."""
    applicant_id, row_id = row.applicant_id, row.id
    try:
        prep = await prepare(session, applicant_id, run_of(row), None)
        if _handles(prep.view) != row.handles:
            raise Refused(409, RESUME_CHANGED)
        result = await save(session, applicant_id, full_name, prep, reading)
    except Refused as exc:
        await session.rollback()
        failed = await session.get(Tailor_Request, row_id)
        if failed is not None:
            failed.status, failed.error = "failed", exc.detail
            failed.answered_at = datetime.datetime.now(datetime.UTC)
            await session.commit()
        raise
    done = await session.get(Tailor_Request, row_id)
    assert done is not None
    done.status, done.error = "done", None
    done.result = result.model_dump(mode="json")
    done.answered_at = datetime.datetime.now(datetime.UTC)
    await session.commit()
    return result


# A bracketed part of a title, with the space before it: "(Seattle, WA)",
# "[Remote]", "{2027}". Basic on purpose: a nested or unclosed bracket stays.
_BRACKETED = re.compile(r"\s*(\([^()]*\)|\[[^\[\]]*\]|\{[^{}]*\})")
# The name's cap: what Rename accepts (`schemas/built_resume.py`'s `Name`).
_NAME_LIMIT = 80


def name(student: str, job: Job_Post | AddedJob) -> str:
    """The tailored resume's default name, "{student} {company} {title}
    Resume", the title without its bracketed parts. Over the cap, the title
    is cut, so the name still ends in "Resume"."""
    title = " ".join(_BRACKETED.sub("", job.title).split()) or job.title.strip()
    lead = " ".join(part for part in (student.strip(), (job.company_name or "").strip()) if part)
    room = _NAME_LIMIT - len(" Resume") - (len(lead) + 1 if lead else 0)
    return " ".join(part for part in (lead, title[: max(room, 0)].rstrip(), "Resume") if part)
