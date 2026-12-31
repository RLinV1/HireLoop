"""Limits on password and code tries, kept in Postgres (`limited_tries`): a
restart keeps them and every API process counts together. Each try is one row
that leaves the sliding window at `expires_at`. The key is stored as a hash.
"""

import asyncio
import contextlib
import datetime
import hashlib
import logging
import math
import uuid
from collections.abc import AsyncIterator

from fastapi import HTTPException, status
from sqlalchemy import delete, extract, func, select

from app.db import get_sessionmaker
from app.models.limited_tries import Limited_Try

logger = logging.getLogger(__name__)

CLEAR_SECONDS = 600


class SharedLimit:
    def __init__(self, name: str, limit: int, window_seconds: int, what: str = "tries"):
        self.name = name
        self.limit = limit
        self.window = datetime.timedelta(seconds=window_seconds)
        self.what = what

    def _hashed(self, key: str) -> str:
        return hashlib.sha256(f"{self.name}:{key}".encode()).hexdigest()

    async def begin(self, key: str) -> uuid.UUID:
        """Count one try, or raise a 429 with Retry-After. The lock makes tries
        sent at once take turns, so they cannot all pass. The try is committed
        on its own, whatever becomes of the request."""
        hashed, now = self._hashed(key), func.clock_timestamp()
        async with get_sessionmaker()() as db:
            await db.execute(select(func.pg_advisory_xact_lock(func.hashtextextended(hashed, 0))))
            wait = await db.scalar(
                select(extract("epoch", Limited_Try.expires_at - now))
                .where(Limited_Try.key == hashed, Limited_Try.expires_at > now)
                .order_by(Limited_Try.expires_at.desc())
                .offset(self.limit - 1)
                .limit(1)
            )
            if wait is not None:
                raise self._refused(max(1, math.ceil(wait)))
            made = Limited_Try(id=uuid.uuid4(), key=hashed, expires_at=now + self.window)
            db.add(made)
            await db.commit()
            return made.id

    def _refused(self, wait: int) -> HTTPException:
        minutes = math.ceil(wait / 60)
        return HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Too many {self.what}. Wait {minutes} minute{'s' if minutes != 1 else ''} and try again.",
            headers={"Retry-After": str(wait)},
        )

    async def forgive(self, made: uuid.UUID) -> None:
        """Take back one try: it was not refused, or never reached the other side."""
        async with get_sessionmaker()() as db:
            await db.execute(delete(Limited_Try).where(Limited_Try.id == made))
            await db.commit()

    async def succeeded(self, key: str) -> None:
        async with get_sessionmaker()() as db:
            await db.execute(delete(Limited_Try).where(Limited_Try.key == self._hashed(key)))
            await db.commit()


async def clear_expired() -> None:
    async with get_sessionmaker()() as db:
        await db.execute(delete(Limited_Try).where(Limited_Try.expires_at <= func.now()))
        await db.commit()


async def _keep_clearing() -> None:
    while True:
        await asyncio.sleep(CLEAR_SECONDS)
        try:
            await clear_expired()
        except Exception as exc:
            logger.warning("clearing old tries failed: %s", type(exc).__name__)


@contextlib.asynccontextmanager
async def running() -> AsyncIterator[None]:
    task = asyncio.create_task(_keep_clearing())
    try:
        yield
    finally:
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task
