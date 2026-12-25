import pytest
from sqlalchemy import text

from app.deps import get_signed_in_applicant_id
from app.main import app
from tests.test_saved_jobs import _row, _seed_posting, student  # noqa: F401
from tests.test_tracked_added_jobs import LOCKHEED, _add, _seed_listed

pytestmark = pytest.mark.anyio


async def _put(database, me, job, stage: str) -> None:
    async with database() as session:
        await session.execute(
            text(
                "INSERT INTO job_applications (applicant_id, job_id, stage, applied_at)"
                " VALUES (:me, :job, CAST(:stage AS application_stage),"
                " CASE WHEN :stage IN ('applied', 'interviewing') THEN now() END)"
            ),
            {"me": me, "job": job, "stage": stage},
        )
        await session.commit()


async def test_started_puts_an_added_job_at_in_progress_once(student, database):  # noqa: F811
    client, me = student

    first = await client.post("/jobs/added-by-link", json=_add(LOCKHEED, started=True))
    assert first.status_code == 200
    body = first.json()
    assert body["stage"] == "in_progress"
    stage, applied_at = await _row(database, me, body["job_id"])
    assert (stage, applied_at) == ("in_progress", None)

    again = await client.post("/jobs/added-by-link", json=_add(LOCKHEED, started=True))
    assert again.json() == body
    async with database() as session:
        spent = await session.scalar(text("SELECT sum(count) FROM daily_counts WHERE kind = 'added_job'"))
    assert spent == 1


async def test_started_on_a_listed_job_moves_saved_and_keeps_every_other_stage(student, database):  # noqa: F811
    client, me = student
    url = "https://boards.greenhouse.io/figma/jobs/6143238004"
    job = await _seed_listed(database, url)
    await client.post(f"/jobs/{job}/saved")

    res = await client.post("/jobs/added-by-link", json=_add(url, started=True))
    assert res.json() == {"job_id": job, "stage": "in_progress"}
    assert (await _row(database, me, job))[0] == "in_progress"

    for stage in ("queued", "needs_you", "skipped", "applied", "interviewing"):
        other = await _seed_listed(database, f"https://careers.example.com/jobs/{stage}")
        await _put(database, me, other, stage)
        res = await client.post("/jobs/added-by-link", json=_add(f"https://careers.example.com/jobs/{stage}",
                                                                 started=True))
        assert res.json()["stage"] == stage
        assert (await _row(database, me, other))[0] == stage


async def test_started_needs_track_only(student):  # noqa: F811
    client, _ = student
    res = await client.post("/jobs/added-by-link", json=_add(LOCKHEED, started=True, track_only=False))
    assert res.status_code == 422


async def test_applied_moves_it_on_and_save_never_moves_it_back(student, database):  # noqa: F811
    client, me = student
    job = await _seed_posting(database)
    await _put(database, me, job, "in_progress")

    assert (await client.post(f"/jobs/{job}/saved")).json() == {"stage": "in_progress"}
    assert (await _row(database, me, job))[0] == "in_progress"

    res = await client.post(f"/jobs/{job}/applied")
    assert res.status_code == 200 and res.json()["applied_at"] is not None
    stage, applied_at = await _row(database, me, job)
    assert stage == "applied" and applied_at is not None


async def test_auto_apply_queues_it_as_it_does_a_saved_job(student, database):  # noqa: F811
    client, me = student
    job = await _seed_posting(database)
    await _put(database, me, job, "in_progress")

    res = await client.post(f"/applicants/{me}/applications", json={"job_id": job})
    assert res.json()["stage"] == "queued"
    assert (await _row(database, me, job))[0] == "queued"


async def test_the_stage_menu_and_events_move_it_forward(student, database):  # noqa: F811
    client, me = student
    job = await _seed_posting(database)
    await _put(database, me, job, "in_progress")

    assert (await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "in_progress"})
            ).status_code == 200

    res = await client.post(f"/applicants/{me}/applications/{job}/events",
                            json={"kind": "interview", "title": "Phone screen", "on_day": "2026-12-20"})
    assert res.status_code == 201 and res.json()["stage"] == "interviewing"
    stage, applied_at = await _row(database, me, job)
    assert stage == "interviewing" and applied_at is not None

    other = await _seed_posting(database)
    await _put(database, me, other, "in_progress")
    res = await client.put(f"/applicants/{me}/applications/{other}/stage", json={"stage": "applied"})
    assert res.status_code == 200
    assert (await _row(database, me, other))[1] is not None


async def test_remove_deletes_it_and_the_list_and_jobs_page_know_it(student, database):  # noqa: F811
    client, me = student
    job = await _seed_posting(database)
    await _put(database, me, job, "in_progress")

    app.dependency_overrides[get_signed_in_applicant_id] = lambda: me
    try:
        listed = (await client.get(f"/applicants/{me}/applications", params={"stage": "in_progress"})).json()
        assert [(a["job"]["id"], a["stage"], a["applied_at"]) for a in listed] == [(job, "in_progress", None)]
        assert job not in [j["id"] for j in (await client.get("/jobs")).json()]

        assert (await client.delete(f"/jobs/{job}/saved")).status_code == 204
        assert await _row(database, me, job) is None
        assert job in [j["id"] for j in (await client.get("/jobs")).json()]
    finally:
        app.dependency_overrides.pop(get_signed_in_applicant_id, None)


async def test_write_with_claude_holds_an_in_progress_job_as_it_does_a_saved_one(student, database):  # noqa: F811
    client, me = student
    url = "https://boards.greenhouse.io/figma/jobs/6143238004"
    job = await _seed_listed(database, url)
    await _put(database, me, job, "in_progress")

    res = await client.post("/jobs/added-by-link", json=_add(url, track_only=False))
    assert res.json() == {"job_id": job, "stage": "needs_you"}


async def test_apply_now_puts_a_listed_job_in_progress_and_keeps_later_stages(student, database):  # noqa: F811
    client, me = student
    job = await _seed_posting(database)

    res = await client.post(f"/jobs/{job}/started")
    assert (res.status_code, res.json()) == (200, {"stage": "in_progress"})
    assert tuple(await _row(database, me, job)) == ("in_progress", None)
    assert (await client.post(f"/jobs/{job}/started")).json() == {"stage": "in_progress"}

    saved = await _seed_posting(database)
    await client.post(f"/jobs/{saved}/saved")
    assert (await client.post(f"/jobs/{saved}/started")).json() == {"stage": "in_progress"}

    for stage in ("queued", "needs_you", "skipped", "applied", "interviewing"):
        other = await _seed_posting(database)
        await _put(database, me, other, stage)
        assert (await client.post(f"/jobs/{other}/started")).json() == {"stage": stage}
        assert (await _row(database, me, other))[0] == stage


async def test_apply_now_on_a_closed_job_is_404(student, database):  # noqa: F811
    client, me = student
    job = await _seed_posting(database, status="closed")
    assert (await client.post(f"/jobs/{job}/started")).status_code == 404
    assert await _row(database, me, job) is None
