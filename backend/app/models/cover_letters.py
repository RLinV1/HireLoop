"""
The cover-letter library (docs/cover_letters.md): letters the applicant
uploaded, typed, had HireLoop's local model write, or had their own Claude
write over the MCP server. Written only through `app/routers/cover_letters.py`
and `app/connector/hireloop.py`'s `save_cover_letter`.
"""
import uuid

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Text
from sqlalchemy import text as sql_text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import BaseModel


class Cover_Letter(BaseModel):
    """
    `source` says who made it: `upload` (a file the applicant added),
    `own` (typed or pasted), `ollama` (the stack's local model) or `claude`
    (the applicant's own Claude through the connector). `text` is the letter
    as shown, downloaded and attached; for an upload it is read from the file.

    `storage_path` (uploads only) is in the `Resume` bucket under
    `<applicant_id>/cover-letters/<uuid><ext>`, so Delete Account removes it.
    `text_hash` (uploads only) is the duplicate check's key through the
    partial unique index `cover_letters_text_hash_key`; an edit never
    changes it.

    A `pending` letter waits for the applicant's Claude: `claude_request_id`
    names the `claude_requests` row Claude answers, and saving fills this
    row. `failed` keeps `error` for the screen. `job_id` is the posting the
    letter is for, none for a general letter. At most one letter per
    applicant is the default (`cover_letters_one_default`).
    """

    __tablename__ = "cover_letters"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(Text)
    job_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("job_postings.id", ondelete="SET NULL"))
    company: Mapped[str | None] = mapped_column(Text)
    title: Mapped[str | None] = mapped_column(Text)
    page_url: Mapped[str | None] = mapped_column(Text)
    text: Mapped[str] = mapped_column(Text, default="", server_default="")
    text_hash: Mapped[str | None] = mapped_column(Text)
    storage_path: Mapped[str | None] = mapped_column(Text)
    filename: Mapped[str | None] = mapped_column(Text)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, server_default=sql_text("false"))
    edited: Mapped[bool] = mapped_column(Boolean, default=False, server_default=sql_text("false"))
    status: Mapped[str] = mapped_column(Text, default="ready", server_default="ready")
    error: Mapped[str | None] = mapped_column(Text)
    claude_request_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("claude_requests.id", ondelete="SET NULL"))

    __table_args__ = (
        CheckConstraint("source IN ('upload', 'ollama', 'claude', 'own')", name="cover_letters_source_check"),
        CheckConstraint("status IN ('ready', 'pending', 'failed')", name="cover_letters_status_check"),
        Index("cover_letters_text_hash_key", "applicant_id", "text_hash", unique=True,
              postgresql_where=sql_text("text_hash IS NOT NULL")),
        Index("cover_letters_one_default", "applicant_id", unique=True, postgresql_where=sql_text("is_default")),
        Index("cover_letters_claude_request_key", "claude_request_id", unique=True,
              postgresql_where=sql_text("claude_request_id IS NOT NULL")),
        Index("ix_cover_letters_job_id", "job_id"),
    )
