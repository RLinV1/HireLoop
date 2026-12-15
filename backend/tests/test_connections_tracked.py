import uuid

import pytest

from app.deps import get_signed_in_applicant_id
from app.main import app
from app.routers.connections import _job_for_note
from app.schemas.connections import NoteRequest
from tests.test_saved_jobs import student  # noqa: F401

pytestmark = pytest.mark.anyio

LINK = {"url": "https://lockheedmartin.eightfold.ai/careers/job/7123456", "company": "Lockheed Martin",
        "title": "Software Engineer Intern", "track_only": True}


async def _tracked(client) -> str:
    res = await client.post("/jobs/added-by-link", json=LINK)
    assert res.status_code == 200
    return res.json()["job_id"]


async def test_the_tracker_of_an_unlisted_job_gets_its_connections_and_others_do_not(student):  # noqa: F811
    client, me = student
    job = await _tracked(client)
    try:
        app.dependency_overrides[get_signed_in_applicant_id] = lambda: me
        mine = await client.get(f"/jobs/{job}/connections")
        assert mine.status_code == 200
        assert mine.json()["company"] == "Lockheed Martin"

        app.dependency_overrides[get_signed_in_applicant_id] = lambda: uuid.uuid4()
        assert (await client.get(f"/jobs/{job}/connections")).status_code == 404

        app.dependency_overrides[get_signed_in_applicant_id] = lambda: None
        assert (await client.get(f"/jobs/{job}/connections")).status_code == 404
    finally:
        app.dependency_overrides.pop(get_signed_in_applicant_id, None)


async def test_a_note_reads_an_unlisted_job_only_for_its_tracker(student, database):  # noqa: F811
    client, me = student
    job = await _tracked(client)
    body = NoteRequest(kind="recruiter", job_posting_id=job)
    async with database() as session:
        assert (await _job_for_note(session, body, me))[0] == "Lockheed Martin"
        assert (await _job_for_note(session, body, uuid.uuid4()))[0] == ""
