"""Request and response shapes for the cover-letter library (routers/cover_letters.py)."""

import datetime
import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

# Postgres text takes no NUL byte: one would be a 500, so it is a 422 here.
NO_NUL = r"^[^\x00]*$"
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300, pattern=NO_NUL)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200, pattern=NO_NUL)]

# A letter is a page; the cap stops a pasted book, and matches the MCP tool's.
TEXT_LIMIT = 10_000



# The word limit a user may set on a written letter (`GenerateIn.max_words`).
MIN_WORD_LIMIT = 100
MAX_WORD_LIMIT = 800

class LetterJob(BaseModel):
    id: uuid.UUID
    company: str | None
    title: str | None
    url: str | None
    logo_url: str | None


class ClaimOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    kind: Literal["number", "name", "date", "outcome"]
    text: str
    sentence: str


class Letter(BaseModel):
    id: uuid.UUID
    name: str
    source: Literal["upload", "ollama", "claude", "own"]
    status: Literal["ready", "pending", "failed"]
    error: str | None
    text: str
    job_id: uuid.UUID | None
    company: str | None
    title: str | None
    page_url: str | None
    filename: str | None
    has_file: bool
    is_default: bool
    edited: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime
    job: LetterJob | None
    claims: list[ClaimOut] = []


class LetterIn(BaseModel):
    """POST /letters: a letter the applicant typed or pasted."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: Name
    text: str = Field(min_length=1, max_length=TEXT_LIMIT, pattern=NO_NUL)
    job_id: uuid.UUID | None = None
    company: Short | None = None
    title: Short | None = None


class LetterPatch(BaseModel):
    """PATCH /letters/{id}: only the fields sent change."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: Name | None = None
    text: str | None = Field(default=None, min_length=1, max_length=TEXT_LIMIT, pattern=NO_NUL)
    is_default: bool | None = None
    job_id: uuid.UUID | None = None


class GenerateIn(BaseModel):
    """POST /letters/generate and POST /autofill/cover-letter."""

    model_config = ConfigDict(str_strip_whitespace=True)

    job_id: uuid.UUID | None = None
    company: Short | None = None
    title: Short | None = None
    posting: str | None = Field(default=None, max_length=60_000)
    page_url: str | None = Field(default=None, max_length=2000)
    base_letter_id: uuid.UUID | None = None
    writer: Literal["local", "claude"] | None = None
    notes: str | None = Field(default=None, max_length=2000)
    # The most words the local model's letter body may run to; unset is 300-400.
    max_words: int | None = Field(default=None, ge=MIN_WORD_LIMIT, le=MAX_WORD_LIMIT)


class LetterReading(BaseModel):
    """What the local model answers: the letter, and facts it lacked."""

    letter: str
    missing: list[str] = []


class Match(BaseModel):
    """GET /autofill/cover-letter: which rule found the letter."""

    letter: Letter | None
    match: Literal["job", "default", "latest"] | None
