"""Request shapes for uploaded resumes (routers/resumes.py)."""

from pydantic import BaseModel, Field

from app.schemas.built_resume import Name
from app.schemas.profile import ResumeProfileChange


class ResumeRename(BaseModel):
    """PATCH body: the upload's new name (KAN-268). The route keeps the
    stored file's extension on it."""

    name: Name


class PrimaryResumeUpdate(BaseModel):
    changes: list[ResumeProfileChange] = Field(default_factory=list, max_length=9)
