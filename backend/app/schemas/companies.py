"""The company directory (routers/companies.py)."""

import datetime

from pydantic import BaseModel, ConfigDict, Field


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


class HideCompany(BaseModel):
    company: str = Field(min_length=1, max_length=300)


class HiddenCompany(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    company_key: str
    name: str


class CompanyHidden(HiddenCompany):
    spellings: list[str]


class CompanyPage(BaseModel):
    companies: list[CompanyOut]
    total: int
    page: int
    page_size: int
