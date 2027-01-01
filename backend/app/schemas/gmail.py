"""Request and response shapes for Gmail notifications (routers/gmail.py).
No shape here ever carries a stored secret back out."""

import datetime
from typing import Literal
from urllib.parse import urlsplit

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
)

from app.schemas.site_accounts import Url

MAX_LINK = 2048


def check_link(value: str) -> str:
    """A link for a notice email: http or https, no userinfo
    (https://good.com@evil.com), no control characters or spaces, a plain
    ASCII host, at most MAX_LINK characters. Raises ValueError."""
    if len(value) > MAX_LINK:
        raise ValueError(f"The link is longer than {MAX_LINK} characters.")
    if any(ord(c) <= 32 or ord(c) == 127 or 0x80 <= ord(c) <= 0x9F for c in value):
        raise ValueError("The link has a space or control character.")
    try:
        parts = urlsplit(value)
        host = parts.hostname
        parts.port  # noqa: B018 - raises ValueError on a bad port
    except ValueError:
        raise ValueError("The link is not a valid address.") from None
    if parts.scheme not in ("http", "https"):
        raise ValueError("The link must start with http:// or https://.")
    if "@" in parts.netloc:
        raise ValueError("The link must not hold a user name or password.")
    if not host or not host.isascii():
        raise ValueError("The link needs a plain ASCII host name.")
    return value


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
    read_available: bool = False
    setup_needed: bool = False
    read_replies: bool = False
    read_error: str | None = None
    read_codes: bool = False
    can_send: bool = True
    can_read: bool = False
    notices_from: str | None = None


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
    read_replies: Literal[False] | None = None
    read_codes: bool | None = None


class CodeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    url: Url
    since: AwareDatetime
    wide: bool = False


class CodeAnswer(BaseModel):
    code: str | None = None
    sender: str | None = None
    at: datetime.datetime | None = None
    for_page: bool = False
    reason: Literal["none", "several"] | None = None
    link: str | None = None


class CheckResult(BaseModel):
    found: int
    error: str | None = None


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
    link: str | None = Field(None, max_length=MAX_LINK)

    @field_validator("link")
    @classmethod
    def _plain_link(cls, value: str | None) -> str | None:
        if value is not None:
            try:
                return check_link(value)
            except ValueError as exc:
                raise ValueError(str(exc)) from None
        return value
