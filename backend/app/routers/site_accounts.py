"""
The sign-ins a student keeps on hiring systems' sites (models/site_accounts.py).

The browser extension fills a site's Create Account form with the student's
email and a strong password this API makes and saves first, and a Sign In
form with what it saved. It presses Create Account only for Create Accounts
for Me (on by default), and Sign In once in a tab Auto Apply opened. It never
touches a CAPTCHA. The student enters an emailed code, unless Fill
Verification Codes From Gmail is on and finds it (routers/gmail.py). The web
app lists the accounts and shows a password on request, so the student can
always sign back in.

GET    /site-accounts                 [SiteAccountSummary], no passwords.
POST   /site-accounts                 SiteAccountNew -> 201 SiteAccountMade: one
                                      saved by hand (the web app's password
                                      manager). With no password the server
                                      makes one and answers it once. 409 when
                                      that site already has that email.
GET    /site-accounts/{id}/password   {"password"}: one, on request.
PATCH  /site-accounts/{id}            SiteAccountEdit -> SiteAccountSummary
                                      (the student changed it on the site).
DELETE /site-accounts/{id}            204.
POST   /site-accounts/for-page        ForPage -> ForPageReply: the account for
                                      a Create Account form. The site's
                                      existing one when it has one (never a
                                      second password for the same site),
                                      else a new one, saved before it is
                                      returned so a filled password is never
                                      lost.
POST   /site-accounts/typed           TypedSignIn -> SiteAccountSummary: the
                                      email and password the student typed on
                                      a Create Account form themself, saved
                                      when they press its button. Replaces
                                      the password of that site and email, or
                                      adds the account.
POST   /site-accounts/sign-in         SignInPage -> [SiteAccountSecret]: the
                                      site's saved accounts, for its Sign In
                                      form; stamps last_filled_at.

Reveal limits and audit: every answer that holds a password counts against a
per-student, in-process cap (429 with Retry-After) and writes a row to
site_account_reveals (who, which account, which route, web or extension).
GET .../password (the web app's Show) gets 30 per 10 minutes. The extension's
for-page and sign-in fills share a separate, higher budget (REVEAL_LIMITS).
GET /site-accounts lists each account's last_revealed_at.

Applicant accounts only (403). Every answer that holds a password is sent
with Cache-Control: no-store. 503 when SITE_ACCOUNTS_KEY is unset, 400 for
an address that isn't https (http only for this computer).
"""

import logging
import math
import re
import time
import uuid
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session
from app.deps import get_current_account
from app.models.profiles import Applicant_Profile
from app.models.site_accounts import Site_Account, Site_Account_Reveal
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.site_accounts import (
    ForPage,
    ForPageReply,
    SignInPage,
    SiteAccountEdit,
    SiteAccountMade,
    SiteAccountNew,
    SiteAccountSecret,
    SiteAccountSummary,
    SitePassword,
    TypedSignIn,
)
from app.services import site_secrets

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/site-accounts", tags=["site-accounts"])

# A site typed without https://: a host name, then any path.
BARE_HOST = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+(?:/\S*)?")

NO_STORE = {"Cache-Control": "no-store", "Pragma": "no-cache"}

# Reveal cap, per student and budget: (requests, seconds). In-process, so it
# resets on restart and is per worker; it slows a stolen token, it is not a
# lock. The web "Show" is human-paced; a fill is one request per form page.
REVEAL_WINDOW = 600
REVEAL_LIMITS = {"web": 30, "fill": 150}
_reveal_hits: dict[tuple[uuid.UUID, str], deque[float]] = defaultdict(deque)


def _spend_reveal(applicant_id: uuid.UUID, budget: str) -> None:
    """Counts one reveal against the student's budget, or raises 429."""
    now = time.monotonic()
    hits = _reveal_hits[(applicant_id, budget)]
    while hits and now - hits[0] >= REVEAL_WINDOW:
        hits.popleft()
    if len(hits) >= REVEAL_LIMITS[budget]:
        wait = max(1, math.ceil(REVEAL_WINDOW - (now - hits[0])))
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many password reveals. Try again in a few minutes.",
            headers={"Retry-After": str(wait)},
        )
    hits.append(now)


def _client_kind(request: Request) -> str:
    """Informational only (a header can be faked): the budget follows the
    route, never this."""
    if request.headers.get("x-workit-extension") or request.headers.get("origin", "").startswith("chrome-extension://"):
        return "extension"
    return "web"


def _audit(session: AsyncSession, request: Request, applicant_id: uuid.UUID, rows, endpoint: str) -> None:
    """Adds one audit row per account; the caller's commit saves them."""
    client = _client_kind(request)
    for row in rows:
        session.add(Site_Account_Reveal(applicant_id=applicant_id, account_id=row.id, endpoint=endpoint, client=client))


def _applicant(account: AuthenticatedAccount) -> uuid.UUID:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only applicant accounts keep job-site accounts.")
    return account.id


def _key() -> bytes:
    try:
        return site_secrets.load_key(get_settings().site_accounts_key)
    except site_secrets.KeyMissing:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Saving job-site passwords isn't set up on this server: set SITE_ACCOUNTS_KEY "
            "(selfhost/supabase/generate-keys.sh writes one).",
        ) from None


def _site(url: str) -> str:
    site = site_secrets.site_of(url)
    if site is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Passwords are saved for https sites only.")
    return site


def _secret(key: bytes, row: Site_Account) -> SiteAccountSecret:
    try:
        password = site_secrets.open_sealed(key, row.password_sealed, row.id, row.applicant_id)
    except site_secrets.SealBroken:
        logger.error("A site account's password didn't open (account %s): wrong SITE_ACCOUNTS_KEY?", row.id)
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "A saved password couldn't be opened. Is SITE_ACCOUNTS_KEY the one it was saved with?",
        ) from None
    return SiteAccountSecret(**SiteAccountSummary.model_validate(row).model_dump(), password=password)


async def _own(session: AsyncSession, applicant_id: uuid.UUID, account_id: uuid.UUID) -> Site_Account:
    row = await session.get(Site_Account, account_id)
    if row is None or row.applicant_id != applicant_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")
    return row


@router.get("", response_model=list[SiteAccountSummary])
async def list_accounts(
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> list[SiteAccountSummary]:
    applicant_id = _applicant(account)
    rows = await session.scalars(
        select(Site_Account).where(Site_Account.applicant_id == applicant_id).order_by(Site_Account.site, Site_Account.login)
    )
    accounts = list(rows)
    last = dict(
        (
            await session.execute(
                select(Site_Account_Reveal.account_id, func.max(Site_Account_Reveal.revealed_at))
                .where(Site_Account_Reveal.applicant_id == applicant_id)
                .group_by(Site_Account_Reveal.account_id)
            )
        ).all()
    )
    return [SiteAccountSummary.model_validate(a).model_copy(update={"last_revealed_at": last.get(a.id)}) for a in accounts]


@router.post("", response_model=SiteAccountMade, status_code=status.HTTP_201_CREATED)
async def add_account(
    body: SiteAccountNew,
    response: Response,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> SiteAccountMade:
    applicant_id = _applicant(account)
    key = _key()
    if "://" not in body.site and not BARE_HOST.fullmatch(body.site):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Enter the site's address, like careers.example.com.")
    raw = body.site if "://" in body.site else f"https://{body.site}"
    site = _site(raw)
    taken = await session.scalar(
        select(Site_Account.id).where(
            Site_Account.applicant_id == applicant_id, Site_Account.site == site, Site_Account.login == body.login
        )
    )
    if taken is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "You already saved an account with that email for this site.")
    made = None if body.password else site_secrets.new_password(body.max_length)
    row = Site_Account(
        id=uuid.uuid4(),
        applicant_id=applicant_id,
        site=site,
        label=body.label or site,
        login=body.login,
        sign_in_url=site_secrets.clean_sign_in_url(raw) if "://" in body.site else "",
    )
    row.password_sealed = site_secrets.seal(key, body.password or made, row.id, applicant_id)
    row.key_version = site_secrets.KEY_VERSION
    session.add(row)
    try:
        await session.commit()
    except IntegrityError:
        # A concurrent request saved the same site and login first.
        await session.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, "You already saved an account with that email for this site."
        ) from None
    await session.refresh(row)
    response.headers.update(NO_STORE)
    return SiteAccountMade(account=SiteAccountSummary.model_validate(row), password=made)


@router.get("/{account_id}/password", response_model=SitePassword)
async def reveal(
    account_id: uuid.UUID,
    request: Request,
    response: Response,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> SitePassword:
    applicant_id = _applicant(account)
    key = _key()
    row = await _own(session, applicant_id, account_id)
    _spend_reveal(applicant_id, "web")
    password = _secret(key, row).password
    _audit(session, request, applicant_id, [row], "password")
    await session.commit()
    response.headers.update(NO_STORE)
    return SitePassword(password=password)


@router.patch("/{account_id}", response_model=SiteAccountSummary)
async def edit(
    account_id: uuid.UUID,
    body: SiteAccountEdit,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Site_Account:
    applicant_id = _applicant(account)
    row = await _own(session, applicant_id, account_id)
    if body.password is not None:
        row.password_sealed = site_secrets.seal(_key(), body.password, row.id, applicant_id)
        row.key_version = site_secrets.KEY_VERSION
    if body.label is not None:
        row.label = body.label
    if body.login is not None and body.login != row.login:
        taken = await session.scalar(
            select(Site_Account.id).where(
                Site_Account.applicant_id == applicant_id, Site_Account.site == row.site, Site_Account.login == body.login
            )
        )
        if taken is not None:
            raise HTTPException(status.HTTP_409_CONFLICT, "You already saved an account with that email for this site.")
        row.login = body.login
    row.updated_at = func.now()
    try:
        await session.commit()
    except IntegrityError:
        # A concurrent request saved the same site and login between the check above and this commit.
        await session.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, "You already saved an account with that email for this site."
        ) from None
    await session.refresh(row)
    return row


@router.delete("/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete(
    account_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Response:
    applicant_id = _applicant(account)
    row = await _own(session, applicant_id, account_id)
    await session.delete(row)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/for-page", response_model=ForPageReply)
async def for_page(
    body: ForPage,
    request: Request,
    response: Response,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> ForPageReply:
    applicant_id = _applicant(account)
    key = _key()
    site = _site(body.url)
    _spend_reveal(applicant_id, "fill")
    response.headers.update(NO_STORE)

    existing = list(
        await session.scalars(
            select(Site_Account)
            .where(Site_Account.applicant_id == applicant_id, Site_Account.site == site)
            .order_by(Site_Account.created_at)
        )
    )
    profile = await session.get(Applicant_Profile, applicant_id)
    login = body.login or (profile.email if profile is not None and profile.email else None) or account.email
    if not login:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Save an email on your profile first.")

    if existing:
        row = next((r for r in existing if r.login.lower() == login.lower()), existing[0])
        row.last_filled_at = func.now()
        _audit(session, request, applicant_id, [row], "for-page")
        await session.commit()
        await session.refresh(row)
        return ForPageReply(account=_secret(key, row), created=False)

    row = Site_Account(
        id=uuid.uuid4(),
        applicant_id=applicant_id,
        site=site,
        label=body.label or site,
        login=login,
        sign_in_url=site_secrets.clean_sign_in_url(body.url),
    )
    row.password_sealed = site_secrets.seal(key, site_secrets.new_password(body.max_length), row.id, applicant_id)
    row.key_version = site_secrets.KEY_VERSION
    row.last_filled_at = func.now()
    session.add(row)
    _audit(session, request, applicant_id, [row], "for-page")
    try:
        await session.commit()
    except IntegrityError:
        # A concurrent request made this account first: return that one.
        await session.rollback()
        winner = await session.scalar(
            select(Site_Account)
            .where(Site_Account.applicant_id == applicant_id, Site_Account.site == site, Site_Account.login == login)
        )
        if winner is None:
            raise HTTPException(status.HTTP_409_CONFLICT, "Couldn't save the account. Try again.") from None
        _audit(session, request, applicant_id, [winner], "for-page")
        await session.commit()
        return ForPageReply(account=_secret(key, winner), created=False)
    await session.refresh(row)
    return ForPageReply(account=_secret(key, row), created=True)


@router.post("/typed", response_model=SiteAccountSummary)
async def typed(
    body: TypedSignIn,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Site_Account:
    applicant_id = _applicant(account)
    key = _key()
    site = _site(body.url)
    row = await session.scalar(
        select(Site_Account)
        .where(
            Site_Account.applicant_id == applicant_id,
            Site_Account.site == site,
            func.lower(Site_Account.login) == body.login.lower(),
        )
        .order_by(Site_Account.created_at)
        .limit(1)
    )
    if row is None:
        row = Site_Account(
            id=uuid.uuid4(),
            applicant_id=applicant_id,
            site=site,
            label=body.label or site,
            login=body.login,
            sign_in_url=site_secrets.clean_sign_in_url(body.url),
        )
        session.add(row)
    row.password_sealed = site_secrets.seal(key, body.password, row.id, applicant_id)
    row.key_version = site_secrets.KEY_VERSION
    row.last_filled_at = func.now()
    row.updated_at = func.now()
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Couldn't save the account. Try again.") from None
    await session.refresh(row)
    return row


@router.post("/sign-in", response_model=list[SiteAccountSecret])
async def sign_in(
    body: SignInPage,
    request: Request,
    response: Response,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> list[SiteAccountSecret]:
    applicant_id = _applicant(account)
    key = _key()
    site = _site(body.url)
    _spend_reveal(applicant_id, "fill")
    response.headers.update(NO_STORE)
    rows = list(
        await session.scalars(
            select(Site_Account)
            .where(Site_Account.applicant_id == applicant_id, Site_Account.site == site)
            .order_by(Site_Account.last_filled_at.desc().nulls_last(), Site_Account.created_at)
        )
    )
    if not rows:
        return []
    for row in rows:
        row.last_filled_at = func.now()
    _audit(session, request, applicant_id, rows, "sign-in")
    await session.commit()
    for row in rows:
        await session.refresh(row)
    opened: list[SiteAccountSecret] = []
    for row in rows:
        try:
            opened.append(_secret(key, row))
        except HTTPException:
            continue  # _secret logged the row id; one bad row must not block the rest
    if not opened:
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "A saved password couldn't be opened. Is SITE_ACCOUNTS_KEY the one it was saved with?",
        )
    return opened
