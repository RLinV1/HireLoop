"""Request/response shapes for the applicant profile (GET + PATCH)."""

import re
from typing import Any
from urllib.parse import urlsplit
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    ValidationInfo,
    field_validator,
    model_validator,
)
from pydantic_core import PydanticCustomError

from app.services.names import split_name


class ApplicantProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    # NULL means the sign-in email (Applicant_Profile.email_for_employers).
    contact_email: str | None
    full_name: str
    first_name: str | None
    middle_name: str | None
    last_name: str | None
    phone_number: str | None
    headline: str | None
    linkedin_url: str | None
    portfolio_url: str | None
    github_url: str | None
    other_url: str | None
    location: str | None = None
    # The phone's country calling code, "+44" (#305). None: not saved.
    phone_country: str | None = None
    # Where the student will work from (#286). None: use `location`.
    work_location: str | None = None
    # The resume header's Additional line (KAN-436)
    resume_header_extra: str | None = None
    # KAN-298: the Settings opt-in for the daily job-match digest (bell and
    # email alike). Off until the student turns it on.
    job_alerts_enabled: bool
    notify_submitted: bool = False
    notify_needs_input: bool = False
    notify_errors: bool = False
    follow_up_days: int

    @model_validator(mode="after")
    def _parts_from_full_name(self) -> "ApplicantProfileResponse":
        # A row written before the split (KAN-326), or by code that predates
        # it, has full_name alone: answer it split, so every reader gets parts.
        if self.first_name is None:
            self.first_name, self.middle_name, self.last_name = split_name(self.full_name)
        return self


class FillProfile(BaseModel):
    """The Fill engine's own profile and policies for the student, in the
    engine's shapes (nested sections by dotted key; models/CLAUDE.md, "The
    Fill engine's profile"). Empty objects when they brought none."""

    profile: dict[str, Any]
    policies: dict[str, Any]


LINK_FIELDS = ("linkedin_url", "portfolio_url", "github_url", "other_url")
# The resume header's Additional line fits one line of the contact line's
# small type (KAN-436): longer, it wraps and the header grows
RESUME_HEADER_EXTRA_MAX = 100
# A country calling code is 1 to 3 digits and never starts with 0 (ITU E.164)
_CALLING_CODE = re.compile(r"[1-9]\d{0,2}")
_COUNTRY_AND_CODE = re.compile(r"([^\W\d_][^\d_()+<>]{0,59}?) ?\(\+([1-9]\d{0,2})\)")


def calling_code(value: str | None) -> str | None:
    """A phone country code as stored: "+" and its digits. "44", "+44",
    "0044" and "+ 44" all save as "+44"; a country with its code, as the
    Profile page's picker gives it, saves as "Canada (+1)" (#352: the US and
    Canada share +1). Anything else is refused."""
    if not value:
        return None
    if picked := _COUNTRY_AND_CODE.fullmatch(" ".join(value.split())):
        return f"{picked[1]} (+{picked[2]})"
    digits = re.sub(r"[\s().-]", "", value)
    if digits.startswith("+"):
        digits = digits[1:]
    elif digits.startswith("00"):
        digits = digits[2:]
    if not _CALLING_CODE.fullmatch(digits):
        raise PydanticCustomError("calling_code", "Pick a country, or enter a code such as +44")
    return f"+{digits}"


def web_link(value: str | None) -> str | None:
    """A link as stored: an http(s) address with a host that has a dot.
    "linkedin.com/in/jake" gains "https://", so every reader can put it in an
    href as it is. Anything else, a "javascript:" link included, is refused:
    the Profile page and the resume headers make these clickable."""
    if not value:
        return None
    if "://" not in value:
        value = f"https://{value}"
    parts = urlsplit(value)
    host = parts.hostname or ""
    if parts.scheme.lower() not in ("http", "https") or "." not in host or " " in value:
        # A custom error, so the 422's msg has no "Value error, " in front.
        raise PydanticCustomError(
            "web_link", "Enter a web address, such as linkedin.com/in/your-name"
        )
    return value


class ApplicantProfileUpdate(BaseModel):
    """PATCH body. Only fields present in the JSON are applied;
    use model.model_fields_set to tell sent-as-null from omitted.
    An empty string clears a field, the same as null.

    The name comes as parts (Settings) or as one line (the resume editor's
    header); routers/profiles.py keeps full_name and the parts in step. A
    first or last name sent must not be blank: both are required, as at
    signup. The middle name may be cleared."""

    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str | None = Field(None, min_length=1, max_length=50)
    first_name: str | None = Field(None, min_length=1, max_length=50)
    middle_name: str | None = Field(None, max_length=50)
    last_name: str | None = Field(None, min_length=1, max_length=50)
    contact_email: EmailStr | None = Field(None, max_length=100)
    phone_number: str | None = Field(None, max_length=30)
    headline: str | None = Field(None, max_length=50)
    linkedin_url: str | None = Field(None, max_length=500)
    portfolio_url: str | None = Field(None, max_length=500)
    github_url: str | None = Field(None, max_length=500)
    other_url: str | None = Field(None, max_length=500)
    # Where the student lives (KAN-372), as forms ask it: "Stony Brook, NY".
    location: str | None = Field(None, max_length=100)
    # The phone's country and calling code (#305, #352), checked by `calling_code`
    phone_country: str | None = Field(None, max_length=80)
    # Where the student will work from, as forms ask it (#286)
    work_location: str | None = Field(None, max_length=100)
    # The resume header's Additional line (KAN-436): one short line
    resume_header_extra: str | None = Field(None, max_length=RESUME_HEADER_EXTRA_MAX)
    job_alerts_enabled: bool | None = None
    notify_submitted: bool | None = None
    notify_needs_input: bool | None = None
    notify_errors: bool | None = None
    follow_up_days: int | None = Field(None, ge=0, le=60)

    @field_validator(
        "contact_email", "phone_number", "headline", "middle_name", "location", "resume_header_extra",
        "phone_country", "work_location", *LINK_FIELDS,
        mode="before",
    )
    @classmethod
    def _blank_is_none(cls, value: object) -> object:
        return None if isinstance(value, str) and not value.strip() else value

    @field_validator(*LINK_FIELDS)
    @classmethod
    def _web_link(cls, value: str | None) -> str | None:
        return web_link(value)

    @field_validator("phone_country")
    @classmethod
    def _calling_code(cls, value: str | None) -> str | None:
        return calling_code(value)

    @field_validator("follow_up_days")
    @classmethod
    def _days_never_null(cls, value: int | None) -> int | None:
        if value is None:
            raise ValueError("follow_up_days must be a number of days, 0 for off")
        return value

    @field_validator("job_alerts_enabled", "notify_submitted", "notify_needs_input", "notify_errors")
    @classmethod
    def _alerts_on_or_off(cls, value: bool | None, info: ValidationInfo) -> bool | None:
        # Left out means "no change"; an explicit null would reach the NOT NULL
        # column and come back as a 500 instead of a 422.
        if value is None:
            raise ValueError(f"{info.field_name} must be true or false")
        return value


class HeaderOffer(BaseModel):
    """A value the header has that differs from the profile's: the note's
    Use This saves it (PATCH .../profile)."""

    field: str
    value: str


class ResumeProfileChange(HeaderOffer):
    current: str | None


class HeaderFill(BaseModel):
    """What an upload's header did to the profile: each field it filled,
    with the value; what it offers in place of a value the profile already
    has; and whether free text was left that the Additional line could not
    take."""

    added: dict[str, str] = {}
    offers: list[HeaderOffer] = []
    overflow: bool = False
