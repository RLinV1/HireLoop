'''
How Auto Apply works for one applicant (Settings > Auto Apply, and the
experimental swipe deck). No row means the defaults: submit_for_me and
tick_terms on, swipe_deck off (alembic c8e2f4a7b915).

ex: applicant 7 turned off Submit for Me, so the extension fills their
queued jobs and leaves Submit to them
'''
import uuid

from sqlalchemy import Boolean, ForeignKey, text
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
    # Tick a form's terms, privacy-policy and data-processing consent boxes.
    # Never a box that states a fact about the applicant.
    tick_terms: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    # The website's Swipe page (Settings > Experimental features).
    swipe_deck: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
