'''
one applicant's own Gmail, connected in Settings > Notifications so HireLoop
can email them about their applications (docs/gmail-notifications.md).
`secret` is never plain text: it is a Fernet token, encrypted with
GMAIL_ENCRYPTION_KEY (app/services/gmail.py), of a Google app password
(method smtp) or an OAuth refresh token (method oauth). No route ever
answers it, and nothing logs it.
'''
import datetime
import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    String,
    Text,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import BaseModel


class GmailConnection(BaseModel):
    __tablename__ = "gmail_connections"
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    method: Mapped[str] = mapped_column(String(8))
    address: Mapped[str] = mapped_column(String(320))
    secret: Mapped[str] = mapped_column(Text)
    notify_submitted: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    notify_needs_input: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    notify_errors: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    last_sent_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
    # Why the last send failed, in a short line safe to show the applicant
    # (an exception's class and Google's own message, never a secret).
    last_error: Mapped[str | None] = mapped_column(String(300))
    read_replies: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    read_checked_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
    read_through: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
    read_error: Mapped[str | None] = mapped_column(String(300))
    read_codes: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    can_send: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    can_read: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))

    __table_args__ = (
        CheckConstraint("method IN ('smtp', 'oauth')", name="gmail_connections_method_check"),
    )
