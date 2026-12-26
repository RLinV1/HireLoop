import datetime
import uuid

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Waitlist_Entry(Base):
    __tablename__ = "waitlist_entries"
    __table_args__ = (
        CheckConstraint(
            "status IN ('unconfirmed', 'waiting', 'approved', 'declined')", name="waitlist_entries_status_check"
        ),
        Index("waitlist_entries_one_per_email", "email", unique=True, postgresql_where=text("status <> 'unconfirmed'")),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()"))
    email: Mapped[str] = mapped_column(String(100), index=True)
    reason: Mapped[str] = mapped_column(String(1000))
    status: Mapped[str] = mapped_column(String(16), default="waiting", server_default="waiting")
    token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    mailed_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True)
    decided_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
    decided_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="SET NULL"), index=True)
    emailed_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
