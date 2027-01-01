import datetime
import uuid

import pytest

from app.deps import get_current_account
from app.main import app
from app.models.applications import Job_Application
from app.models.dto import (
    APPLIED_STAGES,
    BEFORE_APPLIED,
    application_stage,
    job_post_status,
)
from app.models.jobs import Job_Post
from app.schemas.auth import AccountType
from tests.test_autofill_helper import _account, _seed, student

__all__ = ["student"]

pytestmark = pytest.mark.anyio

MEOW = "https://jobs.ashbyhq.com/meow/277055dc-d55f-4afd-93df-ac2b659fcec8"
OTHER_MEOW = "https://jobs.ashbyhq.com/meow/d877b189-6f43-4e4e-ac89-54936b57dac8"
APPLIED_AT = datetime.datetime(2026, 12, 30, 15, 0, tzinfo=datetime.UTC)


async def _applied(client, url: str, stage=application_stage.applied, who: uuid.UUID | None = None, **job) -> uuid.UUID:
    job_id = uuid.uuid4()
    async with client.database() as session:
        session.add(Job_Post(
            id=job_id, apply_url=url, company_name="Meow", title="Engineer",
            **{"status": job_post_status.published, **job}))
        await session.flush()
        session.add(Job_Application(
            applicant_id=who or client.applicant_id, job_id=job_id, stage=stage, applied_at=APPLIED_AT))
        await session.commit()
    return job_id


async def _ask(client, url: str):
    res = await client.post("/autofill/applied", json={"page_url": url})
    assert res.status_code == 200, res.text
    return res.json()


@pytest.mark.parametrize("page", [MEOW, f"{MEOW}/application", f"{MEOW}?embed=true", f"{MEOW}/application?embed=true"])
async def test_every_form_of_an_applied_jobs_link_is_reported(student, page):
    job_id = await _applied(student, MEOW)

    found = await _ask(student, page)

    assert (found["job_id"], found["stage"]) == (str(job_id), "applied")
    assert datetime.datetime.fromisoformat(found["applied_at"]) == APPLIED_AT


async def test_another_job_at_the_same_company_is_not_reported(student):
    await _applied(student, MEOW)

    assert await _ask(student, OTHER_MEOW) is None
    assert await _ask(student, f"{OTHER_MEOW}/application") is None


async def test_a_link_that_differs_only_in_its_query_is_another_job(student):
    await _applied(student, "https://careers.example.test/jobs?id=1")

    assert await _ask(student, "https://careers.example.test/jobs?id=2") is None
    assert await _ask(student, "https://careers.example.test/jobs") is None


@pytest.mark.parametrize("stage", APPLIED_STAGES)
async def test_each_applied_stage_is_reported(student, stage):
    await _applied(student, MEOW, stage=stage)

    assert (await _ask(student, MEOW))["stage"] == stage.value


@pytest.mark.parametrize("stage", BEFORE_APPLIED)
async def test_a_stage_before_applied_answers_null(student, stage):
    await _applied(student, MEOW, stage=stage)

    assert await _ask(student, MEOW) is None


async def test_another_applicants_application_is_never_reported(student):
    other = uuid.uuid4()
    await _seed(student.database, other)
    await _applied(student, MEOW, who=other)

    assert await _ask(student, MEOW) is None


@pytest.mark.parametrize("job", [{"status": job_post_status.closed}, {"added_by_student": True}])
async def test_a_closed_or_hand_added_job_still_answers(student, job):
    job_id = await _applied(student, MEOW, **job)

    assert (await _ask(student, MEOW))["job_id"] == str(job_id)


async def test_a_company_account_cannot_ask(student):
    app.dependency_overrides[get_current_account] = lambda: _account(student.applicant_id, AccountType.COMPANY)

    assert (await student.post("/autofill/applied", json={"page_url": MEOW})).status_code == 403


@pytest.mark.parametrize("body", [{}, {"page_url": ""}, {"page_url": "x" * 2001}, {"page_url": "https://a\u0000"}])
async def test_a_bad_address_is_refused(student, body):
    assert (await student.post("/autofill/applied", json=body)).status_code == 422
