"""
Request and response shapes for the browser form helper's routes
(routers/autofill.py): its sign-in, the one read that gives it everything a
form asks for, and the drafted answer to a written question.
"""

import datetime
import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from app.schemas.autofill_answers import AutofillAnswers
from app.schemas.bank import BankResponse
from app.schemas.profile import ApplicantProfileResponse

Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]


from app.schemas.auto_apply_settings import AutoApplySettings


class HelperConfig(BaseModel):
    """GET /autofill/config: public, so the helper can check that the address
    it was given is this API before it asks for a password."""

    service: str = "workit-autofill"
    version: int = 1
    # Where the student completes their profile when a form asks for a fact
    # they have not saved.
    web_url: str
    sign_in: list[str] = ["password"]


class AppliedPage(BaseModel):
    page_url: str = Field(min_length=1, max_length=2000, pattern=r"^[^\x00]*$")


class AppliedJob(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    job_id: uuid.UUID
    stage: str
    applied_at: datetime.datetime | None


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
    """The resume a form's resume field gets (`services/autofill.pick_resume`):
    the starred one, built or uploaded, else the newest upload. Its file is
    GET /autofill/resumes/{kind}/{id}/file."""

    id: uuid.UUID
    kind: Literal["uploaded", "built"] = "uploaded"
    filename: str
    is_default: bool


class ResumeOption(BaseModel):
    """One resume the extension's panel offers. `tailored_here`: a built
    resume tailored to the posting this page belongs to."""

    kind: Literal["uploaded", "built"]
    id: uuid.UUID
    name: str
    starred: bool
    tailored_here: bool = False
    # The web app page that shows this resume.
    view_url: str


class ResumeOptions(BaseModel):
    """GET /autofill/resumes: the applicant's resumes and which one the form
    gets. `job_posting_id`: the saved posting this page belongs to, if any."""

    resumes: list[ResumeOption]
    picked: ResumeOption | None
    job_posting_id: uuid.UUID | None


class PageScoreRequest(BaseModel):
    """POST /autofill/ats-score: one resume against the job page the
    applicant has open. A page that belongs to a saved posting is scored
    against that posting's own description (an application form rarely
    shows it); else against the page's title and text. No resume named means
    the one the form gets. The page's text is data, never instructions."""

    model_config = ConfigDict(str_strip_whitespace=True)

    page_url: str = Field(default="", max_length=2000)
    title: Line | None = None
    company: Line | None = None
    posting: str = Field(default="", max_length=60_000)
    resume_kind: Literal["uploaded", "built"] | None = None
    resume_id: uuid.UUID | None = None
    refine: bool = False


class HelperData(BaseModel):
    """GET /autofill/me: what the signed-in student saved, in one read, as
    the resume the form gets shows it: its header's name and contact details
    over the profile's, and its own entries and skills. Everything the resume
    does not show (Application answers, EEO, other links) is the profile's."""

    applicant_id: uuid.UUID
    profile: ApplicantProfileResponse
    answers: AutofillAnswers
    bank: BankResponse
    resume: HelperResume | None
    web_url: str
    # The profile fields the resume's header replaced (docs/extension-resume.md,
    # "Filling from the resume"): "name", "email", "phone", "location",
    # "linkedin_url", "github_url", "portfolio_url". `bank_from_resume`: the
    # bank is that resume's entries and skills, not every one saved.
    from_resume: list[str] = []
    bank_from_resume: bool = False
    # Settings > Auto Apply (routers/auto_apply_settings.py): whether the
    # extension submits a queued job's filled form and ticks its terms boxes.
    auto_apply: AutoApplySettings = AutoApplySettings()
    gmail_codes: Literal["on", "off"] | None = None


class DraftRequest(BaseModel):
    """POST /autofill/draft: a written question on a form, the job page's
    text for context, and the resume to write from. The page's text is data
    for the model, never instructions."""

    model_config = ConfigDict(str_strip_whitespace=True)

    question: str = Field(min_length=3, max_length=2000)
    page_text: str = Field(default="", max_length=60_000)
    company: Line | None = None
    title: Line | None = None
    max_words: int = Field(default=150, ge=20, le=500)
    # The resume the answer is written from: the one the form gets, picked
    # in the extension (docs/extension-resume.md). A resume that isn't this
    # applicant's, or none named, means the page's pick (`page_url`).
    page_url: str | None = Field(default=None, max_length=2000)
    resume_kind: Literal["uploaded", "built"] | None = None
    resume_id: uuid.UUID | None = None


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


class HelperAI(BaseModel):
    """GET /autofill/ai: which model can write a form's answers right now,
    so the extension drafts written questions on its own only when one can.
    `writer` is the Settings > AI Models choice; `local` says the stack's
    model answers (Local AI on and its model on Ollama, or a hosted
    endpoint); `claude` says the applicant has connected their own Claude
    to the MCP server (a live personal or OAuth token); `drafts_left` is
    today's `autofill` uses left (AI_AUTOFILL_CAP); `api_key` is the
    provider of the applicant's own saved API key, which drafts with no cap;
    `hosted` is the live, shared site, where `local` is always false."""

    writer: Literal["local", "claude"]
    local: bool
    claude: bool
    drafts_left: int
    api_key: Literal["anthropic", "openai"] | None = None
    hosted: bool = False
