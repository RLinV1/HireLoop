"""
The browser extension's side of the HireLoop MCP server (docs/claude-mcp.md,
app/connector/hireloop.py): it hands a form's written questions to the
applicant's own Claude and reads the answers back. Signed in with the
extension's Supabase session, as the other /autofill routes.

POST   /autofill/claude/requests
       A form's job, written questions and the resume it gets
       (`resume_kind`, `resume_id`); answers {"id"}. Claude finds it with
       get_pending_questions and answers from that resume.
GET    /autofill/claude/requests/{id}
       What Claude saved so far: {"answers": {question id: text},
       "cover_letter", "done"}. The extension polls it.
DELETE /autofill/claude/requests/{id}
       The applicant stopped waiting: Claude no longer sees it.
GET    /autofill/claude/token
       {"has_token", "expires_at", "mcp_url"}: whether a personal token is live.
POST   /autofill/claude/token
       A new personal token for Claude Desktop or Claude Code, shown once
       ({"token", "expires_at", "mcp_url"}); the old one stops working.
DELETE /autofill/claude/token
       Revokes the personal token.

Applicant accounts only (403 otherwise). Requests older than a day are
deleted when the applicant makes a new one; at most MAX_OPEN wait at once.
"""

import datetime
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.connector import personal
from app.connector.hireloop import WAIT
from app.db import get_session
from app.deps import get_current_account
from app.models.claude_requests import Claude_Request
from app.queries.autofill import resume_rows
from app.schemas.auth import AccountType, AuthenticatedAccount

router = APIRouter(prefix="/autofill/claude", tags=["autofill"])

MAX_OPEN = 20
MAX_QUESTIONS = 40

Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]


class QuestionIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    id: str = Field(min_length=1, max_length=100)
    question: str = Field(min_length=1, max_length=2000)
    description: str | None = Field(default=None, max_length=2000)
    max_length: int | None = Field(default=None, ge=1, le=100_000)
    required: bool = False


class RequestIn(BaseModel):
    page_url: str = Field(min_length=1, max_length=2000)
    company: Short | None = None
    title: Short | None = None
    posting: str = Field(default="", max_length=60_000)
    questions: list[QuestionIn] = Field(default=[], max_length=MAX_QUESTIONS)
    cover_letter: bool = False
    # The resume the form gets, picked in the extension: Claude answers from
    # it (get_pending_questions' `resume`). One that isn't the applicant's is
    # dropped.
    resume_kind: Literal["uploaded", "built"] | None = None
    resume_id: uuid.UUID | None = None


class Created(BaseModel):
    id: uuid.UUID


class RequestOut(BaseModel):
    id: uuid.UUID
    answers: dict[str, str]
    cover_letter: str | None
    done: bool


class TokenStatus(BaseModel):
    has_token: bool
    expires_at: datetime.datetime | None
    mcp_url: str


class NewToken(BaseModel):
    token: str
    expires_at: datetime.datetime
    mcp_url: str


def _applicant(account: AuthenticatedAccount) -> uuid.UUID:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only applicant accounts can connect Claude.")
    return account.id


def _mcp_url() -> str:
    return f"{get_settings().connector_api_url.rstrip('/')}/mcp"


async def _mine(session: AsyncSession, applicant_id: uuid.UUID, request_id: uuid.UUID) -> Claude_Request:
    row = await session.get(Claude_Request, request_id)
    if row is None or row.applicant_id != applicant_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such request.")
    return row


async def _own_resume(session: AsyncSession, applicant_id: uuid.UUID, kind: str | None, resume_id: uuid.UUID | None):
    """The named resume when it is this applicant's, else None."""
    if kind is None or resume_id is None:
        return None
    return next((r for r in await resume_rows(session, applicant_id) if r.kind == kind and r.id == resume_id), None)


def _lock_key(applicant_id: uuid.UUID) -> int:
    """A signed 64-bit advisory lock key for one applicant's Claude requests."""
    return int.from_bytes(applicant_id.bytes[:8], "big", signed=True)


@router.post("/requests", response_model=Created, status_code=status.HTTP_201_CREATED)
async def create_request(
    body: RequestIn,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Created:
    applicant_id = _applicant(account)
    if not body.questions and not body.cover_letter:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Send at least one question or ask for a cover letter.")
    ids = [q.id for q in body.questions]
    if len(set(ids)) != len(ids):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Each question needs its own id.")
    # One request at a time per applicant from the count to the insert, so
    # requests sent at once can't all pass MAX_OPEN. The lock ends with the
    # transaction (the commit below).
    await session.execute(select(func.pg_advisory_xact_lock(_lock_key(applicant_id))))
    since = datetime.datetime.now(datetime.UTC) - WAIT
    await session.execute(delete(Claude_Request).where(
        Claude_Request.applicant_id == applicant_id, Claude_Request.created_at < since,
    ))
    waiting = await session.scalar(select(func.count()).select_from(Claude_Request).where(
        Claude_Request.applicant_id == applicant_id, Claude_Request.answered_at.is_(None),
    ))
    if waiting >= MAX_OPEN:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                            f"{MAX_OPEN} forms already wait for Claude. Ask Claude to answer them, or wait a day.")
    resume = await _own_resume(session, applicant_id, body.resume_kind, body.resume_id)
    row = Claude_Request(
        id=uuid.uuid4(), applicant_id=applicant_id, page_url=body.page_url, company=body.company or None,
        title=body.title or None, posting=body.posting,
        questions=[q.model_dump(exclude_none=True) for q in body.questions],
        answers={}, wants_cover_letter=body.cover_letter,
        resume_kind=resume.kind if resume else None, resume_id=resume.id if resume else None,
    )
    session.add(row)
    await session.commit()
    return Created(id=row.id)


@router.get("/requests/{request_id}", response_model=RequestOut)
async def read_request(
    request_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> RequestOut:
    row = await _mine(session, _applicant(account), request_id)
    return RequestOut(id=row.id, answers=row.answers, cover_letter=row.cover_letter, done=row.answered_at is not None)


@router.delete("/requests/{request_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_request(
    request_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Response:
    row = await _mine(session, _applicant(account), request_id)
    await session.delete(row)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/token", response_model=TokenStatus)
async def token_status(
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> TokenStatus:
    expires = await personal.current(session, _applicant(account))
    return TokenStatus(has_token=expires is not None, expires_at=expires, mcp_url=_mcp_url())


@router.post("/token", response_model=NewToken)
async def make_token(
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> NewToken:
    token, expires = await personal.make(session, _applicant(account))
    await session.commit()
    return NewToken(token=token, expires_at=expires, mcp_url=_mcp_url())


@router.delete("/token", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_token(
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Response:
    await personal.revoke(session, _applicant(account))
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
