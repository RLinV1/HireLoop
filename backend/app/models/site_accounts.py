"""
A sign-in a student keeps on a hiring system's site (a Workday tenant, an
iCIMS or Taleo career site): the email it uses and a password HireLoop made
for it. The browser extension fills both on the site's Create Account form
and again on its Sign In form; the web app shows them so the student can
always sign back in (routers/site_accounts.py).

The password is sealed with AES-GCM under SITE_ACCOUNTS_KEY
(services/site_secrets.py); the database never holds it in the clear.
"""

import datetime
import uuid

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    LargeBinary,
    SmallInteger,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import BaseModel


class Site_Account(BaseModel):
    """
    One row per student, site and login. `site` is the host name the account
    belongs to, lower case ("acme.wd5.myworkdayjobs.com"): a Workday or iCIMS
    account works on its own tenant's host only. `password_sealed` is
    nonce (12 bytes) + ciphertext + tag, bound to this row's id and owner, so
    a sealed value copied onto another row does not open.
    """

    __tablename__ = "site_accounts"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), index=True
    )
    site: Mapped[str] = mapped_column(String(253))
    # What the student calls it in the web app: the company or the job
    # system, as the extension read it from the page. Display only.
    label: Mapped[str] = mapped_column(String(200), server_default="")
    login: Mapped[str] = mapped_column(String(320))
    password_sealed: Mapped[bytes] = mapped_column(LargeBinary)
    # Which SITE_ACCOUNTS_KEY sealed it; 1 until key rotation exists.
    key_version: Mapped[int] = mapped_column(SmallInteger, server_default=text("1"))
    # The page the account was made on, so the web app can link back to it.
    sign_in_url: Mapped[str] = mapped_column(String(2000), server_default="")
    last_filled_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (UniqueConstraint("applicant_id", "site", "login", name="site_accounts_owner_site_login"),)


class Site_Account_Reveal(BaseModel):
    """
    Audit trail: one row each time a saved password is sent in the clear
    (routers/site_accounts.py). `account_id` has no foreign key on purpose, so
    the trail outlives a deleted account. `endpoint` is the route
    ("password", "for-page", "sign-in"); `client` is "web" or "extension".
    """

    __tablename__ = "site_account_reveals"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    applicant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applicant_profiles.id", ondelete="CASCADE"))
    account_id: Mapped[uuid.UUID] = mapped_column()
    endpoint: Mapped[str] = mapped_column(String(20))
    client: Mapped[str] = mapped_column(String(20))
    revealed_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        Index("ix_site_account_reveals_account_id_revealed_at", "account_id", "revealed_at"),
        Index("ix_site_account_reveals_applicant_id_revealed_at", "applicant_id", "revealed_at"),
    )
