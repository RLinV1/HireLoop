"""
Gmail notifications (docs/gmail-notifications.md): each applicant connects
their own Gmail, and HireLoop emails them, from that account to that account,
when an application is submitted, needs their input, or fails.

Two ways to connect, both straight to Google and nowhere else:

- **App password (method smtp).** The applicant makes a Google app password
  (2-Step Verification must be on) and pastes it in Settings. HireLoop logs in
  to smtp.gmail.com:465 over TLS with it. Works with no Google Cloud setup.
- **OAuth (method oauth).** Offered only when the self-hoster set
  GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET (their own Google
  Cloud client). Scope `gmail.send` only, so the token can send mail but
  never read it, unless the applicant turns on suggested updates
  (services/gmail_reading.py) or verification codes (services/gmail_codes.py),
  which ask for `gmail.readonly` too; `openid email` names the address.
  HireLoop keeps the refresh token and sends through the Gmail API.

**Secrets at rest.** The app password or refresh token is stored only as a
Fernet token under GMAIL_ENCRYPTION_KEY (`encrypt`/`decrypt`). No route
answers it and nothing here logs it: a failure is logged as the exception's
class, and `last_error` keeps a short line meant for the applicant.

**Never raises into a caller.** `notify` is best effort: a send that fails
records `last_error` and returns False, so an application's own write never
fails because Gmail did.
"""

from __future__ import annotations

import asyncio
import base64
import datetime
import hashlib
import logging
import smtplib
import ssl
import uuid
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formataddr
from typing import Literal
from urllib.parse import urlencode, urlsplit

import httpx
import jwt
from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.gmail_connection import GmailConnection
from app.models.profiles import Applicant_Profile
from app.services.daily_caps import Capped, OverDailyCap, take_daily
from app.services.notices import is_suppressed
from app.services.waitlist_email import deliver

logger = logging.getLogger(__name__)

Kind = Literal["submitted", "needs_input", "error", "test"]

SMTP_HOST = "smtp.gmail.com"
SMTP_PORT = 465
SMTP_TIMEOUT = 20
GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke"
GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send"
READ_SCOPE = "https://www.googleapis.com/auth/gmail.readonly"
STATE_MINUTES = 5
_GOOGLE_ISSUERS = {"https://accounts.google.com", "accounts.google.com"}
_GOOGLE_UNREACHABLE = "Google could not be reached. Try Connect again."
_GOOGLE_BAD_REPLY = "Google sent an unexpected reply. Try Connect again."
ERROR_MAX = 300

# Which setting gates each kind. "test" is always sent: the applicant asked.
_FLAG = {"submitted": "notify_submitted", "needs_input": "notify_needs_input", "error": "notify_errors"}


class GmailNotConfigured(Exception):
    """GMAIL_ENCRYPTION_KEY is missing or not a Fernet key (or, for OAuth,
    the Google client is not set). The route answers 503 with the message."""


class GmailRefused(Exception):
    """Google refused the credentials or the send. The message is safe to
    show the applicant: it never holds a secret."""


class GmailPermissionLost(GmailRefused):
    """The applicant must sign in with Google again before HireLoop can read."""


# ---------------------------------------------------------------- secrets


def _fernet() -> Fernet:
    key = get_settings().gmail_encryption_key
    if not key:
        raise GmailNotConfigured(
            "Gmail is not set up on this server: GMAIL_ENCRYPTION_KEY is empty. "
            "Run selfhost/supabase/generate-keys.sh, then restart the API."
        )
    try:
        return Fernet(key.encode())
    except (ValueError, TypeError) as exc:
        raise GmailNotConfigured("GMAIL_ENCRYPTION_KEY is not a valid Fernet key.") from exc


def encrypt(secret: str) -> str:
    return _fernet().encrypt(secret.encode()).decode()


def decrypt(token: str) -> str:
    """Raises GmailRefused when the key changed since the secret was stored:
    the applicant has to connect again."""
    try:
        return _fernet().decrypt(token.encode()).decode()
    except InvalidToken as exc:
        raise GmailRefused(
            "The saved Gmail sign-in can't be read (the server's key changed). Connect Gmail again."
        ) from exc


def server_sends() -> bool:
    s = get_settings()
    return bool(s.notice_from_email and s.smtp_host)


def oauth_available() -> bool:
    s = get_settings()
    return bool(s.google_oauth_client_id and s.google_oauth_client_secret)


def redirect_uri() -> str:
    return get_settings().connector_api_url.rstrip("/") + "/gmail/oauth/callback"


def _short(text: str) -> str:
    return " ".join(text.split())[:ERROR_MAX]


# ---------------------------------------------------------------- messages


@dataclass(frozen=True)
class Notice:
    kind: Kind
    subject: str
    body: str
    link: str | None = None


def _host(link: str) -> str:
    parts = urlsplit(link)
    return parts.netloc.rsplit("@", 1)[-1] or "(unknown)"


def build_notice(
    kind: Kind,
    *,
    title: str | None = None,
    company: str | None = None,
    detail: str | None = None,
    link: str | None = None,
) -> Notice:
    """The subject and text for one notification. Plain text only: no HTML,
    no tracking pixel, no remote image."""
    job = " at ".join(p for p in (title, company) if p) or "a job"
    if kind == "submitted":
        subject, line = f"Application submitted: {job}", f"Your application for {job} was submitted."
    elif kind == "needs_input":
        subject = f"Needs your input: {job}"
        line = f"Your application for {job} needs your input before it can be submitted."
    elif kind == "error":
        subject, line = f"Application problem: {job}", f"HireLoop could not finish your application for {job}."
    else:
        subject, line = "HireLoop test email", "Gmail notifications work. HireLoop will email you here."
    parts = [line]
    if detail:
        parts.append(detail)
    if link:
        # The host on its own line, so the student sees where the link goes.
        parts.append(f"Link goes to: {_host(link)}\n{link}")
    parts.append("You can turn these emails off in HireLoop's Settings > Notifications.")
    # Folded to one line: a title with a line break must never add a header.
    subject = " ".join(f"HireLoop: {subject}".split())[:200]
    return Notice(kind=kind, subject=subject, body="\n\n".join(parts), link=link)


def _message(address: str, notice: Notice) -> EmailMessage:
    msg = EmailMessage()
    msg["From"] = f"HireLoop <{address}>"
    msg["To"] = address
    msg["Subject"] = notice.subject
    msg.set_content(notice.body)
    return msg


# ---------------------------------------------------------------- SMTP


_LOOPBACK = {"localhost", "127.0.0.1", "::1"}


def _test_server() -> tuple[str, int] | None:
    """GMAIL_SMTP_TEST_SERVER as (host, port), or None when unset. Raises
    GmailNotConfigured for a host that isn't this machine."""
    value = get_settings().gmail_smtp_test_server.strip()
    if not value:
        return None
    host, _, port = value.rpartition(":")
    host = host.strip("[]")
    if host not in _LOOPBACK or not port.isdigit():
        raise GmailNotConfigured("GMAIL_SMTP_TEST_SERVER must be a loopback host:port, such as localhost:1025.")
    return host, int(port)


def _connect() -> smtplib.SMTP:
    test = _test_server()
    if test:
        # A local mail catcher (Mailpit) in tests: plain SMTP, never Gmail.
        return smtplib.SMTP(test[0], test[1], timeout=SMTP_TIMEOUT)
    return smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=SMTP_TIMEOUT, context=ssl.create_default_context())


def _smtp_send(address: str, app_password: str, msg: EmailMessage | None) -> None:
    """Logs in to Gmail's SMTP over TLS; sends `msg` when given. Blocking:
    callers run it through asyncio.to_thread. With GMAIL_SMTP_TEST_SERVER set
    (tests), the same login and send go to that local server instead."""
    try:
        with _connect() as smtp:
            smtp.login(address, app_password)
            if msg is not None:
                smtp.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        raise GmailRefused(
            "Gmail refused the sign-in. Check the address and use an app password, not your Google password."
        ) from exc
    except (smtplib.SMTPException, OSError) as exc:
        raise GmailRefused(f"Gmail could not be reached ({type(exc).__name__}).") from exc


async def check_app_password(address: str, app_password: str) -> None:
    """Raises GmailRefused unless Gmail takes the login. Sends nothing."""
    await asyncio.to_thread(_smtp_send, address, app_password, None)


# ---------------------------------------------------------------- OAuth


def _state_key() -> bytes:
    # A key of its own, derived from the Fernet key, so a state token can never
    # be read as a stored secret or the other way round.
    return hashlib.sha256(b"hireloop-gmail-oauth-state:" + get_settings().gmail_encryption_key.encode()).digest()


def consent_url(applicant_id: uuid.UUID, scopes: list[str], purpose: str, **claims: bool) -> str:
    """Google's consent page for this applicant. `state` is signed and lasts
    STATE_MINUTES, so the callback, which has no sign-in, knows whose account it is."""
    if not oauth_available():
        raise GmailNotConfigured("Google sign-in is not set up on this server. Use an app password instead.")
    _fernet()  # refuse before Google if the token could not be stored
    now = datetime.datetime.now(datetime.UTC)
    state = jwt.encode(
        {"sub": str(applicant_id), "purpose": purpose, **claims, "exp": now + datetime.timedelta(minutes=STATE_MINUTES)},
        _state_key(),
        algorithm="HS256",
    )
    query = {
        "client_id": get_settings().google_oauth_client_id,
        "redirect_uri": redirect_uri(),
        "response_type": "code",
        "scope": " ".join(["openid", "email", *scopes]),
        "access_type": "offline",
        # Always ask, so Google sends a refresh token even on a second connect.
        "prompt": "consent",
        "include_granted_scopes": "false",
        "state": state,
    }
    return f"{GOOGLE_AUTH_URL}?{urlencode(query)}"


def oauth_url(applicant_id: uuid.UUID, *, send: bool = True, read: bool = False, codes: bool = False) -> str:
    return consent_url(
        applicant_id, [SEND_SCOPE] * send + [READ_SCOPE] * (read or codes), "gmail", send=send, read=read, codes=codes)


def state_claims(state: str, purpose: str = "gmail") -> dict:
    try:
        claims = jwt.decode(state, _state_key(), algorithms=["HS256"])
    except jwt.PyJWTError as exc:
        raise GmailRefused("The Google sign-in link expired. Try Connect again.") from exc
    if claims.get("purpose") != purpose:
        raise GmailRefused("The Google sign-in link is not valid. Try Connect again.")
    return claims


def state_purpose(state: str) -> str | None:
    try:
        return jwt.decode(state, options={"verify_signature": False}).get("purpose")
    except jwt.PyJWTError:
        return None


def read_state(state: str) -> uuid.UUID:
    return uuid.UUID(state_claims(state)["sub"])


def asks_to_send(state: str) -> bool:
    return bool(state_claims(state).get("send", True))


def asks_to_read(state: str) -> bool:
    return bool(state_claims(state).get("read"))


def asks_for_codes(state: str) -> bool:
    return bool(state_claims(state).get("codes"))


def _http() -> httpx.AsyncClient:
    """One client per call; tests replace this with a MockTransport client."""
    return httpx.AsyncClient(timeout=20)


async def trade_code(code: str) -> tuple[str, str, set[str]]:
    """Trades the callback's code for (refresh_token, address, scopes). The id token
    comes straight from Google's token endpoint over TLS, so its claims are
    read without a signature check (OpenID Connect Core 3.1.3.7)."""
    s = get_settings()
    try:
        async with _http() as client:
            resp = await client.post(
                GOOGLE_TOKEN_URL,
                data={
                    "code": code,
                    "client_id": s.google_oauth_client_id,
                    "client_secret": s.google_oauth_client_secret,
                    "redirect_uri": redirect_uri(),
                    "grant_type": "authorization_code",
                },
            )
    except httpx.HTTPError:
        raise GmailRefused(_GOOGLE_UNREACHABLE) from None
    if resp.status_code != 200:
        raise GmailRefused(f"Google refused the sign-in ({resp.status_code}). Try Connect again.")
    try:
        data = resp.json()
    except ValueError:
        raise GmailRefused(_GOOGLE_BAD_REPLY) from None
    if not isinstance(data, dict):
        raise GmailRefused(_GOOGLE_BAD_REPLY)
    refresh, id_token = data.get("refresh_token"), data.get("id_token")
    if not refresh or not id_token:
        raise GmailRefused("Google sent no lasting sign-in. Remove HireLoop at myaccount.google.com/permissions and connect again.")
    try:
        claims = jwt.decode(id_token, options={"verify_signature": False, "verify_aud": False, "verify_exp": False})
    except jwt.PyJWTError:
        raise GmailRefused(_GOOGLE_BAD_REPLY) from None
    if claims.get("aud") != s.google_oauth_client_id or claims.get("iss") not in _GOOGLE_ISSUERS:
        raise GmailRefused(_GOOGLE_BAD_REPLY)
    address = claims.get("email")
    if not address or not claims.get("email_verified", False):
        raise GmailRefused("Google did not confirm the account's email address.")
    return refresh, address, set(str(data.get("scope", "")).split())


async def exchange_code(code: str, *, send: bool = True, read: bool = False) -> tuple[str, str]:
    refresh, address, scopes = await trade_code(code)
    if send and not any("gmail.send" in scope for scope in scopes):
        raise GmailRefused("Allow HireLoop to send email when Google asks, then try again.")
    if read and READ_SCOPE not in scopes:
        raise GmailRefused("Allow HireLoop to read email when Google asks, then try again.")
    return refresh, address


async def access_token(refresh_token: str) -> str:
    s = get_settings()
    try:
        async with _http() as client:
            resp = await client.post(
                GOOGLE_TOKEN_URL,
                data={
                    "client_id": s.google_oauth_client_id,
                    "client_secret": s.google_oauth_client_secret,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token",
                },
            )
    except httpx.HTTPError:
        raise GmailRefused(_GOOGLE_UNREACHABLE) from None
    if resp.status_code != 200:
        lost = GmailPermissionLost if resp.status_code in (400, 401) else GmailRefused
        raise lost("Google no longer accepts HireLoop's sign-in. Connect Gmail again.")
    try:
        token = resp.json()["access_token"]
    except (ValueError, KeyError, TypeError):
        raise GmailRefused(_GOOGLE_BAD_REPLY) from None
    if not isinstance(token, str) or not token:
        raise GmailRefused(_GOOGLE_BAD_REPLY)
    return token


async def _api_send(refresh_token: str, msg: EmailMessage) -> None:
    access = await access_token(refresh_token)
    raw = base64.urlsafe_b64encode(msg.as_bytes()).decode()
    async with _http() as client:
        resp = await client.post(GMAIL_SEND_URL, json={"raw": raw}, headers={"Authorization": f"Bearer {access}"})
    if resp.status_code != 200:
        raise GmailRefused(f"Gmail refused the email ({resp.status_code}).")


async def revoke(refresh_token: str) -> None:
    """Best effort: Disconnect works even when Google can't be reached."""
    try:
        async with _http() as client:
            await client.post(GOOGLE_REVOKE_URL, data={"token": refresh_token})
    except httpx.HTTPError as exc:
        logger.info("gmail revoke failed: %s", type(exc).__name__)


# ---------------------------------------------------------------- sending


async def send(row: GmailConnection, notice: Notice) -> None:
    """Sends one notice through the row's method. Raises GmailRefused or
    GmailNotConfigured; `notify` and the test route catch them."""
    secret = decrypt(row.secret)
    msg = _message(row.address, notice)
    if row.method == "oauth":
        if not oauth_available():
            raise GmailNotConfigured("Google sign-in was turned off on this server. Connect with an app password.")
        await _api_send(secret, msg)
    else:
        await asyncio.to_thread(_smtp_send, row.address, secret, msg)


async def send_and_record(session: AsyncSession, row: GmailConnection, notice: Notice) -> str | None:
    """Sends, stamps last_sent_at or last_error, commits. Answers the error
    line, or None on success."""
    error: str | None = None
    try:
        await send(row, notice)
    except (GmailRefused, GmailNotConfigured) as exc:
        error = _short(str(exc))
    except Exception as exc:
        error = f"Sending failed ({type(exc).__name__})."
    if error:
        logger.warning("gmail %s notice for %s failed: %s", notice.kind, row.applicant_id, error)
        row.last_error = error
    else:
        row.last_sent_at = datetime.datetime.now(datetime.UTC)
        row.last_error = None
    await session.commit()
    return error


async def _notify_from_server(session: AsyncSession, applicant_id: uuid.UUID, notice: Notice) -> bool:
    profile = await session.get(Applicant_Profile, applicant_id)
    flag = _FLAG.get(notice.kind)
    if profile is None or not flag or not getattr(profile, flag) or await is_suppressed(session, profile.email):
        return False
    try:
        await take_daily(session, applicant_id, Capped.SERVER_NOTICE)
    except OverDailyCap:
        return False
    await session.commit()
    settings = get_settings()
    message = _message(profile.email, notice)
    message.replace_header("From", formataddr((settings.smtp_sender_name, settings.notice_from_email)))
    await asyncio.to_thread(deliver, message)
    return True


async def notify(applicant_id: uuid.UUID, notice: Notice, counted: bool = False) -> bool:
    """Emails the applicant when they connected Gmail and left this kind on.
    Opens its own session, so it runs after the request's response (a
    BackgroundTask) or anywhere else. True when an email went out.
    From the applicant's own Gmail it takes one of today's GMAIL_NOTICE
    (nothing sent at the cap), unless the caller already took it
    (`counted`, POST .../gmail/notify): an extension stuck in a loop on
    finish or fill must never send thousands of emails from their Gmail."""
    from app.db import get_sessionmaker

    try:
        async with get_sessionmaker()() as session:
            if server_sends():
                return await _notify_from_server(session, applicant_id, notice)
            row = await session.get(GmailConnection, applicant_id)
            if row is None or not row.can_send:
                return False
            flag = _FLAG.get(notice.kind)
            if flag and not getattr(row, flag):
                return False
            if not counted:
                try:
                    await take_daily(session, applicant_id, Capped.GMAIL_NOTICE)
                except OverDailyCap:
                    return False
                await session.commit()
            return await send_and_record(session, row, notice) is None
    except Exception as exc:
        logger.warning("gmail notify for %s failed: %s", applicant_id, type(exc).__name__)
        return False


async def notify_job(applicant_id: uuid.UUID, kind: Kind, job_id: uuid.UUID, detail: str | None = None) -> bool:
    """`notify` for one application, with the posting's title and company and
    a link to the application in HireLoop."""
    from app.db import get_sessionmaker
    from app.models.jobs import Job_Post
    from app.services import postings

    title = company = None
    try:
        async with get_sessionmaker()() as session:
            job = await session.get(Job_Post, job_id)
            if job is not None:
                # A job the student added: what they typed, never another student's text.
                company, title = await postings.seen_text(session, applicant_id, job)
    except Exception as exc:
        logger.info("gmail notice: posting %s not read (%s)", job_id, type(exc).__name__)
    link = f"{get_settings().web_url.rstrip('/')}/applications"
    return await notify(applicant_id, build_notice(kind, title=title, company=company, detail=detail, link=link))
