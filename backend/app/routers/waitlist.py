import datetime
import hashlib

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.client_address import relayed_address
from app.config import get_settings
from app.db import get_session
from app.queries.waitlist import add_request, count_requested_since
from app.schemas.waitlist import WaitlistMode, WaitlistRequest
from app.services.rate_limit import FailedAttempts
from app.services.turnstile import verify_turnstile

router = APIRouter(tags=["waitlist"])

PER_SENDER_PER_DAY = 5
PER_DAY = 200

senders = FailedAttempts(limit=PER_SENDER_PER_DAY, window_seconds=86_400)
_senders_day: datetime.date | None = None


@router.get("/waitlist", response_model=WaitlistMode)
async def waitlist_mode() -> WaitlistMode:
    return WaitlistMode(invite_only=get_settings().invite_only)


@router.post("/waitlist", status_code=status.HTTP_202_ACCEPTED)
async def join_waitlist(
    body: WaitlistRequest,
    request: Request,
    db: AsyncSession = Depends(get_session),
) -> dict:
    if not get_settings().invite_only:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Anyone can sign up here. There is no waitlist.")
    today = datetime.datetime.now(datetime.UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    _forget_yesterday(today.date())
    sender = hashlib.sha256(relayed_address(request, "x-workit-client-ip").encode()).hexdigest()
    if senders.blocked(sender):
        raise _too_many()
    senders.begin(sender)
    await verify_turnstile(body.captcha_token)
    if await count_requested_since(db, today) >= PER_DAY:
        raise _too_many()
    await add_request(db, body.email, body.reason)
    await db.commit()
    return {}


def _forget_yesterday(today: datetime.date) -> None:
    global _senders_day
    if _senders_day != today:
        senders.reset()
        _senders_day = today


def _too_many() -> HTTPException:
    return HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many requests today. Try again tomorrow.")
