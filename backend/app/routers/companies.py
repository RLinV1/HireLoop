"""The company directory: the companies with job postings on the Jobs page.

GET /companies?q=&sort=&page=&page_size=   -> CompanyPage
     Every company with at least one posting the Jobs page lists now (the
     same two weeks; closed, unlisted and added jobs left out). `q` is part
     of the name, matched as typed; `sort` is jobs (most openings, the
     default), name or newest; page_size at most 100.

GET /companies/{key}   -> CompanyOut
     One company by its folded name. 404 when it has no listed posting. Its
     openings are GET /jobs?company={key}.

GET /companies/{key}/connections   -> Connections
     People the applicant could reach out to there (docs/connections.md):
     recruiter and team-page searches, alumni searches for a signed-in
     applicant's schools, and the contacts its newest postings name, each
     with the posting it came from, and the people the signed-in applicant
     imported who work there under any of its spellings. `title` is empty.
     Reads only.

Public, as the Jobs page is. A signed-in applicant's token changes only the
connections' alumni searches and the people they know.
"""

import asyncio
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import get_signed_in_applicant_id
from app.queries.companies import Company, listed_directory, postings_of, search
from app.queries.connections import schools_of
from app.routers.connections import add_known
from app.schemas.companies import CompanyOut, CompanyPage
from app.schemas.connections import Connections, PostingContactOut, SearchLinkOut
from app.services import connections as found
from app.services.models import search_enabled

router = APIRouter(prefix="/companies", tags=["companies"])

CompanyKey = Annotated[str, Path(max_length=200, pattern=r"^[a-z0-9]+$")]
COMPANY_SEARCHES = ("recruiter", "alumni", "company")


@router.get("", response_model=CompanyPage)
async def list_companies(
    q: str | None = Query(None, max_length=100),
    sort: Literal["jobs", "name", "newest"] = "jobs",
    page: int = Query(1, ge=1, le=10_000),
    page_size: int = Query(48, ge=1, le=100),
    db: AsyncSession = Depends(get_session),
) -> CompanyPage:
    matched = search(await listed_directory(db), q, sort)
    start = (page - 1) * page_size
    return CompanyPage(
        companies=[CompanyOut.model_validate(c) for c in matched[start : start + page_size]],
        total=len(matched),
        page=page,
        page_size=page_size,
    )


async def _company(db: AsyncSession, key: str) -> Company:
    company = (await listed_directory(db)).get(key)
    if company is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That company has no open jobs listed.")
    return company


@router.get("/{key}", response_model=CompanyOut)
async def get_company(key: CompanyKey, db: AsyncSession = Depends(get_session)) -> CompanyOut:
    return CompanyOut.model_validate(await _company(db, key))


@router.get("/{key}/connections", response_model=Connections)
async def company_connections(
    key: CompanyKey,
    applicant_id: uuid.UUID | None = Depends(get_signed_in_applicant_id),
    db: AsyncSession = Depends(get_session),
) -> Connections:
    company = await _company(db, key)
    schools = await schools_of(db, applicant_id) if applicant_id else []
    links = found.search_links(company.name, None, schools, company.company_domain)
    contacts = await asyncio.to_thread(found.contacts_across, await postings_of(db, company.spellings))
    answer = Connections(
        company=company.name,
        title="",
        schools=found.pick_schools(schools),
        contacts=[PostingContactOut(**contact) for contact in contacts],
        searches=[SearchLinkOut(**vars(link)) for link in links if link.kind in COMPANY_SEARCHES],
        web_search=search_enabled(),
    )
    if applicant_id:
        await add_known(db, applicant_id, answer, *company.spellings)
    return answer
