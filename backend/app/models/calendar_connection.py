import datetime
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import BaseModel


class CalendarConnection(BaseModel):
    __tablename__ = "calendar_connections"
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    address: Mapped[str] = mapped_column(String(320))
    secret: Mapped[str] = mapped_column(Text)
    calendar_id: Mapped[str | None] = mapped_column(String(1024))
    synced: Mapped[dict[str, str]] = mapped_column(JSONB, default=dict, server_default=text("'{}'::jsonb"))
    checked_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
    last_error: Mapped[str | None] = mapped_column(String(300))
    needs_sign_in: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
