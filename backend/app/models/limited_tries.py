import datetime
import uuid

from sqlalchemy import DateTime, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Limited_Try(Base):
    __tablename__ = "limited_tries"
    __table_args__ = (Index("ix_limited_tries_key_expires_at", "key", "expires_at"),)

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()"))
    key: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), index=True)
