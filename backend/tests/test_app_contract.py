
import httpx
import pytest

from app.main import app
from app.queries.jobs.filters import POSTED_WITHIN_DAYS
from app.routers.app_contract import contract
from app.services.job_sites import SITE_KEYS


def _filter(name: str) -> dict:
    return next(f for f in contract()["filters"] if f["id"] == name)


def _values(name: str) -> list[str]:
    return [option["value"] for option in _filter(name)["options"]]


@pytest.mark.anyio
async def test_answers_the_contract_without_a_sign_in():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        answer = await client.get("/app-contract")
    assert answer.status_code == 200
    assert answer.json() == contract()


def test_every_filter_is_one_the_jobs_api_reads():
    operation = app.openapi()["paths"]["/jobs"]["get"]
    known = {p["name"] for p in operation["parameters"]}
    for item in contract()["filters"]:
        for key in ("param", "max_param", "unit_param"):
            assert item.get(key, item["param"]) in known


def test_choices_are_the_apis_own():
    assert sorted(_values("job_source") + _values("job_site")) == sorted(SITE_KEYS)
    assert [int(v) for v in _values("date_posted")] == list(POSTED_WITHIN_DAYS)


def test_pay_units_cover_every_job_type():
    salary = _filter("salary")
    units = {unit["value"] for unit in salary["units"]}
    assert set(salary["units_by"]["values"]) == set(_values("job_type"))
    assert all(set(v) <= units for v in salary["units_by"]["values"].values())
