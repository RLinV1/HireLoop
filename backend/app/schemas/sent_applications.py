"""
What an application sent (W11, routers/sent_applications.py): each question
and its answer, as the extension filled and read them back, kept as a draft
while the application is in progress and as the final copy once it is sent.
"""

import datetime
import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
Text = Annotated[str, StringConstraints(max_length=20000)]  # an essay or a cover letter at most


class SentAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: Question
    answer: Text | list[Text] = Field(union_mode="left_to_right")  # the options picked, for a multi-select
    ai: bool = False  # an answer HireLoop AI wrote: an essay, or a one-off answer it drafted


class SentResumeRef(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["uploaded", "built"]
    id: uuid.UUID


class SentLetterRef(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: uuid.UUID


class SentApplicationBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # The engine's 25 saved forms ask 10 to 60 questions; 300 is far past any of them.
    answers: list[SentAnswer] = Field(max_length=300)
    draft: bool = False
    resume: SentResumeRef | None = None
    cover_letter: SentLetterRef | None = None

    @model_validator(mode="after")
    def _files_only_when_sent(self) -> "SentApplicationBody":
        if self.draft and (self.resume is not None or self.cover_letter is not None):
            raise ValueError("a draft takes no resume or cover letter")
        return self


class SentKept(BaseModel):
    resume_kept: bool | None
    cover_letter_kept: bool | None


class SentLetter(BaseModel):
    name: str
    text: str


class SentApplication(BaseModel):
    answers: list[SentAnswer]
    sent_at: datetime.datetime
    draft: bool = False
    cover_letter: SentLetter | None = None
