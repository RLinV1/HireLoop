import datetime
import uuid

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models import dto


class Duplicate_Report(Base):
    __tablename__ = "duplicate_reports"
    __table_args__ = (
        CheckConstraint("status IN ('open', 'merged', 'dismissed')", name="duplicate_reports_status_check"),
        CheckConstraint("char_length(note) <= 500", name="duplicate_reports_note_length"),
        CheckConstraint(
            "reason IN ('duplicate', 'closed', 'broken_link', 'wrong_details', 'scam', 'other')",
            name="duplicate_reports_reason_check"),
        Index("duplicate_reports_keep_idx", "keep_id"),
        Index("duplicate_reports_job_idx", "job_id"),
        Index("duplicate_reports_one_open", "applicant_id", "job_id", unique=True,
              postgresql_where=text("status = 'open'")),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()"))
    applicant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applicant_profiles.id", ondelete="CASCADE"))
    job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("job_postings.id", ondelete="CASCADE"))
    reason: Mapped[str] = mapped_column(Text, server_default=text("'duplicate'"))
    keep_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("job_postings.id", ondelete="SET NULL"))
    note: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Text, server_default=text("'open'"))
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Duplicate_Report_Job(Base):
    __tablename__ = "duplicate_report_jobs"
    __table_args__ = (Index("duplicate_report_jobs_job_idx", "job_id"),)

    report_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("duplicate_reports.id", ondelete="CASCADE"), primary_key=True)
    job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("job_postings.id", ondelete="CASCADE"), primary_key=True)


class Job_Merge(Base):
    __tablename__ = "job_merges"
    __table_args__ = tuple(
        Index(f"job_merges_{column}_idx", column) for column in ("kept_id", "dropped_id", "admin_id", "created_at"))

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()"))
    kept_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("job_postings.id", ondelete="CASCADE"))
    dropped_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("job_postings.id", ondelete="CASCADE"))
    admin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("applicant_profiles.id", ondelete="SET NULL"))
    was_status: Mapped[dto.job_post_status]
    was_closes_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
    was_closed_reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    restored_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))


class Job_Merge_Person(Base):
    __tablename__ = "job_merge_people"
    __table_args__ = (Index("job_merge_people_applicant_idx", "applicant_id"),)

    merge_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("job_merges.id", ondelete="CASCADE"), primary_key=True)
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), primary_key=True)
    before: Mapped[dict] = mapped_column(JSONB)
