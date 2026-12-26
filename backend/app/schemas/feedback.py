import datetime
import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints

FeedbackKind = Literal["problem", "idea", "other"]
FeedbackStatus = Literal["new", "done"]


class FeedbackRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: FeedbackKind
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000, pattern=r"^[^\x00]*$")
    ]


class FeedbackDone(BaseModel):
    model_config = ConfigDict(extra="forbid")

    done: bool


class FeedbackEntry(BaseModel):
    id: uuid.UUID
    kind: FeedbackKind
    message: str
    full_name: str
    email: str
    created_at: datetime.datetime
    done: bool


class FeedbackPage(BaseModel):
    entries: list[FeedbackEntry]
    counts: dict[FeedbackStatus, int]
    page_size: int
