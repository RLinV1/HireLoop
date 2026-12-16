"""
Personal Claude tokens (docs/claude-mcp.md): a long-lived access token for
the HireLoop MCP server, for the clients that can't do the OAuth sign-in
(Claude Desktop's local servers through the stdio bridge, app/connector/stdio.py)
or a header-only setup in Claude Code. The extension's popup makes one
(routers/claude_requests.py, POST /autofill/claude/token).

A personal token is a row in connector_tokens like an OAuth access token,
so oauth.Provider.load_access_token accepts it with no change; it belongs to
one fixed client, PERSONAL_CLIENT, whose secret nobody knows, so /token can
never mint or refresh one. Each applicant holds at most one: making a new one
revokes the old, under a lock on the applicant's row (`make`). Only its sha256 is stored; the token is shown once.
"""

import datetime
import secrets
import uuid

from mcp.shared.auth import OAuthClientInformationFull
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.connector.oauth import PERSONAL_CLIENT, SCOPE, _hash, _now
from app.models.connector import Connector_Client, Connector_Token
from app.models.profiles import Applicant_Profile

PERSONAL_TTL = datetime.timedelta(days=365)
PREFIX = "hl_"


def _client_info() -> dict:
    return OAuthClientInformationFull(
        client_id=PERSONAL_CLIENT,
        client_name="HireLoop personal token",
        # Never used: no one knows the secret, so no code is ever traded here.
        client_secret=secrets.token_urlsafe(32),
        redirect_uris=["http://localhost/personal-token"],
        grant_types=["authorization_code"],
        token_endpoint_auth_method="client_secret_post",
        scope=SCOPE,
    ).model_dump(mode="json")


async def _ensure_client(db: AsyncSession) -> None:
    if await db.scalar(select(Connector_Client.client_id).where(Connector_Client.client_id == PERSONAL_CLIENT)):
        return
    # Two first-ever tokens at once both find no client; the second insert
    # is skipped rather than failing on the key.
    await db.execute(insert(Connector_Client).values(
        client_id=PERSONAL_CLIENT, info=_client_info(),
    ).on_conflict_do_nothing(index_elements=["client_id"]))


async def revoke(db: AsyncSession, applicant_id: uuid.UUID) -> None:
    await db.execute(delete(Connector_Token).where(
        Connector_Token.client_id == PERSONAL_CLIENT, Connector_Token.applicant_id == applicant_id,
    ))


async def make(db: AsyncSession, applicant_id: uuid.UUID) -> tuple[str, datetime.datetime]:
    """A new personal token for the applicant, the old one revoked. Flushes;
    the caller commits.

    The applicant's row is locked first, so two tokens made at once take
    turns: the second waits for the first to commit, then revokes it.
    Without the lock each revoked only what was there before both started,
    and the applicant held two."""
    await db.execute(select(Applicant_Profile.id).where(Applicant_Profile.id == applicant_id).with_for_update())
    await _ensure_client(db)
    await revoke(db, applicant_id)
    token = PREFIX + secrets.token_urlsafe(32)
    expires = _now() + PERSONAL_TTL
    db.add(Connector_Token(
        token_hash=_hash(token), kind="access", grant_id=uuid.uuid4(), client_id=PERSONAL_CLIENT,
        applicant_id=applicant_id, scopes=[SCOPE], resource=None, expires_at=expires,
    ))
    await db.flush()
    return token, expires


async def current(db: AsyncSession, applicant_id: uuid.UUID) -> datetime.datetime | None:
    """When the applicant's live personal token expires; None when they hold none."""
    return await db.scalar(select(Connector_Token.expires_at).where(
        Connector_Token.client_id == PERSONAL_CLIENT, Connector_Token.applicant_id == applicant_id,
        Connector_Token.expires_at > _now(),
    ))
