"""The applicant's own imported LinkedIn connections (docs/connections.md)."""

import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class KnownPersonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    profile_url: str | None = None
    position: str = ""
    connected_on: datetime.date | None = None
    kind: Literal["recruiter", "hiring_team", "peers", "company"] = "company"
    why: str = ""


class MyConnections(BaseModel):
    count: int
    imported_at: datetime.datetime | None = None
