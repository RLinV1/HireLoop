import asyncio
import uuid

import pytest
from sqlalchemy import text

from app.config import get_settings
from tests.test_tracker import (  # noqa: F401  (student is a fixture)
    _applied,
    _seed_posting,
    student,
)

pytestmark = pytest.mark.anyio

ANSWERS = [
    {"question": "Email", "answer": "sam@example.com"},
    {"question": "Why Acme?", "answer": "Trains.", "ai": True},
]


async def _at(database, me, stage: str) -> str:
    job = await _seed_posting(database)
    async with database() as session:
        await session.execute(
            text("INSERT INTO job_applications (applicant_id, job_id, stage, applied_at)"
                 " VALUES (:me, :job, CAST(:stage AS application_stage), NULL)"),
            {"me": me, "job": job, "stage": stage},
        )
        await session.commit()
    return job


def _url(me, job) -> str:
    return f"/applicants/{me}/applications/{job}/sent"


async def test_a_draft_is_kept_in_progress_queued_and_needs_you_only(student, database):  # noqa: F811
    client, me = student
    for stage in ("in_progress", "queued", "needs_you"):
        job = await _at(database, me, stage)
        res = await client.put(_url(me, job), json={"answers": ANSWERS, "draft": True})
        assert res.status_code == 204, (stage, res.text)
        got = (await client.get(_url(me, job))).json()
        assert got["draft"] is True and [a["question"] for a in got["answers"]] == ["Email", "Why Acme?"]

    for stage in ("saved", "skipped"):
        job = await _at(database, me, stage)
        assert (await client.put(_url(me, job), json={"answers": ANSWERS, "draft": True})).status_code == 409

    applied = await _applied(client, database)
    assert (await client.put(_url(me, applied), json={"answers": ANSWERS, "draft": True})).status_code == 409
    assert (await client.get(_url(me, applied))).status_code == 404


async def test_a_draft_replaces_the_one_before_and_an_empty_list_clears_it(student, database):  # noqa: F811
    client, me = student
    job = await _at(database, me, "in_progress")
    await client.put(_url(me, job), json={"answers": ANSWERS, "draft": True})
    await client.put(_url(me, job), json={"answers": ANSWERS[:1], "draft": True})
    assert len((await client.get(_url(me, job))).json()["answers"]) == 1

    assert (await client.put(_url(me, job), json={"answers": [], "draft": True})).status_code == 204
    assert (await client.get(_url(me, job))).status_code == 404


async def test_a_job_marked_applied_by_hand_keeps_its_draft_and_the_final_replaces_it(student, database):  # noqa: F811
    client, me = student
    job = await _at(database, me, "in_progress")
    await client.put(_url(me, job), json={"answers": ANSWERS, "draft": True})
    assert (await client.post(f"/jobs/{job}/applied")).status_code == 200

    kept = (await client.get(_url(me, job))).json()
    assert kept["draft"] is True and len(kept["answers"]) == 2
    assert (await client.put(_url(me, job), json={"answers": ANSWERS[:1], "draft": True})).status_code == 409

    assert (await client.put(_url(me, job), json={"answers": ANSWERS[:1]})).status_code == 204
    final = (await client.get(_url(me, job))).json()
    assert final["draft"] is False and len(final["answers"]) == 1

    assert (await client.put(_url(me, job), json={"answers": ANSWERS})).status_code == 409
    assert (await client.put(_url(me, job), json={"answers": ANSWERS, "draft": True})).status_code == 409
    assert (await client.put(_url(me, job), json={"answers": [], "draft": True})).status_code == 409
    assert (await client.get(_url(me, job))).json()["draft"] is False


async def test_two_final_saves_at_once_keep_one(student, database):  # noqa: F811
    client, me = student
    job = await _applied(client, database)
    first, second = await asyncio.gather(
        client.put(_url(me, job), json={"answers": ANSWERS}),
        client.put(_url(me, job), json={"answers": ANSWERS[:1]}),
    )
    assert sorted([first.status_code, second.status_code]) == [204, 409]


async def test_drafts_use_their_own_cap_and_add_no_question_twice(student, database, monkeypatch):  # noqa: F811
    client, me = student
    job = await _at(database, me, "in_progress")
    for _ in range(3):
        assert (await client.put(_url(me, job), json={"answers": ANSWERS, "draft": True})).status_code == 204
    await client.put(_url(me, job), json={"answers": [*ANSWERS, {"question": "Phone", "answer": "1"}], "draft": True})
    async with database() as session:
        counts = dict((await session.execute(text("SELECT kind, count FROM daily_counts"))).all())
        top = await session.scalar(text("SELECT max(id) FROM form_questions"))
    assert counts == {"sent_application_draft": 4}
    assert top == 3

    monkeypatch.setattr(get_settings(), "sent_application_draft_daily_cap", 4)
    assert (await client.put(_url(me, job), json={"answers": ANSWERS, "draft": True})).status_code == 429


async def test_a_draft_takes_no_resume_or_cover_letter(student, database):  # noqa: F811
    client, me = student
    job = await _at(database, me, "in_progress")
    body = {"answers": ANSWERS, "draft": True}
    assert (await client.put(_url(me, job), json={**body, "resume": {"kind": "uploaded", "id": str(uuid.uuid4())}})
            ).status_code == 422
    assert (await client.put(_url(me, job), json={**body, "cover_letter": {"id": str(uuid.uuid4())}})
            ).status_code == 422


async def _upload(database, me, name="resume.pdf") -> str:
    async with database() as session:
        rid = await session.scalar(
            text("INSERT INTO resumes (applicant_id, original_filename, storage_path)"
                 " VALUES (:me, :name, :path) RETURNING id"),
            {"me": me, "name": name, "path": f"{me}/{uuid.uuid4()}.pdf"},
        )
        await session.commit()
    return str(rid)


async def _letter(database, me, name="Acme letter", body="Dear Acme") -> str:
    async with database() as session:
        lid = await session.scalar(
            text("INSERT INTO cover_letters (id, applicant_id, name, source, text)"
                 " VALUES (gen_random_uuid(), :me, :name, 'own', :t)"
                 " RETURNING id"),
            {"me": me, "name": name, "t": body},
        )
        await session.commit()
    return str(lid)


async def test_the_final_save_records_the_resume_and_freezes_the_letter(student, database):  # noqa: F811
    client, me = student
    job = await _applied(client, database)
    resume, letter = await _upload(database, me), await _letter(database, me)

    res = await client.put(_url(me, job), json={
        "answers": ANSWERS, "resume": {"kind": "uploaded", "id": resume}, "cover_letter": {"id": letter}})
    assert res.status_code == 204, res.text
    async with database() as session:
        await session.execute(text("DELETE FROM cover_letters"))
        await session.commit()
    got = (await client.get(_url(me, job))).json()
    assert got["cover_letter"] == {"name": "Acme letter", "text": "Dear Acme"}
    listed = (await client.get(f"/applicants/{me}/applications/{job}")).json()
    assert listed["sent_resume"]["name"] == "resume.pdf"


async def test_a_resume_that_cannot_be_kept_never_loses_the_answers(student, database):  # noqa: F811
    client, me = student
    job = await _applied(client, database)
    res = await client.put(_url(me, job), json={
        "answers": ANSWERS, "resume": {"kind": "uploaded", "id": str(uuid.uuid4())},
        "cover_letter": {"id": str(uuid.uuid4())}})
    assert res.status_code == 200
    assert res.json() == {"resume_kept": False, "cover_letter_kept": False}
    got = (await client.get(_url(me, job))).json()
    assert len(got["answers"]) == 2 and got["cover_letter"] is None


async def test_nobody_keeps_another_students_resume_or_letter(student, database):  # noqa: F811
    client, me = student
    job = await _applied(client, database)
    other = uuid.uuid4()
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": other})
        await session.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, 'kim@example.com', 'Kim')"),
            {"id": other},
        )
        await session.commit()
    resume, letter = await _upload(database, other), await _letter(database, other)

    res = await client.put(_url(me, job), json={
        "answers": ANSWERS, "resume": {"kind": "uploaded", "id": resume}, "cover_letter": {"id": letter}})
    assert res.status_code == 200 and res.json() == {"resume_kept": False, "cover_letter_kept": False}
    assert (await client.get(_url(me, job))).json()["cover_letter"] is None
