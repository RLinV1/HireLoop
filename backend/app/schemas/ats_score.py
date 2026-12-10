"""Shapes for the ATS score (routers/ats_score.py, services/ats_score.py)."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

# A posting's text as a page sends it: past this it is cut, not refused.
MAX_POSTING_CHARS = 30_000


class AtsScoreRequest(BaseModel):
    """Which resume against which posting. The resume: `built_resume_id` or
    `resume_id` (an upload), or neither for the default resume. The posting:
    `job_posting_id` (one the Jobs page lists, or a tailored resume's own),
    or `title` and `description` as a page shows them (the extension).
    `refine` asks the model for keywords and suggestions too; it spends one
    Tailor use and never fails the request."""

    built_resume_id: UUID | None = None
    resume_id: UUID | None = None
    job_posting_id: UUID | None = None
    title: str | None = Field(None, max_length=300)
    description: str | None = None
    refine: bool = False

    @model_validator(mode="after")
    def _one_of_each(self):
        if self.built_resume_id and self.resume_id:
            raise ValueError("Name one resume, not two")
        if not self.job_posting_id and not (self.title and self.title.strip()):
            raise ValueError("Name a job posting, or send its title and description")
        if self.description:
            self.description = self.description[:MAX_POSTING_CHARS]
        return self


class AtsCheck(BaseModel):
    id: Literal["keywords", "title", "sections", "parsing", "impact"]
    label: str
    points: float
    max: int
    detail: str


class AtsKeyword(BaseModel):
    keyword: str
    kind: Literal["required", "preferred"]
    found: bool


class AtsSuggestion(BaseModel):
    priority: Literal["high", "medium", "low"]
    text: str
    by: Literal["rules", "model"] = "rules"


class AtsScoreResponse(BaseModel):
    """`score` is 0-100 from the rules alone (`checks` add up to it, over the
    checks that applied). `keywords_from` says who read the posting's
    keywords: the model's cached reading, or the skills catalog's rules.
    `refined` is true when the model added suggestions; `refine_note` says
    why it did not, when it was asked."""

    score: int
    resume_kind: Literal["built", "uploaded"]
    resume_id: UUID
    resume_name: str
    job_posting_id: UUID | None
    job_title: str
    checks: list[AtsCheck]
    keywords: list[AtsKeyword]
    keywords_from: Literal["model", "rules"]
    suggestions: list[AtsSuggestion]
    refined: bool = False
    refine_note: str | None = None


class ModelSuggestion(BaseModel):
    priority: Literal["high", "medium", "low"]
    text: str


class ModelSuggestions(BaseModel):
    """The model's reply to the refine prompt."""

    suggestions: list[ModelSuggestion]
