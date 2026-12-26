import datetime
import uuid
from typing import Literal

from pydantic import BaseModel


class Story(BaseModel):
    entry_id: uuid.UUID
    title: str
    organization: str | None
    bullets: list[str]


class AskedQuestion(BaseModel):
    question: str
    quote: str | None
    stories: list[Story]


class InterviewPrep(BaseModel):
    questions: list[AskedQuestion]
    ask: list[str]
    written_at: datetime.datetime


class InterviewPrepState(BaseModel):
    prep: InterviewPrep | None
    writer: Literal["here", "claude"]
