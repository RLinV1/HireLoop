"""
Per-account daily caps on the extension's writes (KAN-478): fix reports and
job system requests today, any other write later (KAN-476's fill events add
a Capped kind and its setting). Days are UTC; the caps are env settings in
app.config (`<kind>_daily_cap`).

A route calls `take_daily` after it has validated the body and before it
writes, in the same session: the count is one atomic upsert that goes up
only while under the cap, so two requests at once can't both slip past it.
It flushes, never commits: the route's own commit keeps the count and the
row together. At the cap it raises `OverDailyCap`, which app/main.py answers
as a 429 for every route. HireLoop's admins (HIRELOOP_ADMINS, by account id or
profile email) are never capped: they are its developers, whose own runs
write far more than a student's.
"""

import datetime
import uuid
from enum import StrEnum

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.daily_counts import Daily_Count
from app.models.profiles import Applicant_Profile, Company_Membership


class Capped(StrEnum):
    FILL_REPORT = "fill_report"
    JOB_SYSTEM_REQUEST = "job_system_request"
    FILL_EVENT = "fill_event"
    # A job a student added from its form (KAN-515, POST /jobs/added-by-link).
    ADDED_JOB = "added_job"
    # The Fill engine's Rules table (KAN-756, routers/extension_rules.py): a site token, and a fetch with one.
    RULES_TOKEN = "rules_token"
    RULES_FETCH = "rules_fetch"
    # HireLoop Auto Apply's Send report (KAN-837, routers/apply_reports.py).
    APPLY_REPORT = "apply_report"
    # What an application sent (W11, routers/sent_applications.py), and the answers kept while it is in progress.
    SENT_APPLICATION = "sent_application"
    SENT_APPLICATION_DRAFT = "sent_application_draft"
    # A notice email the extension asks for (routers/gmail.py, POST .../gmail/notify).
    GMAIL_NOTICE = "gmail_notice"
    # A test email from Settings (routers/gmail.py, POST .../gmail/test).
    GMAIL_TEST = "gmail_test"


_OPENED = "You've opened a lot of applications today. Try again tomorrow."

# What the 429 says, which the extension shows as it is.
REFUSALS = {
    Capped.FILL_REPORT: "You've sent a lot of reports today. Try again tomorrow.",
    Capped.JOB_SYSTEM_REQUEST: "You've sent a lot of requests today. Try again tomorrow.",
    # Never shown: the extension drops a refused fill event.
    Capped.FILL_EVENT: "This account sent its fill numbers for today.",
    Capped.ADDED_JOB: "You've added a lot of jobs today. Write this answer yourself, or try again tomorrow.",
    Capped.RULES_TOKEN: _OPENED,
    Capped.RULES_FETCH: _OPENED,
    Capped.APPLY_REPORT: "You've sent a lot of reports today. Try again tomorrow.",
    # Never shown: the app keeps the write and sends it after the reset (apply.workit.CapReached).
    Capped.SENT_APPLICATION: "HireLoop kept what your applications sent today. Try again tomorrow.",
    Capped.SENT_APPLICATION_DRAFT: "HireLoop kept the answers of your applications in progress today. Try again tomorrow.",
    # Never shown: /gmail/notify answers sent false instead of a 429.
    Capped.GMAIL_NOTICE: "You've sent a lot of notice emails today. Try again tomorrow.",
    Capped.GMAIL_TEST: "You've sent a lot of test emails today. Try again tomorrow.",
}


class OverDailyCap(Exception):
    """The account is at today's cap for `kind`; str() is the sentence the 429 sends."""

    def __init__(self, kind: Capped):
        super().__init__(REFUSALS[kind])
        self.kind = kind


async def take_daily(db: AsyncSession, account_id: uuid.UUID, kind: Capped) -> None:
    """Counts one `kind` write for the account today; OverDailyCap (nothing counted) once it is at the cap.
    An admin's write is neither counted nor capped."""
    if await _is_admin(db, account_id):
        return
    cap = getattr(get_settings(), f"{kind}_daily_cap")
    table = Daily_Count.__table__
    counted = await db.scalar(
        insert(table)
        .values(account_id=account_id, kind=kind, day=datetime.datetime.now(datetime.UTC).date(), count=1)
        .on_conflict_do_update(
            index_elements=["account_id", "kind", "day"],
            set_={"count": table.c.count + 1},
            where=table.c.count < cap,
        )
        .returning(table.c.count)
    )
    if counted is None or cap < 1:
        raise OverDailyCap(kind)
    await db.flush()


async def _is_admin(db: AsyncSession, account_id: uuid.UUID) -> bool:
    """Whether the account is an admin, by its profile row's flag or HIRELOOP_ADMINS (as deps.is_admin)."""
    owners = set(get_settings().admins)
    if str(account_id).lower() in owners:
        return True
    # The profile row's sign-in email, which get_current_account keeps equal to the token's (as deps.is_admin reads).
    profile = (
        await db.execute(
            select(Applicant_Profile.email, Applicant_Profile.is_admin).where(Applicant_Profile.id == account_id)
        )
    ).one_or_none()
    if profile:
        return profile.is_admin or str(profile.email).lower() in owners
    email = await db.scalar(select(Company_Membership.email).where(Company_Membership.id == account_id))
    return bool(email) and str(email).lower() in owners
