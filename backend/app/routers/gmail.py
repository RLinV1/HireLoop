"""
Gmail notifications (docs/gmail-notifications.md). Each applicant connects
their own Gmail; app/services/gmail.py sends and holds the rules.

    GET    /applicants/{id}/gmail               GmailStatus (never the secret)
    PUT    /applicants/{id}/gmail/app-password  {address, app_password}: checks
                                                the login with Gmail, stores it
                                                encrypted (400 when Gmail refuses;
                                                429 with Retry-After after 5
                                                refusals in 10 minutes)
    GET    /applicants/{id}/gmail/oauth/start   {url}: Google's consent page
    GET    /gmail/oauth/callback                Google's redirect (no sign-in);
                                                sends the browser to the web
                                                app's gmail-finish page
    POST   /applicants/{id}/gmail/oauth/complete {state, code, error}: finishes
                                                the flow; 400 unless the signed
                                                state names this applicant
    PATCH  /applicants/{id}/gmail               which kinds to send
    POST   /applicants/{id}/gmail/test          sends a test email now
    POST   /applicants/{id}/gmail/notify        the extension's own notice
    DELETE /applicants/{id}/gmail               forgets it (and revokes an
                                                OAuth token at Google)

503 when GMAIL_ENCRYPTION_KEY (or, for OAuth, the Google client) is not set.
"""

import logging
import uuid
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session
from app.deps import owned_applicant
from app.models.gmail_connection import GmailConnection
from app.schemas.gmail import (
    AppPasswordConnect,
    GmailPrefs,
    GmailStatus,
    NotifyRequest,
    OAuthComplete,
    OAuthStart,
    TestResult,
)
from app.services import gmail
from app.services.daily_caps import Capped, OverDailyCap, take_daily
from app.services.rate_limit import FailedAttempts

log = logging.getLogger(__name__)

router = APIRouter(tags=["gmail"])

_PATH = "/applicants/{applicant_id}/gmail"


def _status(row: GmailConnection | None) -> GmailStatus:
    if row is None:
        return GmailStatus(connected=False, oauth_available=gmail.oauth_available())
    return GmailStatus(
        connected=True,
        oauth_available=gmail.oauth_available(),
        method=row.method,
        address=row.address,
        notify_submitted=row.notify_submitted,
        notify_needs_input=row.notify_needs_input,
        notify_errors=row.notify_errors,
        last_sent_at=row.last_sent_at,
        last_error=row.last_error,
    )


def _unavailable(exc: gmail.GmailNotConfigured) -> HTTPException:
    return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc))


async def _save(
    session: AsyncSession, applicant_id: uuid.UUID, method: str, address: str, secret: str
) -> GmailConnection:
    """Upserts the row, keeping the applicant's kind switches on a reconnect."""
    row = await session.get(GmailConnection, applicant_id)
    old_method, old_secret = (row.method, row.secret) if row else (None, None)
    if row is None:
        row = GmailConnection(applicant_id=applicant_id)
        session.add(row)
    row.method, row.address, row.secret = method, address, gmail.encrypt(secret)
    row.last_error = None
    await session.commit()
    await session.refresh(row)
    if old_method == "oauth" and old_secret:
        try:
            await gmail.revoke(gmail.decrypt(old_secret))
        except gmail.GmailRefused:
            pass
    return row


@router.get(_PATH, response_model=GmailStatus)
async def get_gmail(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> GmailStatus:
    return _status(await session.get(GmailConnection, applicant_id))


# Each try logs in to Gmail from the server's address, so a stolen token could
# use this route to test app passwords. 5 refusals per applicant / 10 minutes.
failed_app_passwords = FailedAttempts(limit=5, window_seconds=600)


@router.put(_PATH + "/app-password", response_model=GmailStatus)
async def connect_app_password(
    body: AppPasswordConnect,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> GmailStatus:
    password = "".join(body.app_password.split())
    address = str(body.address).strip().lower()
    key = str(applicant_id)
    failed_app_passwords.check(key)
    # Counted as refused until Gmail answers, so tries sent at once cannot all
    # pass the check above while the first is still out.
    at = failed_app_passwords.begin(key)
    try:
        gmail.encrypt("")  # 503 before Google sees anything
        await gmail.check_app_password(address, password)
    except gmail.GmailRefused as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    except BaseException as exc:
        failed_app_passwords.forgive(key, at)
        if isinstance(exc, gmail.GmailNotConfigured):
            raise _unavailable(exc) from exc
        raise
    failed_app_passwords.succeeded(key)
    return _status(await _save(session, applicant_id, "smtp", address, password))


@router.get(_PATH + "/oauth/start", response_model=OAuthStart)
async def oauth_start(applicant_id: uuid.UUID = Depends(owned_applicant)) -> OAuthStart:
    try:
        return OAuthStart(url=gmail.oauth_url(applicant_id))
    except gmail.GmailNotConfigured as exc:
        raise _unavailable(exc) from exc


@router.get("/gmail/oauth/callback", include_in_schema=False)
async def oauth_callback(
    state: str = Query(..., max_length=2000),
    code: str | None = Query(None, max_length=2000),
    error: str | None = Query(None, max_length=200),
) -> RedirectResponse:
    """Google's redirect. It has no sign-in and does nothing itself: it hands
    the browser to the web app's finish page, which completes the connection
    with the signed-in user's own token (`POST .../gmail/oauth/complete`). The
    state names who started the flow, so a link finished in another user's
    browser is refused there (login CSRF)."""
    query = {"state": state} | ({"code": code} if code else {}) | ({"error": error} if error else {})
    url = f"{get_settings().web_url.rstrip('/')}/settings/notifications/gmail-finish?{urlencode(query)}"
    return RedirectResponse(url, status_code=status.HTTP_303_SEE_OTHER)


@router.post(_PATH + "/oauth/complete", status_code=status.HTTP_204_NO_CONTENT)
async def oauth_complete(
    body: OAuthComplete,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    """Finishes the Google flow. The state must name the signed-in applicant;
    400 (with a line to show) when it does not, expired, or Google refused."""
    try:
        if gmail.read_state(body.state) != applicant_id:
            raise gmail.GmailRefused("This Google sign-in was started from another account. Try Connect again.")
        if body.error or not body.code:
            raise gmail.GmailRefused("Google sign-in was cancelled.")
        refresh, address = await gmail.exchange_code(body.code)
        await _save(session, applicant_id, "oauth", address.lower(), refresh)
    except gmail.GmailRefused as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)[:200]) from exc
    except gmail.GmailNotConfigured as exc:
        raise _unavailable(exc) from exc
    except Exception as exc:
        log.warning("Gmail OAuth complete failed: %s", type(exc).__name__)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Gmail sign-in failed. Try Connect again.") from exc


@router.patch(_PATH, response_model=GmailStatus)
async def change_prefs(
    body: GmailPrefs,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> GmailStatus:
    row = await session.get(GmailConnection, applicant_id)
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Gmail is not connected.")
    for name, value in body.model_dump(exclude_none=True).items():
        setattr(row, name, value)
    await session.commit()
    await session.refresh(row)
    return _status(row)


@router.post(_PATH + "/test", response_model=TestResult)
async def send_test(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> TestResult:
    """Counts against GMAIL_TEST_DAILY_CAP (429 past it), so a loop can't make
    the applicant's own Gmail send without end."""
    row = await session.get(GmailConnection, applicant_id)
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Gmail is not connected.")
    # Counted in this session; send_and_record's commit keeps it with the send.
    await take_daily(session, applicant_id, Capped.GMAIL_TEST)
    error = await gmail.send_and_record(session, row, gmail.build_notice("test"))
    return TestResult(sent=error is None, error=error)


@router.post(_PATH + "/notify", response_model=TestResult)
async def extension_notice(
    body: NotifyRequest,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> TestResult:
    """Answers sent false (never an error) when Gmail is not connected, the
    applicant turned this kind off, or today's cap is reached: the extension
    never has to care."""
    try:
        await take_daily(session, applicant_id, Capped.GMAIL_NOTICE)
    except OverDailyCap:
        return TestResult(sent=False)
    await session.commit()
    notice = gmail.build_notice(
        body.kind, title=body.title, company=body.company, detail=body.detail, link=body.link
    )
    return TestResult(sent=await gmail.notify(applicant_id, notice))


@router.delete(_PATH, status_code=status.HTTP_204_NO_CONTENT)
async def disconnect(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    row = await session.get(GmailConnection, applicant_id)
    if row is None:
        return
    method, secret = row.method, row.secret
    await session.delete(row)
    await session.commit()
    if method == "oauth":
        try:
            await gmail.revoke(gmail.decrypt(secret))
        except (gmail.GmailRefused, gmail.GmailNotConfigured):
            pass
