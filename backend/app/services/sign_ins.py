import asyncio
import datetime
import logging
import uuid
from typing import NamedTuple

import httpx
from supabase_auth.errors import AuthError

from app.db import get_supabase

logger = logging.getLogger(__name__)

PAGE_SIZE = 1000
MAX_PAGES = 10


class SignIn(NamedTuple):
    at: datetime.datetime | None
    providers: list[str]


def _read(wanted: set[str]) -> dict[uuid.UUID, SignIn]:
    found: dict[uuid.UUID, SignIn] = {}
    for page in range(1, MAX_PAGES + 1):
        users = get_supabase().auth.admin.list_users(page=page, per_page=PAGE_SIZE)
        for user in users:
            if user.id in wanted:
                providers = (user.app_metadata or {}).get("providers") or []
                found[uuid.UUID(user.id)] = SignIn(user.last_sign_in_at, [str(p) for p in providers])
        if len(users) < PAGE_SIZE or len(found) == len(wanted):
            break
    return found


async def last_sign_ins(ids: list[uuid.UUID]) -> dict[uuid.UUID, SignIn]:
    if not ids:
        return {}
    try:
        return await asyncio.to_thread(_read, {str(i) for i in ids})
    except (AuthError, httpx.HTTPError):
        logger.exception("Couldn't read sign-in times")
        return {}
