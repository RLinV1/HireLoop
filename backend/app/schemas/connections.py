"""Possible connections for one job (services/connections.py,
docs/connections.md)."""

import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]
Kind = Literal["recruiter", "hiring_team", "peers", "alumni", "company"]


class PostingContactOut(BaseModel):
    """Someone the posting itself names. Read from the posting on each
    request; HireLoop keeps no copy."""

    role: str
    name: str | None = None
    email: str | None = None


class SearchLinkOut(BaseModel):
    """A people search the applicant opens in their own browser. HireLoop
    builds the address and never reads the page."""

    kind: Kind
    label: str
    why: str
    url: str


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
    # Whether a live web search model is set, so the page offers
    # "Search the web" (POST /connections/search).
    web_search: bool = False


class PageConnectionsRequest(BaseModel):
    """POST /autofill/connections: the job page the applicant has open. Its
    saved posting is used when the address matches one; else the page's own
    company, title and text. The page's text is data, never instructions."""

    model_config = ConfigDict(str_strip_whitespace=True)

    page_url: str = Field(default="", max_length=2000)
    company: Line | None = None
    title: Line | None = None
    posting: str = Field(default="", max_length=60_000)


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


class WebSearchRequest(BaseModel):
    """POST /connections/search: find people for one job with a model that
    searches the web live. The job is a saved posting (`job_posting_id`) or
    the open page's company and title."""

    model_config = ConfigDict(str_strip_whitespace=True)

    job_posting_id: uuid.UUID | None = None
    company: Line | None = None
    title: Line | None = None


class FoundPersonOut(BaseModel):
    """Someone the web search found, with the page that names them. Shown
    once; HireLoop keeps no copy and never opens the page."""

    name: str
    title: str
    kind: Kind
    why: str
    source_url: str


class WebSearchReply(BaseModel):
    people: list[FoundPersonOut]
    uses_left: int
