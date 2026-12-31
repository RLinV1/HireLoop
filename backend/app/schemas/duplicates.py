import datetime
import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Shown = Literal["open", "deleted"]


class DuplicateReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    job_ids: list[uuid.UUID] = Field(min_length=1, max_length=10)
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500, pattern=r"^[^\x00]*$")] = ""


class DuplicateOption(BaseModel):
    id: uuid.UUID
    title: str
    company: str
    location: str | None


class JobsMerge(BaseModel):
    model_config = ConfigDict(extra="forbid")

    keep: uuid.UUID
    drop: list[uuid.UUID] = Field(min_length=1, max_length=10)
    report_id: uuid.UUID | None = None


class JobsMerged(BaseModel):
    moved: int


class DuplicateJob(BaseModel):
    id: uuid.UUID
    title: str
    company: str
    location: str | None
    posted_at: datetime.datetime | None
    apply_url: str
    source: str | None
    open: bool
    added_by_hand: bool
    merged: bool
    people: int


class ReportEntry(BaseModel):
    id: uuid.UUID
    note: str | None
    full_name: str
    email: str
    created_at: datetime.datetime
    jobs: list[DuplicateJob]


class MergeEntry(BaseModel):
    id: uuid.UUID
    kept: DuplicateJob
    dropped: DuplicateJob
    admin_email: str | None
    created_at: datetime.datetime


class DuplicatesPage(BaseModel):
    reports: list[ReportEntry]
    merges: list[MergeEntry]
    counts: dict[Shown, int]
    page_size: int
