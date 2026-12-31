"""
A batch tab that finds a job closed (finish outcome "closed") skips only that
student's application. The shared posting closes once two different students
have said so, so one report, or one misread page, never hides a job from
everyone (auto_apply/queries.py, close_posting).
"""

import uuid

import pytest
from sqlalchemy import text

from app.auto_apply import pipeline
from tests.test_saved_jobs import _seed_posting

pytestmark = pytest.mark.anyio


async def _seed_applicant(database, applicant: uuid.UUID) -> None:
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant})
        await session.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :email, 'Sam Seeker')"),
            {"id": applicant, "email": f"{applicant.hex}@example.com"},
        )
        await session.commit()


async def _queued(database, applicant: uuid.UUID, job: str) -> None:
    async with database() as session:
        await session.execute(
            text("INSERT INTO job_applications (applicant_id, job_id, stage, applied_at)"
                 " VALUES (:a, :j, 'queued', NULL)"),
            {"a": applicant, "j": job},
        )
        await session.commit()


async def _status(database, job: str) -> str:
    async with database() as session:
        return await session.scalar(text("SELECT status FROM job_postings WHERE id = :j"), {"j": job})


async def _finish(database, applicant: uuid.UUID, job: str) -> str:
    async with database() as session:
        return await pipeline.finish_application(session, applicant, uuid.UUID(job), "closed")


async def test_one_report_skips_only_that_students_application(database):
    first, second = uuid.uuid4(), uuid.uuid4()
    for student in (first, second):
        await _seed_applicant(database, student)
    job = await _seed_posting(database)
    for student in (first, second):
        await _queued(database, student, job)

    assert await _finish(database, first, job) == "skipped"
    assert await _status(database, job) == "published"
    async with database() as session:
        stage = await session.scalar(
            text("SELECT stage FROM job_applications WHERE applicant_id = :a"), {"a": second})
    assert stage == "queued"


async def test_a_second_student_closes_it(database):
    first, second = uuid.uuid4(), uuid.uuid4()
    for student in (first, second):
        await _seed_applicant(database, student)
    job = await _seed_posting(database)
    for student in (first, second):
        await _queued(database, student, job)

    await _finish(database, first, job)
    await _finish(database, second, job)
    assert await _status(database, job) == "closed"


async def test_the_same_student_twice_counts_once(database):
    me = uuid.uuid4()
    await _seed_applicant(database, me)
    job = await _seed_posting(database)
    await _queued(database, me, job)
    await _finish(database, me, job)

    async with database() as session:
        await session.execute(text("UPDATE job_applications SET stage = 'queued'"))
        await session.commit()
    await _finish(database, me, job)
    assert await _status(database, job) == "published"
    async with database() as session:
        assert await session.scalar(text("SELECT count(*) FROM closed_reports")) == 1
