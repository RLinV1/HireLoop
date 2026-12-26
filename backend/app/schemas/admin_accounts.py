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


class AdminActivity(BaseModel):
    online: int
    active_today: int
    new_users: int
    forms_filled: int
    applications_sent: int
    in_progress: int


class AdminFlag(BaseModel):
    model_config = ConfigDict(extra="forbid")

    is_admin: bool
