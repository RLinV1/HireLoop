"""The company directory (routers/companies.py)."""

import datetime

from pydantic import BaseModel, ConfigDict


class CompanyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    key: str
    name: str
    logo_url: str | None
    company_domain: str | None
    open_jobs: int
    newest_posted_at: datetime.datetime | None


class FollowedCompanies(BaseModel):
    keys: list[str]


class CompanyPage(BaseModel):
    companies: list[CompanyOut]
    total: int
    page: int
    page_size: int
