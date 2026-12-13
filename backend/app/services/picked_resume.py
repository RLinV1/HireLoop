"""
The resume a job form gets, and the experience bank as that resume shows it
(docs/extension-resume.md). One place for GET /autofill/me (the fill and the
attached file), POST /autofill/draft and the forms Claude reads through
get_pending_questions, so the AI writes from the same resume the form gets.
ex: Sam picks "Backend resume" in the side panel; the fill, the attached
file and every drafted answer use that resume's entries and skills
"""

import uuid
from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.queries.autofill import posting_for_page, resume_rows
from app.services import autofill as helper
from app.services.autofill import ResumeRow
from app.services.bank import Bank, load_bank
from app.services.built_resumes import load_choices
from app.services.resume_contact import bank_for_resume

ResumeKind = Literal["uploaded", "built"]


async def pick(
    session: AsyncSession,
    applicant_id: uuid.UUID,
    kind: ResumeKind | None = None,
    resume_id: uuid.UUID | None = None,
    page_url: str | None = None,
) -> ResumeRow | None:
    """The resume named, when it is this applicant's; else
    `services/autofill.pick_resume` for the page (tailored to its saved
    posting, else starred, else newest). None with no resume at all."""
    rows = await resume_rows(session, applicant_id)
    named = next((r for r in rows if r.kind == kind and r.id == resume_id), None)
    if named is not None:
        return named
    job = await posting_for_page(session, applicant_id, page_url) if page_url else None
    return helper.pick_resume(rows, job.id if job is not None else None)


async def bank_for(session: AsyncSession, applicant_id: uuid.UUID, picked: ResumeRow | None) -> tuple[Bank, Bank]:
    """(the whole bank, the bank as `picked` shows it). The second is the
    same object as the first when the resume shows no entries, or there is
    no resume, so callers can tell whether the resume narrowed it."""
    bank = await load_bank(session, applicant_id, local_to=[picked.id] if picked and picked.kind == "built" else ())
    if picked is None:
        return bank, bank
    if picked.kind == "uploaded":
        return bank, bank_for_resume(bank, "uploaded", picked.id)
    choices = await load_choices(session, picked.id)
    return bank, bank_for_resume(
        bank, "built", picked.id,
        {i: c.position for i, c in choices.entries.items() if c.shown},
        {i: c.position for i, c in choices.skills.items() if c.shown},
    )
