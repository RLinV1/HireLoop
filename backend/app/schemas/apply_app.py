"""Shapes of the sign-in through the website and of Application Info's answers (routers/apply_app.py)."""

from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
)


class SignInStart(BaseModel):
    """The website's /app-sign-in page, for the app: the app's PKCE challenge
    (RFC 7636's S256, base64url with no padding, 43 characters)."""

    model_config = ConfigDict(extra="forbid")

    challenge: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class SignInCode(BaseModel):
    """The one-time code the page gives to the app, and its seconds to live.
    `paste`: whether the page may show the code to copy. Only HireLoop's admins
    (HIRELOOP_ADMINS), whose Developer checkout macOS can't hand the app's
    link; a student's page opens the link and shows no code, so nobody can
    talk a student into sending one."""

    code: str
    expires_in: int
    paste: bool


class SessionTrade(BaseModel):
    """The app's code and the verifier its challenge was made from."""

    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=100)
    verifier: str = Field(pattern=r"^[A-Za-z0-9._~-]{43,128}$")


class AppSession(BaseModel):
    """A Supabase session of the app's own, or of its web view's (D36): its holder refreshes it at Supabase Auth."""

    access_token: str
    refresh_token: str
    expires_at: int
    email: str | None = None


class WebViewCode(BaseModel):
    """The one-time code that signs the app's web view in to the website (D36), and its seconds to live."""

    code: str
    expires_in: int


class WebViewTrade(BaseModel):
    """The website's /app-session route, on its server: the code the web view brought (secrets.token_urlsafe(32))."""

    model_config = ConfigDict(extra="forbid")

    code: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


# A Needs you answer as HireLoop Auto Apply keeps it: the question as the form words it, and the answer ("" is a Skip).
AnsweredQuestion = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
AnsweredText = Annotated[str, StringConstraints(max_length=20000)]


# A fact's dotted key in the engine profile ("identity.pronouns"): never a file's path, which only the Mac knows.
def _not_reserved(key: str) -> str:
    if key.split(".")[0] in ("files", "answered_questions"):
        raise ValueError("files and answered_questions are not facts")
    return key


FACT_KEY = r"^[a-z0-9_]+(\.[a-z0-9_]+){0,4}$"
FactKey = Annotated[str, StringConstraints(pattern=FACT_KEY), AfterValidator(_not_reserved)]
FactValue = AnsweredText | list[AnsweredText] | bool | int | float


class AnsweredChange(BaseModel):
    """PATCH /apply-app/profile: what the student answered in HireLoop Auto
    Apply's Needs you, at most 100 of each: answers to questions no fact
    answered (the profile's `answered_questions`), and facts the Fill engine
    read from an answer (`remember`), by dotted key. The website's
    Application Info edits them the same way, and its Remove takes a
    question or a fact out (`remove_answered`, `remove_facts`), so the next
    form asks again."""

    model_config = ConfigDict(extra="forbid")

    answered: dict[AnsweredQuestion, AnsweredText | list[AnsweredText]] = Field(default={}, max_length=100)
    facts: dict[FactKey, FactValue] = Field(default={}, max_length=100)
    remove_answered: list[AnsweredQuestion] = Field(default=[], max_length=100)
    remove_facts: list[FactKey] = Field(default=[], max_length=100)


# Read back as stored, with no length cap: one over the PATCH's cap must not fail the whole read.
class SavedAnswer(BaseModel):
    question: str
    answer: str | list[str]  # "" is a Skip


class SavedFact(BaseModel):
    key: str  # dotted, as the PATCH takes it
    value: str | list[str] | bool | int | float


class SavedAnswers(BaseModel):
    """GET /apply-app/answered: what HireLoop fills from the student's own
    Fill engine profile (`fill_profile`) and from no field of HireLoop's, for
    Application Info to show and edit: their Needs you answers by question,
    and each fact no HireLoop field holds."""

    answered: list[SavedAnswer]
    facts: list[SavedFact]
