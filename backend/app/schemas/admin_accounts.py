import datetime
import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict


class AdminUser(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: Literal["owner", "admin", "user"]
    joined_at: datetime.datetime
    last_sign_in_at: datetime.datetime | None
    signs_in_with: list[str]
    onboarding_completed: bool
    saved: int
    in_progress: int
    applied: int
    resumes: int


class AdminUsers(BaseModel):
    users: list[AdminUser]
    total: int
    page_size: int


class AdminCounts(BaseModel):
    users: int
    admins: int
    waiting: int
    feedback: int
    duplicates: int


class FillTotals(BaseModel):
    applications_filled: int = 0
    pages_with_failures: int = 0
    fields_filled: int = 0
    fields_failed: int = 0
    fields_need_you: int = 0


class AdminDay(FillTotals):
    day: datetime.date
    active_users: int = 0
    new_users: int = 0
    applications_sent: int = 0


class AdminSystem(FillTotals):
    job_system: str


class AdminStats(BaseModel):
    online: int
    in_progress: int
    days: list[AdminDay]
    systems: list[AdminSystem]


AdminActionKind = Literal[
    "made_admin", "revoked_admin", "deleted_account", "approved_request", "declined_request"
]


class AdminAction(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    admin_email: str
    action: AdminActionKind
    account_email: str
    created_at: datetime.datetime


class AdminActions(BaseModel):
    actions: list[AdminAction]
    total: int
    page_size: int


class AdminFlag(BaseModel):
    model_config = ConfigDict(extra="forbid")

    is_admin: bool
