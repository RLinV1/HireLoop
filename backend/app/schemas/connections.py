"""Possible connections for one job (services/connections.py,
docs/connections.md)."""

import datetime
import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.schemas.cover_letters import ClaimOut
from app.schemas.linkedin_connections import KnownPersonOut

Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]
Kind = Literal["recruiter", "hiring_team", "peers", "alumni", "company"]


class PostingContactOut(BaseModel):
    """Someone the posting itself names. Read from the posting on each
    request; HireLoop keeps no copy."""

    role: str
    name: str | None = None
    email: str | None = None
    # On a company's list: the posting that names them.
    job_id: uuid.UUID | None = None
    job_title: str | None = None


class SearchLinkOut(BaseModel):
    """A people search the applicant opens in their own browser. HireLoop
    builds the address and never reads the page."""

    kind: Kind
    label: str
    why: str
    url: str


class FoundPersonOut(BaseModel):
    """Someone a web search found, with the page that names them. Kept for
    the applicant who asked; HireLoop never opens the page."""

    name: str
    title: str
    kind: Kind
    why: str
    source_url: str


class Connections(BaseModel):
    company: str
    title: str
    # The schools the alumni searches used: the applicant's education
    # entries. Empty when signed out or none are saved.
    schools: list[str] = []
    contacts: list[PostingContactOut] = []
    searches: list[SearchLinkOut] = []
    # The saved posting the answer used, when there was one.
    job_posting_id: uuid.UUID | None = None
    # Whether this applicant can search the web for people (POST
    # /connections/search): their own API key, or the stack's search model.
    web_search: bool = False
    known: list[KnownPersonOut] = []
    known_total: int = 0
    can_import: bool = False
    found: list[FoundPersonOut] = []
    found_at: datetime.datetime | None = None
    claude_prompt: str | None = None
    company_domain: str | None = None


class NoteRequest(BaseModel):
    """POST /connections/note: a short first message to one possible
    connection, which the applicant edits and sends themselves. The job is a
    saved posting (`job_posting_id`) or the open page's company, title and
    text."""

    model_config = ConfigDict(str_strip_whitespace=True)

    kind: Kind
    name: Line | None = None
    school: Line | None = None
    job_posting_id: uuid.UUID | None = None
    company: Line | None = None
    title: Line | None = None
    posting: str = Field(default="", max_length=60_000)


class NoteReply(BaseModel):
    note: str
    uses_left: int
    claims: list[ClaimOut] = []


class WebSearchRequest(BaseModel):
    """POST /connections/search: find people for one job with a model that
    searches the web live. The job is a saved posting (`job_posting_id`) or
    the open page's company and title."""

    model_config = ConfigDict(str_strip_whitespace=True)

    job_posting_id: uuid.UUID | None = None
    company: Line | None = None
    title: Line | None = None


class WebSearchReply(BaseModel):
    people: list[FoundPersonOut]
    uses_left: int
