import datetime
import uuid
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Shown = Literal["open", "deleted"]
Reason = Literal["duplicate", "closed", "broken_link", "wrong_details", "scam", "other"]


class JobReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason: Reason = "duplicate"
    job_ids: list[uuid.UUID] = Field(default=[], max_length=10)
    keep_id: uuid.UUID | None = None
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500, pattern=r"^[^\x00]*$")] = ""

    @model_validator(mode="after")
    def fits_its_reason(self) -> Self:
        if self.reason == "duplicate" and not self.job_ids:
            raise ValueError("Pick at least one other job.")
        if self.reason != "duplicate" and (self.job_ids or self.keep_id):
            raise ValueError("Only a duplicate report names other jobs.")
        if self.reason == "other" and not self.note:
            raise ValueError("Say what is wrong with this job.")
        return self


class DuplicateOption(BaseModel):
    id: uuid.UUID
    title: str
    company: str
    location: str | None
    posted_at: datetime.datetime | None
    apply_url: str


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
    reason: Reason
    keep_id: uuid.UUID | None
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


class JobIds(BaseModel):
    model_config = ConfigDict(extra="forbid")

    job_ids: list[uuid.UUID] = Field(min_length=1, max_length=100)


class JobsClosed(BaseModel):
    closed: list[uuid.UUID]


class DuplicatesPage(BaseModel):
    reports: list[ReportEntry]
    merges: list[MergeEntry]
    counts: dict[Shown, int]
    page_size: int
