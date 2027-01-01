import asyncio
import contextlib
import datetime
import hashlib
import json
import logging
import uuid
from collections.abc import AsyncIterator, Iterable
from typing import Any
from urllib.parse import quote

import httpx
from sqlalchemy import and_, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_sessionmaker
from app.models.application_events import Application_Event
from app.models.applications import Job_Application
from app.models.calendar_connection import CalendarConnection
from app.models.dto import (
    application_event_kind,
    application_event_source,
    application_event_status,
    application_stage,
)
from app.models.jobs import Job_Post
from app.services import gmail
from app.services.postings import typed_text

logger = logging.getLogger(__name__)

SCOPE = "https://www.googleapis.com/auth/calendar.app.created"
CALENDARS_URL = "https://www.googleapis.com/calendar/v3/calendars"
NAME = "HireLoop"
EVERY = datetime.timedelta(minutes=2)
AFTER_ERROR = datetime.timedelta(minutes=15)
POLL_SECONDS = 30
MOST_WRITES = 100
KINDS = (application_event_kind.interview, application_event_kind.assessment, application_event_kind.other)
LOST = "Google no longer accepts HireLoop's sign-in. Connect Google Calendar again."


class CalendarGone(Exception):
    pass


def available() -> bool:
    return gmail.oauth_available() and get_settings().google_calendar_enabled


def oauth_url(applicant_id: uuid.UUID) -> str:
    if not available():
        raise gmail.GmailNotConfigured("Google Calendar is not set up on this server.")
    return gmail.consent_url(applicant_id, [SCOPE], "calendar")


def read_state(state: str) -> uuid.UUID:
    return uuid.UUID(gmail.state_claims(state, "calendar")["sub"])


async def exchange_code(code: str) -> tuple[str, str]:
    refresh, address, scopes = await gmail.trade_code(code)
    if SCOPE not in scopes:
        raise gmail.GmailRefused("Allow HireLoop to make its own calendar when Google asks, then try again.")
    return refresh, address.lower()


def _job(app: Any) -> str:
    return " at ".join(part for part in (app.title, app.company) if part) or "a job"


def _entry(
    app: Any, name: str, *, day: datetime.date | None = None, at: datetime.datetime | None = None,
    ends_at: datetime.datetime | None = None, note: str | None = None, link: str | None = None,
) -> dict:
    page = f"{get_settings().web_url.rstrip('/')}/applications/{app.job_id}"
    entry: dict = {
        "status": "confirmed",
        "summary": " ".join(f"{name}: {_job(app)}".split())[:300],
        "description": "\n\n".join(part for part in (note, page) if part),
    }
    if link:
        entry["location"] = link
    if at is not None:
        entry["start"] = {"dateTime": at.isoformat()}
        entry["end"] = {"dateTime": (ends_at or at + datetime.timedelta(hours=1)).isoformat()}
        minutes = 30
    else:
        entry["start"] = {"date": day.isoformat()}
        entry["end"] = {"date": (day + datetime.timedelta(days=1)).isoformat()}
        entry["transparency"] = "transparent"
        minutes = 15 * 60
    entry["reminders"] = {"useDefault": False, "overrides": [{"method": "popup", "minutes": minutes}]}
    return entry


def entries(
    applications: Iterable[Any], events: Iterable[Any], synced: set[str], today: datetime.date
) -> dict[str, dict]:
    apps = {app.job_id: app for app in applications}
    found: dict[str, tuple[datetime.date, dict]] = {}
    for app in apps.values():
        if app.apply_by and app.applied_at is None:
            found[f"{app.job_id.hex}a"] = app.apply_by, _entry(app, "Apply By", day=app.apply_by)
        answer_by = (app.offer or {}).get("answer_by")
        if answer_by and app.stage == application_stage.offer:
            day = datetime.date.fromisoformat(answer_by)
            found[f"{app.job_id.hex}b"] = day, _entry(app, "Answer By", day=day)
    for event in events:
        app = apps.get(event.job_id)
        if app is None:
            continue
        found[event.id.hex] = event.on_day or event.at.date(), _entry(
            app, event.title, day=event.on_day, at=event.at, ends_at=event.ends_at, note=event.note,
            link=event.meeting_url)
    return {key: entry for key, (day, entry) in found.items() if day >= today or key in synced}


def _print(entry: dict) -> str:
    return hashlib.sha256(json.dumps(entry, sort_keys=True).encode()).hexdigest()[:16]


def changes(wanted: dict[str, dict], synced: dict[str, str]) -> list[str]:
    return [key for key, entry in wanted.items() if synced.get(key) != _print(entry)] + [
        key for key in synced if key not in wanted]


def _calendar_url(calendar_id: str) -> str:
    return f"{CALENDARS_URL}/{quote(calendar_id, safe='')}"


def _refusal(status: int) -> str:
    if status == 403:
        return "Google Calendar refused the change (403). The Calendar API may be off for this server."
    return f"Google Calendar refused the change ({status})."


async def send(
    client: httpx.AsyncClient, access: str, calendar_id: str, wanted: dict[str, dict], synced: dict[str, str]
) -> tuple[dict[str, str], str | None]:
    events = f"{_calendar_url(calendar_id)}/events"
    headers = {"Authorization": f"Bearer {access}"}
    sent = dict(synced)

    async def insert(key: str) -> int:
        reply = await client.post(events, json={"id": key, **wanted[key]}, headers=headers)
        if reply.status_code == 404:
            raise CalendarGone
        return reply.status_code

    async def replace(key: str) -> int:
        return (await client.put(f"{events}/{key}", json=wanted[key], headers=headers)).status_code

    for key in changes(wanted, synced)[:MOST_WRITES]:
        try:
            if key not in wanted:
                status = (await client.delete(f"{events}/{key}", headers=headers)).status_code
                if status not in (200, 204, 404, 410):
                    return sent, _refusal(status)
                del sent[key]
                continue
            status = await (replace(key) if key in synced else insert(key))
            if status == 409:
                status = await replace(key)
            elif status == 404:
                status = await insert(key)
        except httpx.HTTPError:
            return sent, "Google could not be reached."
        if status != 200:
            return sent, _refusal(status)
        sent[key] = _print(wanted[key])
    return sent, None


async def _make_calendar(client: httpx.AsyncClient, access: str) -> str:
    try:
        reply = await client.post(
            CALENDARS_URL, json={"summary": NAME, "description": "Interviews and deadlines from HireLoop."},
            headers={"Authorization": f"Bearer {access}"})
    except httpx.HTTPError:
        raise gmail.GmailRefused("Google could not be reached.") from None
    if reply.status_code != 200:
        raise gmail.GmailRefused(_refusal(reply.status_code))
    try:
        made = reply.json()["id"]
    except (ValueError, KeyError, TypeError):
        raise gmail.GmailRefused("Google sent an unexpected reply.") from None
    return str(made)


async def _applications(db: AsyncSession, applicant_id: uuid.UUID) -> list[Any]:
    return list((await db.execute(
        select(
            Job_Application.job_id, Job_Application.stage, Job_Application.applied_at, Job_Application.apply_by,
            Job_Application.offer, typed_text(Job_Post.company_name, Job_Application.company_name).label("company"),
            typed_text(Job_Post.title, Job_Application.title).label("title"))
        .join(Job_Post, Job_Post.id == Job_Application.job_id)
        .where(Job_Application.applicant_id == applicant_id, Job_Application.stage != application_stage.skipped)
    )).all())


async def _events(db: AsyncSession, applicant_id: uuid.UUID) -> list[Application_Event]:
    return list((await db.scalars(select(Application_Event).where(
        Application_Event.applicant_id == applicant_id,
        Application_Event.source == application_event_source.manual,
        Application_Event.status == application_event_status.accepted,
        Application_Event.kind.in_(KINDS)))).all())


async def sync(applicant_id: uuid.UUID) -> None:
    async with get_sessionmaker()() as db:
        row = await db.get(CalendarConnection, applicant_id)
        if row is None or row.needs_sign_in:
            return
        secret, calendar_id, synced, failed = row.secret, row.calendar_id, dict(row.synced), row.last_error
        today = (datetime.datetime.now(datetime.UTC) - datetime.timedelta(hours=12)).date()
        wanted = entries(
            await _applications(db, applicant_id), await _events(db, applicant_id), set(synced), today)

    async def record(**values: Any) -> None:
        async with get_sessionmaker()() as db:
            await db.execute(update(CalendarConnection).where(
                CalendarConnection.applicant_id == applicant_id, CalendarConnection.secret == secret).values(**values))
            await db.commit()

    try:
        if calendar_id and not changes(wanted, synced):
            return await record(last_error=None) if failed else None
        try:
            access = await gmail.access_token(gmail.decrypt(secret))
        except gmail.GmailPermissionLost:
            return await record(needs_sign_in=True, last_error=LOST)
        async with gmail._http() as client:
            if calendar_id is None:
                calendar_id, synced = await _make_calendar(client, access), {}
                await record(calendar_id=calendar_id, synced={})
            try:
                sent, error = await send(client, access, calendar_id, wanted, synced)
            except CalendarGone:
                return await record(calendar_id=None, synced={}, last_error=None)
        await record(synced=sent, last_error=error)
    except (gmail.GmailRefused, gmail.GmailNotConfigured) as exc:
        error = str(exc)
        await record(last_error=error[:gmail.ERROR_MAX])
    except Exception as exc:
        error = f"Updating Google Calendar failed ({type(exc).__name__})."
        await record(last_error=error)
    if error:
        logger.warning("google calendar for %s failed: %s", applicant_id, error)


async def remove_calendar(secret: str, calendar_id: str | None) -> bool:
    if calendar_id is None:
        return True
    try:
        access = await gmail.access_token(gmail.decrypt(secret))
        async with gmail._http() as client:
            reply = await client.delete(_calendar_url(calendar_id), headers={"Authorization": f"Bearer {access}"})
    except (gmail.GmailRefused, gmail.GmailNotConfigured, httpx.HTTPError) as exc:
        logger.info("google calendar removal failed: %s", type(exc).__name__)
        return False
    return reply.status_code in (200, 204, 404, 410)


async def uses_account(db: AsyncSession, applicant_id: uuid.UUID, address: str | None) -> bool:
    row = await db.get(CalendarConnection, applicant_id)
    return row is not None and not row.needs_sign_in and row.address == (address or "").lower()


async def claim(db: AsyncSession) -> uuid.UUID | None:
    now = datetime.datetime.now(datetime.UTC)
    row = CalendarConnection
    due = and_(row.needs_sign_in.is_(False), or_(
        row.checked_at.is_(None),
        and_(row.last_error.is_(None), row.checked_at < now - EVERY),
        row.checked_at < now - AFTER_ERROR))
    first = select(row.applicant_id).where(due).order_by(row.checked_at.nulls_first()).limit(1)
    claimed = await db.scalar(
        update(row).where(due, row.applicant_id == first.scalar_subquery())
        .values(checked_at=now).returning(row.applicant_id))
    await db.commit()
    return claimed


async def _keep_current() -> None:
    while True:
        await asyncio.sleep(POLL_SECONDS)
        try:
            while True:
                async with get_sessionmaker()() as db:
                    applicant_id = await claim(db)
                if applicant_id is None:
                    break
                await sync(applicant_id)
        except Exception as exc:
            logger.warning("google calendar checks failed: %s", type(exc).__name__)


@contextlib.asynccontextmanager
async def running() -> AsyncIterator[None]:
    task = asyncio.create_task(_keep_current()) if available() else None
    try:
        yield
    finally:
        if task:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
