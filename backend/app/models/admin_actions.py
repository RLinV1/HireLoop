import datetime
import uuid

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Admin_Action(Base):
    __tablename__ = "admin_actions"
    __table_args__ = (
        CheckConstraint(
            "action IN ('made_admin', 'revoked_admin', 'deleted_account', 'approved_request', 'declined_request')",
            name="admin_actions_action_check",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()"))
    admin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="SET NULL"), index=True)
    admin_email: Mapped[str]
    action: Mapped[str] = mapped_column(String(32))
    account_email: Mapped[str]
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True)
