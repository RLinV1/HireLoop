"""
Undo after a skip (DELETE .../applications/{job}/pass, #699) against real
Postgres. Not Interested on the Jobs page also skips a saved job, whose row
keeps its notes, Apply By and offer. Undo puts such a row back to saved
instead of deleting it; a row that holds nothing of the applicant's is
deleted, so the job is matched again.
"""

import datetime
import uuid

import pytest
from sqlalchemy import text

from app.auto_apply import pipeline
from tests.test_closed_reports import _seed_applicant
from tests.test_saved_jobs import _seed_posting

pytestmark = pytest.mark.anyio


async def _run(database, sql: str, **params) -> None:
    async with database() as session:
        await session.execute(text(sql), params)
        await session.commit()


async def _row(database, applicant: uuid.UUID, job: str):
    async with database() as session:
        return (
            await session.execute(
                text(
                    "SELECT stage, applied_at, notes, apply_by, offer ->> 'base_pay'"
                    " FROM job_applications"
                    " WHERE applicant_id = :a AND job_id = :j"
                ),
                {"a": applicant, "j": job},
            )
        ).first()


async def _pass(database, applicant: uuid.UUID, job: str):
    async with database() as session:
        return await pipeline.pass_job(session, applicant, uuid.UUID(job))


async def _undo(database, applicant: uuid.UUID, job: str) -> None:
    async with database() as session:
        await pipeline.unpass_job(session, applicant, uuid.UUID(job))


async def _saved(database, applicant: uuid.UUID, job: str, **columns) -> None:
    names = "".join(f", {name}" for name in columns)
    values = "".join(f", :{name}" for name in columns)
    await _run(
        database,
        f"INSERT INTO job_applications (applicant_id, job_id, stage, applied_at{names})"
        f" VALUES (:a, :j, 'saved', NULL{values})",
        a=applicant, j=job, **columns,
    )


async def _student_and_job(database) -> tuple[uuid.UUID, str]:
    me = uuid.uuid4()
    await _seed_applicant(database, me)
    return me, await _seed_posting(database)


async def test_undo_on_a_plain_skip_deletes_the_row(database):
    me, job = await _student_and_job(database)
    assert await _pass(database, me, job) == "skipped"
    await _undo(database, me, job)
    assert await _row(database, me, job) is None


async def test_undo_on_a_skipped_saved_job_with_nothing_on_it_deletes_the_row(database):
    me, job = await _student_and_job(database)
    await _saved(database, me, job)
    await _pass(database, me, job)
    await _undo(database, me, job)
    assert await _row(database, me, job) is None


async def test_undo_keeps_a_saved_jobs_notes_apply_by_and_offer(database):
    me, job = await _student_and_job(database)
    await _saved(
        database, me, job,
        notes="Lee referred me", apply_by=datetime.date(2027, 1, 15),
    )
    await _run(
        database,
        "UPDATE job_applications SET offer = CAST(:offer AS jsonb) WHERE applicant_id = :a",
        offer='{"base_pay": 50}', a=me,
    )
    assert await _pass(database, me, job) == "skipped"

    await _undo(database, me, job)
    stage, applied_at, notes, apply_by, base_pay = await _row(database, me, job)
    assert stage == "saved"
    assert applied_at is None
    assert notes == "Lee referred me"
    assert apply_by == datetime.date(2027, 1, 15)
    assert base_pay == "50"


@pytest.mark.parametrize("column", ["notes", "apply_by"])
async def test_any_one_of_them_keeps_the_row(database, column):
    me, job = await _student_and_job(database)
    value = "Call back Friday" if column == "notes" else datetime.date(2027, 2, 1)
    await _saved(database, me, job, **{column: value})
    await _pass(database, me, job)
    await _undo(database, me, job)
    assert (await _row(database, me, job))[0] == "saved"


async def test_an_event_on_the_job_keeps_the_row_and_the_event(database):
    me, job = await _student_and_job(database)
    await _saved(database, me, job)
    await _run(
        database,
        "INSERT INTO application_events (applicant_id, job_id, kind, status, source, title, on_day)"
        " VALUES (:a, :j, (enum_range(NULL::application_event_kind))[1],"
        " (enum_range(NULL::application_event_status))[1],"
        " (enum_range(NULL::application_event_source))[1], 'Interview', '2027-01-05')",
        a=me, j=job,
    )
    await _pass(database, me, job)
    await _undo(database, me, job)
    assert (await _row(database, me, job))[0] == "saved"
    async with database() as session:
        events = await session.scalar(
            text("SELECT count(*) FROM application_events WHERE applicant_id = :a"), {"a": me})
    assert events == 1


async def test_undo_touches_only_this_students_row(database):
    me, job = await _student_and_job(database)
    other = uuid.uuid4()
    await _seed_applicant(database, other)
    await _saved(database, other, job, notes="theirs")
    await _pass(database, other, job)
    await _pass(database, me, job)

    await _undo(database, me, job)
    assert await _row(database, me, job) is None
    assert (await _row(database, other, job))[0] == "skipped"


async def test_undo_on_a_saved_job_is_wrong_stage(database):
    me, job = await _student_and_job(database)
    await _saved(database, me, job, notes="keep")
    with pytest.raises(pipeline.WrongStage):
        await _undo(database, me, job)
    assert (await _row(database, me, job))[0] == "saved"
