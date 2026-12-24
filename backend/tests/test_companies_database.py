import datetime
import uuid

import httpx
import pytest

from app.main import app
from app.models import dto
from app.models.jobs import Job_Post
from app.queries.jobs import kept_options

pytestmark = pytest.mark.anyio


@pytest.fixture(autouse=True)
def _nothing_kept():
    kept_options.forget()
    yield
    kept_options.forget()


def _job(company, days=1, **fields):
    posted = datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=days)
    return Job_Post(
        id=uuid.uuid4(), company_name=company, title="Engineer",
        apply_url=f"https://jobs.example.com/{uuid.uuid4()}", posted_at=posted, **fields,
    )


async def test_only_companies_with_a_posting_the_jobs_page_lists(database):
    listed = [_job("Acme, Inc.", 2), _job("ACME", 1), _job("Acme, Inc.", 3)]
    async with database() as session:
        session.add_all([
            *listed,
            _job("Oldco", 40),
            _job("Closedco", status=dto.job_post_status.closed),
            _job("Addedco", added_by_student=True),
            _job("Acme, Inc.", 40),
        ])
        await session.commit()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
        body = (await client.get("/companies")).json()
        assert [(c["key"], c["name"], c["open_jobs"]) for c in body["companies"]] == [("acme", "Acme, Inc.", 3)]
        assert (await client.get("/companies/oldco")).status_code == 404

        jobs = (await client.get("/jobs", params={"company": "acme"})).json()
        assert [j["id"] for j in jobs] == [str(listed[i].id) for i in (1, 0, 2)]
        assert (await client.get("/jobs/count", params={"company": "acme"})).json() == {"jobs": 3}
        assert (await client.get("/jobs", params={"company": "oldco"})).json() == []
        assert (await client.get("/jobs", params={"company": "a%"})).status_code == 422
