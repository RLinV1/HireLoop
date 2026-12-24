"""One row per person in the applicant's own LinkedIn Connections.csv
(docs/connections.md). Written only by queries/linkedin_connections.py, which
replaces the whole import. No email column."""

import datetime
import uuid

from sqlalchemy import Date, DateTime, ForeignKey, Index, Integer, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Linkedin_Connection(Base):
    __tablename__ = "linkedin_connections"
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    position_in_file: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    name: Mapped[str] = mapped_column(Text)
    profile_url: Mapped[str | None] = mapped_column(Text)
    company: Mapped[str] = mapped_column(Text)
    company_key: Mapped[str] = mapped_column(Text)
    position: Mapped[str] = mapped_column(Text)
    connected_on: Mapped[datetime.date | None] = mapped_column(Date)
    imported_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (Index("linkedin_connections_company_idx", "applicant_id", "company_key"),)
