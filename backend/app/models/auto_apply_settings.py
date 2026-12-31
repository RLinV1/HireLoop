'''
How Auto Apply works for one applicant (Settings > Auto Apply, and the
experimental swipe deck). No row means the defaults: submit_for_me and
tick_terms on, swipe_deck off (alembic c8e2f4a7b915), create_account_for_me
on (alembic b3d7a1c95e42). agreed_at is when the applicant allowed Auto Apply to
run (alembic c9d4e7f1a263); null means it never runs. submit_without_review is
no longer a choice: the permission covers it.

ex: applicant 7 turned off Submit for Me, so the extension fills their
queued jobs and leaves Submit to them
'''
import datetime
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import BaseModel


class Auto_Apply_Settings(BaseModel):
    __tablename__ = "auto_apply_settings"
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    # Press the form's own Submit once a queued job's form is filled with
    # nothing left for the applicant (no CAPTCHA, no account to make).
    submit_for_me: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    # No longer a choice: terms boxes are always ticked, and the API answers
    # true whatever is stored.
    tick_terms: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    create_account_for_me: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    submit_without_review: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    agreed_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
    # The website's Swipe page (Settings > Experimental features).
    swipe_deck: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
