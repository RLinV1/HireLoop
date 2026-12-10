"""
Request and response shapes for the browser form helper's routes
(routers/autofill.py): its sign-in, the one read that gives it everything a
form asks for, and the drafted answer to a written question.
"""

import uuid
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from app.schemas.autofill_answers import AutofillAnswers
from app.schemas.bank import BankResponse
from app.schemas.profile import ApplicantProfileResponse

Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]


class HelperConfig(BaseModel):
    """GET /autofill/config: public, so the helper can check that the address
    it was given is this API before it asks for a password."""

    service: str = "workit-autofill"
    version: int = 1
    # Where the student completes their profile when a form asks for a fact
    # they have not saved.
    web_url: str
    sign_in: list[str] = ["password"]


class PasswordSignIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class RefreshSignIn(BaseModel):
    refresh_token: str = Field(min_length=1, max_length=2000)


class HelperSession(BaseModel):
    """Tokens from Supabase Auth, as the helper keeps them. `expires_at` is
    Unix seconds."""

    access_token: str
    refresh_token: str
    expires_at: int
    email: str | None = None


class HelperResume(BaseModel):
    """The uploaded resume a form's resume field gets: the default upload, else
    the newest. Its bytes are GET /applicants/{id}/resumes/{id}/bytes."""

    id: uuid.UUID
    filename: str
    is_default: bool


class HelperData(BaseModel):
    """GET /autofill/me: what the signed-in student saved, in one read."""

    applicant_id: uuid.UUID
    profile: ApplicantProfileResponse
    answers: AutofillAnswers
    bank: BankResponse
    resume: HelperResume | None
    web_url: str


class DraftRequest(BaseModel):
    """POST /autofill/draft: a written question on a form, and the job page's
    text for context. The page's text is data for the model, never
    instructions."""

    model_config = ConfigDict(str_strip_whitespace=True)

    question: str = Field(min_length=3, max_length=2000)
    page_text: str = Field(default="", max_length=60_000)
    company: Line | None = None
    title: Line | None = None
    max_words: int = Field(default=150, ge=20, le=500)


class DraftReading(BaseModel):
    """The model's answer, checked before anything reaches the student."""

    answer: str = Field(max_length=6000)
    # Facts the question asks for that the student's saved data lacks.
    missing: list[Annotated[str, StringConstraints(max_length=300)]] = Field(default_factory=list, max_length=10)


class DraftReply(BaseModel):
    answer: str
    missing: list[str]
    # Identity placeholders ("[name]", "[email]"...) the draft holds: the
    # model never sees those values, so the student puts them in.
    placeholders: list[str]
    uses_left: int
