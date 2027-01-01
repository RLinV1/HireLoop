import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import owned_applicant
from app.models.calendar_connection import CalendarConnection
from app.models.gmail_connection import GmailConnection
from app.schemas.gmail import OAuthComplete, OAuthStart
from app.schemas.google_calendar import CalendarDisconnected, CalendarStatus
from app.services import gmail, google_calendar

log = logging.getLogger(__name__)

router = APIRouter(prefix="/applicants/{applicant_id}/calendar", tags=["google calendar"])


@router.get("", response_model=CalendarStatus)
async def get_calendar(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> CalendarStatus:
    row = await session.get(CalendarConnection, applicant_id)
    if row is None:
        return CalendarStatus(available=google_calendar.available())
    return CalendarStatus(
        available=google_calendar.available(), connected=True, address=row.address,
        needs_sign_in=row.needs_sign_in, last_error=row.last_error)


@router.get("/oauth/start", response_model=OAuthStart)
async def start(applicant_id: uuid.UUID = Depends(owned_applicant)) -> OAuthStart:
    try:
        return OAuthStart(url=google_calendar.oauth_url(applicant_id))
    except gmail.GmailNotConfigured as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc


async def _revoke_unless_gmail(
    session: AsyncSession, applicant_id: uuid.UUID, address: str, secret: str
) -> None:
    row = await session.get(GmailConnection, applicant_id)
    if row is not None and row.method == "oauth" and row.address.lower() == address:
        return
    try:
        await gmail.revoke(gmail.decrypt(secret))
    except (gmail.GmailRefused, gmail.GmailNotConfigured):
        pass


@router.post("/oauth/complete", status_code=status.HTTP_204_NO_CONTENT)
async def complete(
    body: OAuthComplete,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    try:
        if google_calendar.read_state(body.state) != applicant_id:
            raise gmail.GmailRefused("This Google sign-in was started from another account. Try Connect again.")
        if body.error or not body.code:
            raise gmail.GmailRefused("Google sign-in was cancelled.")
        refresh, address = await google_calendar.exchange_code(body.code)
        secret = gmail.encrypt(refresh)
    except gmail.GmailRefused as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)[:200]) from exc
    except gmail.GmailNotConfigured as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc
    except Exception as exc:
        log.warning("Google Calendar OAuth complete failed: %s", type(exc).__name__)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Google sign-in failed. Try Connect again.") from exc
    row = await session.get(CalendarConnection, applicant_id)
    old = (row.address, row.secret) if row is not None and row.address != address else None
    if row is None:
        row = CalendarConnection(applicant_id=applicant_id)
        session.add(row)
    if row.address != address:
        row.calendar_id, row.synced = None, {}
    row.address, row.secret = address, secret
    row.needs_sign_in, row.last_error, row.checked_at = False, None, None
    await session.commit()
    if old:
        await _revoke_unless_gmail(session, applicant_id, *old)


@router.delete("", response_model=CalendarDisconnected)
async def disconnect(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> CalendarDisconnected:
    row = await session.get(CalendarConnection, applicant_id)
    if row is None:
        return CalendarDisconnected(calendar_removed=True)
    address, secret, calendar_id = row.address, row.secret, row.calendar_id
    await session.delete(row)
    await session.commit()
    removed = await google_calendar.remove_calendar(secret, calendar_id)
    await _revoke_unless_gmail(session, applicant_id, address, secret)
    return CalendarDisconnected(calendar_removed=removed)
