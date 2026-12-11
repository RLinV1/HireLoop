'''
Tailor runs handed to the applicant's own Claude through the HireLoop MCP
server (app/connector/hireloop.py, docs/tailor_resume.md "Tailor with my
Claude"): one row per Tailor press while Settings > AI Models says My Claude.
The API writes the run's prompt (the same messages the local model gets);
Claude reads it over MCP and saves its rewordings and skill placements; the
API then applies them under the same rules as a local run and keeps the
result for the Tailor screen, which polls for it.
ex: Sam presses Tailor Resume for Initech; Claude saves three rewordings;
the screen opens Initech's tailored resume with the three changes marked
'''
import datetime
import uuid

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Tailor_Request(Base):
    __tablename__ = "tailor_requests"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), index=True)
    job_posting_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("job_postings.id", ondelete="CASCADE"))
    # The source the applicant picked: exactly one is set (TailorSource).
    built_resume_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("built_resumes.id", ondelete="CASCADE"))
    uploaded_resume_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("resumes.id", ondelete="CASCADE"))
    # The missing keywords the applicant picked to add as skills.
    skills: Mapped[list] = mapped_column(JSONB, server_default=text("'[]'::jsonb"))
    # [{role, content}]: the run's prompt, as the local model would get it.
    prompt: Mapped[list] = mapped_column(JSONB)
    # {handle: bullet or entry id} the prompt named; a save whose resume no
    # longer reads the same is refused, so a handle never lands elsewhere.
    handles: Mapped[dict] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(Text, server_default=text("'pending'"))
    error: Mapped[str | None] = mapped_column(Text)
    # The TailorRunResult the Tailor screen opens, once Claude saved.
    result: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now())
    answered_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        CheckConstraint("status IN ('pending', 'done', 'failed')", name="tailor_requests_status_check"),
        CheckConstraint("(built_resume_id IS NULL) <> (uploaded_resume_id IS NULL)",
                        name="tailor_requests_one_source_check"),
    )
