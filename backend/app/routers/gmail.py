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
    PATCH  /applicants/{id}/gmail               which kinds to send; read_codes
                                                true only while Google lets
                                                HireLoop read (can_read; 409)
    POST   /applicants/{id}/gmail/code          {url, since, wide}: searches
                                                Gmail once for the verification
                                                code of the site at url
                                                (services/gmail_codes.py);
                                                answers it, or reason "none" or
                                                "several". A wide check with no
                                                code may answer the site's
                                                verification link instead.
                                                409 while read_codes
                                                is off, 429 past 120 in 10
                                                minutes, 502 when Gmail refuses
    POST   /applicants/{id}/gmail/check         reads new email now for stage
                                                changes to suggest
                                                (services/gmail_reading.py);
                                                409 while off, 429 within a
                                                minute of the last
    POST   /applicants/{id}/gmail/test          sends a test email now
    POST   /applicants/{id}/gmail/notify        the extension's own notice
    DELETE /applicants/{id}/gmail               forgets it (and revokes an
                                                OAuth token at Google)

503 when GMAIL_ENCRYPTION_KEY (or, for OAuth, the Google client) is not set.
"""

import datetime
import logging
import uuid
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session
from app.deps import owned_applicant
from app.models.gmail_connection import GmailConnection
from app.schemas.gmail import (
    AppPasswordConnect,
    CheckResult,
    CodeAnswer,
    CodeRequest,
    GmailPrefs,
    GmailStatus,
    NotifyRequest,
    OAuthComplete,
    OAuthStart,
    TestResult,
)
from app.services import (
    gmail,
    gmail_codes,
    gmail_reading,
    google_calendar,
    site_secrets,
)
from app.services.daily_caps import Capped, OverDailyCap, take_daily
from app.services.shared_limit import SharedLimit

log = logging.getLogger(__name__)

router = APIRouter(tags=["gmail"])

_PATH = "/applicants/{applicant_id}/gmail"


def _setup_needed() -> bool:
    return not gmail.oauth_available() and not get_settings().hireloop_hosted


def _notices_from() -> str | None:
    return get_settings().notice_from_email if gmail.server_sends() else None


def _status(row: GmailConnection | None) -> GmailStatus:
    if row is None:
        return GmailStatus(
            connected=False, oauth_available=gmail.oauth_available(), read_available=gmail_reading.available(),
            setup_needed=_setup_needed(), notices_from=_notices_from())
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
        read_available=gmail_reading.available(),
        setup_needed=_setup_needed(),
        read_replies=row.read_replies,
        read_error=row.read_error,
        read_codes=row.read_codes,
        can_send=row.can_send,
        can_read=row.can_read,
        notices_from=_notices_from(),
    )


def _unavailable(exc: gmail.GmailNotConfigured) -> HTTPException:
    return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc))


async def _save(
    session: AsyncSession, applicant_id: uuid.UUID, method: str, address: str, secret: str, *,
    send: bool = True, read: bool = False, codes: bool = False,
) -> GmailConnection:
    """Upserts the row, keeping the applicant's kind switches on a reconnect."""
    row = await session.get(GmailConnection, applicant_id)
    old_method, old_secret, old_address = (row.method, row.secret, row.address) if row else (None, None, None)
    if row is not None and row.address != address:
        row.read_through = None
    same_grant = row is not None and method == "oauth" and row.address == address
    if row is None:
        row = GmailConnection(applicant_id=applicant_id)
        session.add(row)
    row.method, row.address, row.secret = method, address, gmail.encrypt(secret)
    row.last_error = row.read_error = row.read_checked_at = None
    row.can_send = send
    row.can_read = read or codes
    keep = same_grant and (read or codes)
    row.read_replies = read or (keep and row.read_replies)
    row.read_codes = codes or (keep and row.read_codes)
    await session.commit()
    await session.refresh(row)
    # Google ends the whole grant with any of its tokens, the new one too.
    if (
        old_method == "oauth" and old_secret and not same_grant
        and not await google_calendar.uses_account(session, applicant_id, old_address)
    ):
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
failed_app_passwords = SharedLimit("gmail-app-password", 5, 600)


@router.put(_PATH + "/app-password", response_model=GmailStatus)
async def connect_app_password(
    body: AppPasswordConnect,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> GmailStatus:
    password = "".join(body.app_password.split())
    address = str(body.address).strip().lower()
    key = str(applicant_id)
    # Counted as refused until Gmail answers, so tries sent at once cannot all
    # pass while the first is still out.
    at = await failed_app_passwords.begin(key)
    try:
        gmail.encrypt("")  # 503 before Google sees anything
        await gmail.check_app_password(address, password)
    except gmail.GmailRefused as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    except BaseException as exc:
        await failed_app_passwords.forgive(at)
        if isinstance(exc, gmail.GmailNotConfigured):
            raise _unavailable(exc) from exc
        raise
    await failed_app_passwords.succeeded(key)
    return _status(await _save(session, applicant_id, "smtp", address, password))


@router.get(_PATH + "/oauth/start", response_model=OAuthStart)
async def oauth_start(
    read: bool = False,
    codes: bool = False,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> OAuthStart:
    if read and not gmail_reading.available():
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "This server can't read Gmail.")
    plain = not (read or codes)
    if plain and gmail.server_sends():
        raise HTTPException(status.HTTP_409_CONFLICT, "HireLoop sends your notification emails. They don't need Gmail.")
    row = await session.get(GmailConnection, applicant_id)
    send = not gmail.server_sends() and (plain or (row is not None and row.can_send))
    if plain and row is not None:
        read, codes = row.read_replies and gmail_reading.available(), row.read_codes
    try:
        return OAuthStart(url=gmail.oauth_url(applicant_id, send=send, read=read, codes=codes))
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
    page = "integrations/calendar-finish" if gmail.state_purpose(state) == "calendar" else "notifications/gmail-finish"
    url = f"{get_settings().web_url.rstrip('/')}/settings/{page}?{urlencode(query)}"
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
        read, codes = gmail.asks_to_read(body.state), gmail.asks_for_codes(body.state)
        send = gmail.asks_to_send(body.state)
        refresh, address = await gmail.exchange_code(body.code, send=send, read=read or codes)
        await _save(session, applicant_id, "oauth", address.lower(), refresh, send=send, read=read, codes=codes)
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
    if body.read_codes and not row.can_read:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Sign in with Google again to turn on Fill Verification Codes From Gmail.")
    for name, value in body.model_dump(exclude_none=True).items():
        setattr(row, name, value)
    await session.commit()
    await session.refresh(row)
    return _status(row)


@router.post(_PATH + "/check", response_model=CheckResult)
async def check_now(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> CheckResult:
    row = await session.get(GmailConnection, applicant_id)
    if row is None or not row.read_replies or not gmail_reading.available():
        raise HTTPException(status.HTTP_409_CONFLICT, "Suggested updates from Gmail are off.")
    if not await gmail_reading.claim(session, datetime.timedelta(minutes=1), applicant_id):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "HireLoop just checked. Try again in a minute.")
    found, error = await gmail_reading.check_and_record(applicant_id)
    return CheckResult(found=found, error=error)


code_checks = SharedLimit("gmail-code", 120, 600)


@router.post(_PATH + "/code", response_model=CodeAnswer)
async def find_code(
    body: CodeRequest,
    response: Response,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> CodeAnswer:
    row = await session.get(GmailConnection, applicant_id)
    if row is None or gmail_codes.setting(row) != "on":
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Turn on Fill Verification Codes From Gmail in Settings.")
    host = site_secrets.site_of(body.url)
    if host is None or not gmail_codes.HOST.fullmatch(host):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "That page's address can't be used.")
    await code_checks.begin(str(applicant_id))
    earliest = datetime.datetime.now(datetime.UTC) - datetime.timedelta(minutes=14)
    since = max(body.since, earliest) - datetime.timedelta(minutes=1)
    try:
        found = await gmail_codes.look(session, row, host, since, body.wide, body.url)
    except gmail.GmailPermissionLost as exc:
        row.can_read = False
        await session.commit()
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from exc
    except gmail.GmailRefused as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from exc
    except gmail.GmailNotConfigured as exc:
        raise _unavailable(exc) from exc
    response.headers["Cache-Control"] = "no-store"
    if isinstance(found, str):
        return CodeAnswer(reason=found)
    if isinstance(found, gmail_codes.Link):
        return CodeAnswer(reason="none", sender=found.sender, at=found.at, for_page=True, link=found.url)
    return CodeAnswer(code=found.code, sender=found.sender, at=found.at, for_page=found.for_page)


@router.post(_PATH + "/test", response_model=TestResult)
async def send_test(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> TestResult:
    """Counts against GMAIL_TEST_DAILY_CAP (429 past it), so a loop can't make
    the applicant's own Gmail send without end."""
    row = await session.get(GmailConnection, applicant_id)
    if row is None or not row.can_send:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Gmail is not connected for sending.")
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
    return TestResult(sent=await gmail.notify(applicant_id, notice, counted=True))


@router.delete(_PATH, status_code=status.HTTP_204_NO_CONTENT)
async def disconnect(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    row = await session.get(GmailConnection, applicant_id)
    if row is None:
        return
    method, secret, address = row.method, row.secret, row.address
    await session.delete(row)
    await gmail_reading.forget(session, applicant_id)
    await session.commit()
    if method == "oauth" and not await google_calendar.uses_account(session, applicant_id, address):
        try:
            await gmail.revoke(gmail.decrypt(secret))
        except (gmail.GmailRefused, gmail.GmailNotConfigured):
            pass
