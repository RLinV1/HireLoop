"""company_logos: each company website's own icon, cached in the stack.

The Jobs page shows a company's logo from the image it uploaded to its job
board, else this icon, read once from the company's own website by its
registered domain (`job_postings.company_domain`) and served by the API
(`app/routers/company_logos.py`). Keeping the bytes here means a browser
never asks a third party for a logo, and each website is read at most once a
month. A row with no `content` is a site that had no usable icon: it is
tried again after `services.company_logos.MISS_DAYS`.
"""

import datetime

from sqlalchemy import DateTime, LargeBinary, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Company_Logo(Base):
    __tablename__ = "company_logos"

    domain: Mapped[str] = mapped_column(Text, primary_key=True)
    content: Mapped[bytes | None] = mapped_column(LargeBinary)
    content_type: Mapped[str | None] = mapped_column(Text)
    fetched_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
