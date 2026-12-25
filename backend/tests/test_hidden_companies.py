import uuid

import httpx
import pytest
from sqlalchemy import select

from app import deps
from app.auto_apply import pipeline
from app.main import app
from app.models import dto
from app.models.applications import Job_Application
from app.queries.companies import fetch_hidden_companies
from app.queries.jobs import kept_options
from app.queries.jobs.filters import JobFilters, matching
from app.queries.jobs.listings import fetch_listings
from app.routers.jobs import preferred_filters
from app.schemas.auth import AccountType, AuthenticatedAccount
from tests.test_company_follows import _add, _applicant, _job


def _sql(filters: JobFilters) -> str:
    return " ".join(str(clause) for clause in matching(filters))


def test_only_a_hidden_company_narrows_the_list():
    assert "company_name NOT IN" in _sql(JobFilters(hidden_companies=("Acme",)))
    assert "company_name NOT IN" not in _sql(JobFilters())


@pytest.mark.anyio
async def test_hiding_takes_a_companys_jobs_off_every_list_until_undone(database, monkeypatch):
    applicant_id = await _applicant(database)
    mine, theirs, other = _job("Engineer"), _job("Cook", company="Acme, Inc."), _job("Driver", company="Other")
    await _add(database, mine, theirs, other)
    await _add(database, Job_Application(
        applicant_id=applicant_id, job_id=mine.id, stage=dto.application_stage.saved,
    ))
    account = AuthenticatedAccount(
        id=applicant_id, email="sam@example.com", full_name="Sam",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )
    app.dependency_overrides[deps.get_current_account] = lambda: account
    app.dependency_overrides[deps.get_signed_in_applicant_id] = lambda: applicant_id
    base = f"/applicants/{applicant_id}/hidden-companies"
    asked = {}
    kept_options.forget()

    async def recommended(db, account, *, filters, **kwargs):
        asked["filters"] = filters
        return []

    monkeypatch.setattr(pipeline, "fetch_recommended", recommended)

    async def titles(client, **params):
        return {job["title"] for job in (await client.get("/jobs", params=params)).json()}

    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
            assert await titles(client) == {"Cook", "Driver"}
            assert (await client.post(base, json={"company": "Nobody"})).status_code == 404
            hidden = await client.post(base, json={"company": "ACME"})
            assert hidden.status_code == 200 and hidden.json()["company_key"] == "acme"
            assert set(hidden.json()["spellings"]) == {"Acme", "Acme, Inc."}
            assert (await client.post(base, json={"company": "Acme"})).status_code == 200
            assert [c["company_key"] for c in (await client.get(base)).json()] == ["acme"]

            assert await titles(client) == {"Driver"}
            assert (await client.get("/jobs/count")).json()["jobs"] == 1
            assert await titles(client, company="acme") == {"Cook"}, "its own page still lists them"
            async with database() as session:
                digest = await preferred_filters(session, applicant_id)
                assert {job.title for job in await fetch_listings(session, 50, digest)} == {"Driver"}
                await pipeline.get_matches(session, account)
                assert set(asked["filters"].hidden_companies) == {"Acme", "Acme, Inc."}
                assert await session.scalar(select(Job_Application.stage)) == dto.application_stage.saved
                assert await fetch_hidden_companies(session, uuid.uuid4()) == ()

            assert (await client.get(f"/applicants/{uuid.uuid4()}/hidden-companies")).status_code == 403
            assert (await client.delete(f"{base}/acme")).status_code == 204
            assert (await client.get(base)).json() == []
            assert await titles(client) == {"Cook", "Driver"}
    finally:
        app.dependency_overrides.clear()
