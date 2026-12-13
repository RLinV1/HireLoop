'''
questions the browser extension hands to the applicant's own Claude through
the HireLoop MCP server (app/connector/hireloop.py, docs/claude-mcp.md):
one row per press of "Ask Claude" on a form. The extension writes the job
and its written questions; Claude reads them over MCP and writes back an
answer for each, and a cover letter when asked; the extension reads the
answers back and puts them in its panel for the applicant to review.
ex: Sam presses Ask Claude on a Greenhouse form with two essays; Claude
saves both answers; the panel shows them under each question
'''
import datetime
import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Text,
    Uuid,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Claude_Request(Base):
    __tablename__ = "claude_requests"
    __table_args__ = (CheckConstraint("resume_kind IN ('uploaded', 'built')", name="claude_requests_resume_kind"),)
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), index=True)
    # The form's page, and the job it is for as the extension guessed it.
    page_url: Mapped[str] = mapped_column(Text)
    company: Mapped[str | None] = mapped_column(Text)
    title: Mapped[str | None] = mapped_column(Text)
    # The job posting's text as the page showed it: untrusted, data only.
    posting: Mapped[str] = mapped_column(Text, server_default="")
    # [{id, question, description, max_length, required}], ids made by the extension
    questions: Mapped[list] = mapped_column(JSONB)
    # {question id: answer text}, filled by Claude
    answers: Mapped[dict] = mapped_column(JSONB, server_default=text("'{}'::jsonb"))
    # The resume the form gets, picked in the extension
    # (docs/extension-resume.md): Claude answers from its entries and skills.
    # No foreign key, since it names an upload or a built resume by kind.
    resume_kind: Mapped[str | None] = mapped_column(Text)
    resume_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    wants_cover_letter: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    cover_letter: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now())
    # Set when Claude saved its last answer (and the cover letter, if asked).
    answered_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
