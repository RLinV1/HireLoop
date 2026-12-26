import datetime
import hashlib
import ipaddress
import secrets

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.client_address import relayed_address
from app.config import get_settings
from app.db import get_session, get_sessionmaker
from app.models.waitlist import Waitlist_Entry
from app.queries.waitlist import (
    count_mailed,
    drop_others,
    find_by_token,
    forget_unconfirmed,
    hold_waitlist,
    is_approved,
    is_settled,
)
from app.schemas.waitlist import (
    WaitlistAnswer,
    WaitlistMode,
    WaitlistRequest,
    WaitlistToken,
)
from app.services.rate_limit import FailedAttempts
from app.services.turnstile import verify_turnstile
from app.services.waitlist_email import send_confirm_email

router = APIRouter(tags=["waitlist"])

PER_SENDER_PER_DAY = 5
PER_NETWORK_PER_DAY = 20
MAILS_PER_DAY = 50
MAILS_PER_EMAIL = 3
UNCONFIRMED_KEPT = 5_000
CONFIRM_WITHIN = datetime.timedelta(days=7)

senders = FailedAttempts(limit=PER_SENDER_PER_DAY, window_seconds=86_400)
networks = FailedAttempts(limit=PER_NETWORK_PER_DAY, window_seconds=86_400)
_senders_day: datetime.date | None = None


@router.get("/waitlist", response_model=WaitlistMode)
async def waitlist_mode() -> WaitlistMode:
    return WaitlistMode(invite_only=get_settings().invite_only)


@router.post("/waitlist", status_code=status.HTTP_202_ACCEPTED, response_model=WaitlistAnswer)
async def join_waitlist(
    body: WaitlistRequest,
    request: Request,
    tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_session),
) -> WaitlistAnswer:
    if not get_settings().invite_only:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Anyone can sign up here. There is no waitlist.")
    _forget_yesterday(datetime.datetime.now(datetime.UTC).date())
    sender, network = _keys(relayed_address(request, "x-workit-client-ip"))
    if senders.blocked(sender) or networks.blocked(network):
        raise _too_many()
    senders.begin(sender)
    networks.begin(network)
    await verify_turnstile(body.captcha_token, "waitlist")
    await hold_waitlist(db)
    now = datetime.datetime.now(datetime.UTC)
    everyone, one = await count_mailed(db, now - datetime.timedelta(days=1), body.email)
    mailing = bool(get_settings().smtp_host)
    answer = WaitlistAnswer(next="listed" if not mailing else "confirm" if everyone < MAILS_PER_DAY else "kept")
    if await is_settled(db, body.email):
        return answer
    if not mailing:
        await drop_others(db, body.email, None)
        db.add(Waitlist_Entry(email=body.email, reason=body.reason))
        await db.commit()
        return answer
    mail = everyone < MAILS_PER_DAY and one < MAILS_PER_EMAIL
    token = secrets.token_urlsafe(32)
    db.add(Waitlist_Entry(
        email=body.email,
        reason=body.reason,
        status="unconfirmed",
        token_hash=_hash(token),
        mailed_at=now if mail else None,
    ))
    await db.flush()
    await forget_unconfirmed(db, now - CONFIRM_WITHIN, UNCONFIRMED_KEPT)
    await db.commit()
    if mail:
        tasks.add_task(_mail_link, body.email, token)
    return answer


async def _mail_link(email: str, token: str) -> None:
    if await send_confirm_email(email, token):
        return
    async with get_sessionmaker()() as db:
        entry = await find_by_token(db, _hash(token), datetime.datetime.now(datetime.UTC) - CONFIRM_WITHIN)
        if entry is not None:
            entry.mailed_at = None
            await db.commit()


@router.post("/waitlist/confirm", status_code=status.HTTP_204_NO_CONTENT)
async def confirm_request(body: WaitlistToken, db: AsyncSession = Depends(get_session)) -> None:
    since = datetime.datetime.now(datetime.UTC) - CONFIRM_WITHIN
    entry = await find_by_token(db, _hash(body.token), since)
    if entry is not None:
        await hold_waitlist(db)
        entry = await find_by_token(db, _hash(body.token), since)
    if entry is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "This link was already used or has expired. Join the waitlist again."
        )
    if await is_approved(db, entry.email):
        await db.delete(entry)
    else:
        await drop_others(db, entry.email, entry.id)
        entry.status = "waiting"
        entry.token_hash = None
    await db.commit()


def _keys(address: str) -> tuple[str, str]:
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return _hash(address), _hash(address)
    if ip.version == 6 and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    person, network = (32, 24) if ip.version == 4 else (64, 48)
    return _hash(_block(ip, person)), _hash(_block(ip, network))


def _block(ip: ipaddress.IPv4Address | ipaddress.IPv6Address, bits: int) -> str:
    return str(ipaddress.ip_interface(f"{ip}/{bits}").network)


def _hash(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def _forget_yesterday(today: datetime.date) -> None:
    global _senders_day
    if _senders_day != today:
        senders.reset()
        networks.reset()
        _senders_day = today


def _too_many() -> HTTPException:
    return HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many requests today. Try again tomorrow.")
