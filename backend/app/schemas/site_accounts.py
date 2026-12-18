"""
Shapes for routers/site_accounts.py: the sign-ins a student keeps on hiring
systems' sites. A summary never holds the password; only the reads the
student or their extension asks for by name do.
"""

import datetime
import uuid
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Url = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
Label = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Login = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=320)]


class SiteAccountSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    site: str
    label: str
    login: str
    sign_in_url: str
    created_at: datetime.datetime
    updated_at: datetime.datetime
    last_filled_at: datetime.datetime | None
    # When a password was last sent in the clear (site_account_reveals). Only
    # GET /site-accounts fills it; elsewhere it is None.
    last_revealed_at: datetime.datetime | None = None


class SiteAccountSecret(SiteAccountSummary):
    password: str


class SitePassword(BaseModel):
    password: str


class ForPage(BaseModel):
    """POST /site-accounts/for-page: the extension found a Create Account form
    on `url`. `login` is the email to use (else the profile's);
    `max_length` the password box's maxlength, when it has one."""

    url: Url
    label: Label = ""
    login: Login | None = None
    max_length: int | None = Field(default=None, ge=1, le=1000)


class ForPageReply(BaseModel):
    account: SiteAccountSecret
    # False: the student already had an account for this site; it is reused,
    # never replaced, so a sign-up form shown again can't lose a password.
    created: bool


class TypedSignIn(BaseModel):
    url: Url
    label: Label = ""
    login: Login
    password: str = Field(min_length=1, max_length=500)


class SignInPage(BaseModel):
    url: Url


class SiteAccountEdit(BaseModel):
    """PATCH: the student changed the password or email on the site itself,
    or renamed the row."""

    label: Label | None = None
    login: Login | None = None
    password: str | None = Field(default=None, min_length=1, max_length=500)


class SiteAccountNew(BaseModel):
    """POST /site-accounts: an account the student saves by hand, as in a
    password manager. `site` is the site's address or bare host name
    ("acme.wd5.myworkdayjobs.com"). No password: the server makes one."""

    site: Url
    label: Label = ""
    login: Login
    password: str | None = Field(default=None, min_length=1, max_length=500)
    max_length: int | None = Field(default=None, ge=1, le=1000)


class SiteAccountMade(BaseModel):
    account: SiteAccountSummary
    # The password the server made, once, when the request had none.
    password: str | None = None
