import asyncio
import base64
import binascii
import contextlib
import datetime
import logging
import re
import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from email.utils import parseaddr

import httpx
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_sessionmaker
from app.models.application_events import Application_Event
from app.models.applications import Job_Application
from app.models.dto import (
    APPLIED_STAGES,
    application_event_kind,
    application_event_source,
    application_event_status,
    application_stage,
)
from app.models.gmail_connection import GmailConnection
from app.models.jobs import Job_Post
from app.queries.tracker import NewEvent, file_email
from app.services import gmail
from app.services.page_fetch import text_of
from app.services.postings import typed_logo, typed_text

logger = logging.getLogger(__name__)

MESSAGES_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages"
EVERY = datetime.timedelta(minutes=15)
POLL_SECONDS = 60
FIRST_LOOK = datetime.timedelta(days=30)
OVERLAP = datetime.timedelta(hours=1)
MOST_MESSAGES = 200
SENTENCE_MAX = 300
HTML_MAX = 500_000
HIRING_SYSTEMS = (
    "greenhouse.io", "greenhouse-mail.io", "lever.co", "ashbyhq.com", "myworkday.com", "workablemail.com",
    "smartrecruiters.com", "icims.com", "jobvite.com", "bamboohr.com", "rippling.com",
)
QUERY = (
    "-from:me -in:chats -category:promotions -category:social "
    f"{{from:({' OR '.join(HIRING_SYSTEMS)}) "
    'subject:(application OR applying OR applied OR candidacy OR "your interest")}'
)
EARLY = datetime.timedelta(days=1)

_IF = re.compile(r"\b(if|whether|unless|until|should you|in the event|in case)\b", re.IGNORECASE)
_REJECTED = re.compile(
    r"\b(not|cannot|unable|\w+n't)( \w+){0,4} (move|moving|proceed|proceeding|progress|progressing|go|going)\b"
    r"( you| your \w+)? (forward|ahead|further|with)\b"
    r"|\b(move|moving|proceed|proceeding|go|going)( forward| ahead)? with (other|another|different) "
    r"|\b(pursue|pursuing|selected|chosen) (other|another|different) (candidate|applicant)"
    r"|\bno longer (being |under )?consider"
    r"|\b(position|role) (has been|was) (already )?filled\b"
    r"|\b(you|your (application|candidacy|profile|resume)) "
    r"((were|was|are|is)( not|n't)|(have|has)( not|n't) been) selected\b"
    r"|\bregret to inform\b", re.IGNORECASE)
_CONFIRMED = re.compile(
    r"\bthank(s| you)( so much| very much)? for (applying|submitting|your application)\b"
    r"|\breceived your (job )?application\b"
    r"|\bapplication (has been|was) (successfully )?(received|submitted)\b", re.IGNORECASE)
_MORE = re.compile(
    r"\b(invite you|(like|love|want|happy) to (schedule|set up|invite|speak|chat|meet|offer)|pleased to offer"
    r"|complete (the|this|your|an) .{0,40}assessment)\b", re.IGNORECASE)
_QUOTED = re.compile(r"^(On .{5,200}wrote:|-+ ?(Original|Forwarded) Message ?-+|>.*)", re.MULTILINE | re.DOTALL | re.IGNORECASE)
_AFTER_NAME = re.compile(
    r"application|applicant|candidate|career|recruit|talent|hiring|team|jobs?\b|hr\b|people|position|role|update|interview"
    r"|inc\b|llc\b|ltd\b|corp|co\b|company|gmbh\b|plc\b|limited", re.IGNORECASE)
_LEGAL = re.compile(r"[\s,.]+(inc|llc|ltd|corp|corporation|co|company|gmbh|plc|limited)\.?$", re.IGNORECASE)


@dataclass(frozen=True)
class Email:
    id: str
    sender: str
    subject: str
    body: str
    at: datetime.datetime
    markup: str = field(default="", repr=False)


@dataclass(frozen=True)
class Tracked:
    job_id: uuid.UUID
    company: str
    title: str
    domain: str | None
    stage: application_stage
    since: datetime.datetime
    url: str = ""


def available() -> bool:
    return gmail.oauth_available() and not get_settings().hireloop_hosted


def classify(message: Email) -> tuple[application_event_kind, str] | None:
    body = _QUOTED.split(message.body.replace("\r\n", "\n").replace("’", "'"), maxsplit=1)[0]
    parts = re.split(r"(?<=[.!?])\s+|\n\s*\n", body)
    said = [one for one in (" ".join(part.split()) for part in [*parts, message.subject]) if one and not _IF.search(one)]
    for words in said:
        if _REJECTED.search(words):
            return application_event_kind.rejection, words[:SENTENCE_MAX]
    if any(_MORE.search(words) for words in said):
        return None
    for words in said:
        if _CONFIRMED.search(words):
            return application_event_kind.confirmation, words[:SENTENCE_MAX]
    return None


def _plain(words: str) -> str:
    return f" {' '.join(re.findall(r'[^\W_]+', words.casefold()))} "


def _names(company: str, words: str) -> bool:
    if not company:
        return False
    for found in re.finditer(rf"(?<!\w){re.escape(company)}(?!\w)(?P<rest>.*)", words, re.IGNORECASE | re.DOTALL):
        after = re.match(r" ([A-Z0-9]\w*)", found["rest"])
        if after is None or _AFTER_NAME.match(after[1]):
            return True
    return False


def fits(kind: application_event_kind, message: Email, job: Tracked) -> bool:
    if kind == application_event_kind.rejection and job.stage not in APPLIED_STAGES:
        return False
    return message.at >= job.since - EARLY


def _from_a_system(host: str) -> bool:
    return any(host == one or host.endswith(f".{one}") for one in HIRING_SYSTEMS)


def same_company(message: Email, job: Tracked) -> bool:
    name, address = parseaddr(message.sender)
    host = address.rpartition("@")[2].lower()
    company = _LEGAL.sub("", job.company).strip()
    domain = (job.domain or "").lower().removeprefix("www.")
    return (_names(company, name) or _names(company, message.subject)) or (
        bool(domain) and not _from_a_system(host) and (host == domain or host.endswith(f".{domain}")))


def match(message: Email, tracked: list[Tracked]) -> Tracked | None:
    found = [job for job in tracked if same_company(message, job)]
    if len(found) > 1:
        everything = _plain(f"{message.subject} | {message.body}")
        found = [job for job in found if job.title.strip() and _plain(job.title) in everything]
    return found[0] if len(found) == 1 else None


def _text(payload: dict, kind: str) -> str:
    if payload.get("mimeType") == kind:
        data = (payload.get("body") or {}).get("data") or ""
        with contextlib.suppress(binascii.Error, ValueError):
            return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4)).decode("utf-8", "replace")
        return ""
    return "\n".join(filter(None, (_text(part, kind) for part in payload.get("parts") or [])))


def parse(message: dict) -> Email | None:
    payload = message.get("payload") or {}
    headers = {h["name"].lower(): h["value"] for h in payload.get("headers") or []}
    if not message.get("internalDate"):
        return None
    body = _text(payload, "text/plain")
    markup = " ".join(_text(payload, "text/html")[:HTML_MAX].split())
    if not body.strip():
        body = text_of(markup).replace("\n", "\n\n")
    return Email(
        id=message["id"], sender=headers.get("from", ""), subject=headers.get("subject", ""), body=body[:50_000], markup=markup,
        at=datetime.datetime.fromtimestamp(int(message["internalDate"]) / 1000, datetime.UTC))


async def _get(client: httpx.AsyncClient, url: str, access: str, params: dict) -> dict:
    try:
        answer = await client.get(url, params=params, headers={"Authorization": f"Bearer {access}"})
    except httpx.HTTPError:
        raise gmail.GmailRefused("Gmail could not be reached.") from None
    if answer.status_code == 401 or (answer.status_code == 403 and "LimitExceeded" not in answer.text):
        raise gmail.GmailPermissionLost(
            "Gmail no longer lets HireLoop read. Turn it on again in Settings > Notifications.")
    if answer.status_code != 200:
        raise gmail.GmailRefused(f"Gmail refused the read ({answer.status_code}).")
    return answer.json()


async def _new_messages(
    access: str, since: datetime.datetime, known: set[str], *, query: str = QUERY, most: int = MOST_MESSAGES,
) -> AsyncIterator[Email]:
    async with gmail._http() as client:
        ids: list[str] = []
        params = {"q": f"after:{int(since.timestamp())} {query}", "maxResults": 100}
        while len(ids) < most:
            page = await _get(client, MESSAGES_URL, access, params)
            ids += [one["id"] for one in page.get("messages") or []]
            if not page.get("nextPageToken"):
                break
            params = params | {"pageToken": page["nextPageToken"]}
        for one in reversed(ids[:most]):
            if one not in known:
                message = await asyncio.to_thread(
                    parse, await _get(client, f"{MESSAGES_URL}/{one}", access, {"format": "full"}))
                if message is not None:
                    yield message


async def _tracked(db: AsyncSession, applicant_id: uuid.UUID) -> list[Tracked]:
    rows = await db.execute(
        select(
            Job_Application.job_id, typed_text(Job_Post.company_name, Job_Application.company_name),
            typed_text(Job_Post.title, Job_Application.title), typed_logo(Job_Post.company_domain),
            Job_Application.stage, func.coalesce(Job_Application.applied_at, Job_Application.created_at),
            Job_Post.apply_url)
        .join(Job_Post, Job_Post.id == Job_Application.job_id)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.stage != application_stage.skipped))
    return [Tracked(job_id, company or "", title or "", domain, stage, since, url or "")
            for job_id, company, title, domain, stage, since, url in rows]


async def check(db: AsyncSession, row: GmailConnection) -> int:
    applicant_id, started = row.applicant_id, datetime.datetime.now(datetime.UTC)
    since = row.read_through - OVERLAP if row.read_through else started - FIRST_LOOK
    tracked = await _tracked(db, applicant_id)
    if not tracked:
        return 0
    known = set((await db.scalars(select(Application_Event.gmail_message_id).where(
        Application_Event.applicant_id == applicant_id, Application_Event.gmail_message_id.is_not(None)))).all())
    refresh = gmail.decrypt(row.secret)
    await db.commit()
    found = 0
    async for message in _new_messages(await gmail.access_token(refresh), since, known):
        said = classify(message)
        job = match(message, tracked) if said else None
        if said is None or job is None or not fits(said[0], message, job):
            continue
        on = await db.scalar(select(GmailConnection.read_replies).where(
            GmailConnection.applicant_id == applicant_id).with_for_update())
        if not on:
            await db.rollback()
            return found
        try:
            event = await file_email(db, applicant_id, job.job_id, NewEvent(
                kind=said[0], title=(message.subject.strip() or "No subject")[:200], at=message.at, on_day=None,
                note=said[1], meeting_url=None, sender=message.sender[:200], gmail_message_id=message.id))
        except IntegrityError:
            await db.rollback()
            continue
        found += event.status == application_event_status.proposed
    await db.execute(update(GmailConnection).where(GmailConnection.applicant_id == applicant_id).values(
        read_through=started, read_error=None))
    await db.commit()
    return found


async def check_and_record(applicant_id: uuid.UUID) -> tuple[int, str | None]:
    async with get_sessionmaker()() as db:
        try:
            row = await db.get(GmailConnection, applicant_id)
            return (await check(db, row), None) if row and row.read_replies else (0, None)
        except (gmail.GmailRefused, gmail.GmailNotConfigured) as exc:
            error = str(exc)[:gmail.ERROR_MAX]
        except Exception as exc:
            error = f"Reading Gmail failed ({type(exc).__name__})."
        logger.warning("gmail check for %s failed: %s", applicant_id, error)
        await db.rollback()
        await db.execute(update(GmailConnection).where(GmailConnection.applicant_id == applicant_id).values(
            read_error=error))
        await db.commit()
        return 0, error


async def claim(db: AsyncSession, wait: datetime.timedelta, applicant_id: uuid.UUID | None = None) -> list[uuid.UUID]:
    now = datetime.datetime.now(datetime.UTC)
    is_due = (
        GmailConnection.read_replies,
        or_(GmailConnection.read_checked_at.is_(None), GmailConnection.read_checked_at < now - wait))
    waiting = select(GmailConnection.applicant_id).where(*is_due).order_by(
        GmailConnection.read_checked_at.nulls_first())
    due = update(GmailConnection).where(*is_due)
    if applicant_id is not None:
        due = due.where(GmailConnection.applicant_id == applicant_id)
    else:
        due = due.where(GmailConnection.applicant_id == waiting.limit(1).scalar_subquery())
    claimed = list((await db.scalars(
        due.values(read_checked_at=now).returning(GmailConnection.applicant_id))).all())
    await db.commit()
    return claimed


async def forget(db: AsyncSession, applicant_id: uuid.UUID) -> None:
    await db.execute(delete(Application_Event).where(
        Application_Event.applicant_id == applicant_id,
        Application_Event.source == application_event_source.gmail,
        Application_Event.status == application_event_status.proposed))


async def _keep_checking() -> None:
    while True:
        await asyncio.sleep(POLL_SECONDS)
        try:
            while True:
                async with get_sessionmaker()() as db:
                    claimed = await claim(db, EVERY)
                if not claimed:
                    break
                await check_and_record(claimed[0])
        except Exception as exc:
            logger.warning("gmail checks failed: %s", type(exc).__name__)


@contextlib.asynccontextmanager
async def running() -> AsyncIterator[None]:
    task = asyncio.create_task(_keep_checking()) if available() else None
    try:
        yield
    finally:
        if task:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
