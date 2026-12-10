"""Request and response shapes for Gmail notifications (routers/gmail.py).
No shape here ever carries a stored secret back out."""

import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class GmailStatus(BaseModel):
    connected: bool
    # Whether this server has a Google OAuth client, so Settings can offer
    # "Sign in with Google" beside the app password.
    oauth_available: bool
    method: Literal["smtp", "oauth"] | None = None
    address: str | None = None
    notify_submitted: bool = True
    notify_needs_input: bool = True
    notify_errors: bool = True
    last_sent_at: datetime.datetime | None = None
    last_error: str | None = None


class AppPasswordConnect(BaseModel):
    model_config = ConfigDict(extra="forbid")

    address: EmailStr
    # Google shows it as four groups of four letters; spaces are dropped.
    app_password: str = Field(min_length=16, max_length=64)


class GmailPrefs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    notify_submitted: bool | None = None
    notify_needs_input: bool | None = None
    notify_errors: bool | None = None


class OAuthStart(BaseModel):
    url: str


class OAuthComplete(BaseModel):
    """POST .../gmail/oauth/complete: what Google sent back to the callback."""

    state: str = Field(max_length=2000)
    code: str | None = Field(None, max_length=2000)
    error: str | None = Field(None, max_length=200)


class TestResult(BaseModel):
    sent: bool
    error: str | None = None


class NotifyRequest(BaseModel):
    """POST .../gmail/notify: the extension's own notice, for a form it filled
    that HireLoop's queue does not track. Short fields, plain text only."""

    model_config = ConfigDict(extra="forbid")

    kind: Literal["submitted", "needs_input", "error"]
    title: str | None = Field(None, max_length=200)
    company: str | None = Field(None, max_length=200)
    detail: str | None = Field(None, max_length=500)
    link: str | None = Field(None, max_length=2000, pattern=r"^https?://")
