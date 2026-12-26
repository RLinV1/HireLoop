import datetime
import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints

from app.schemas.auth import NormalizedEmail

WaitlistStatus = Literal["waiting", "approved", "declined"]


class WaitlistRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: NormalizedEmail
    reason: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000, pattern=r"^[^\x00]*$")
    ]
    captcha_token: str | None = None


class WaitlistMode(BaseModel):
    invite_only: bool


class WaitlistEntry(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    reason: str
    status: WaitlistStatus
    created_at: datetime.datetime
    emailed_at: datetime.datetime | None


class WaitlistPage(BaseModel):
    entries: list[WaitlistEntry]
    counts: dict[WaitlistStatus, int]
    page_size: int
