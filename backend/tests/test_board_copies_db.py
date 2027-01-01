"""The board copies pass in the stack (app/scraper/board_copies.py):
applications move, a later read keeps the copy closed and an admin's Restore
holds. The rules themselves are in test_board_copies.py."""

import uuid

import pytest
from sqlalchemy import text

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper import board_copies
from app.scraper.same_job import Places
from app.scripts.import_jobs import import_feed
from app.services.location_resolver import LocationResolver

BGE_MAIN = "https://job-boards.greenhouse.io/bgeinc/jobs/5517453008"
BGE_CAMPUS = "https://job-boards.greenhouse.io/bgeinccampus/jobs/5517452008"
BGE_PLACE = "10777 Westheimer Road, Suite 400, Houston, Texas 77042"
BGE_TITLE = "HOUSTON - Hydrology and Hydraulics, Internship"


@pytest.fixture(scope="module")
def places() -> Places:
    return Places(LocationResolver({"US"}, {"US-TX": "Texas"}))


def _listing(url: str, title: str = BGE_TITLE, place: str = BGE_PLACE, description: str = "Model floods.") -> JobListing:
    return JobListing(
        id=url, title=title, company="BGE", apply_url=url, experience_level="student", job_type="internship",
        work_style="onsite", location=place, posted_at="2026-12-22T15:00:00+00:00", logo_url=None,
        description=description,
    )


async def _run(statement: str, **values):
    async with get_engine().begin() as conn:
        result = await conn.execute(text(statement), values)
        return [tuple(row) for row in result.all()] if result.returns_rows else []


async def _store(*listings: JobListing) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, list(listings), close_missing=False)


async def _open() -> list[str]:
    return [url for (url,) in await _run(
        "SELECT apply_url FROM job_postings WHERE status = 'published' ORDER BY apply_url")]


async def _person() -> uuid.UUID:
    person = uuid.uuid4()
    await _run("INSERT INTO auth.users (id) VALUES (:id)", id=person)
    await _run("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :email, 'Sam Seeker')",
               id=person, email=f"{person}@example.com")
    return person


@pytest.mark.anyio
async def test_the_stack_shows_one_of_the_two(database, places) -> None:
    await _store(_listing(BGE_MAIN), _listing(BGE_CAMPUS, description=""))
    person = await _person()
    await _run("INSERT INTO job_applications (applicant_id, job_id, stage) SELECT :a, id, 'saved'"
               " FROM job_postings WHERE apply_url = :url", a=person, url=BGE_CAMPUS)
    assert await board_copies.join_board_copies(get_engine(), places) == 1
    assert await _open() == [BGE_MAIN]
    assert await _run("SELECT p.apply_url FROM job_applications a JOIN job_postings p ON p.id = a.job_id"
                      " WHERE a.applicant_id = :a", a=person) == [(BGE_MAIN,)]
    merges = await _run("SELECT admin_id, restored_at FROM job_merges")
    assert merges == [(None, None)]


@pytest.mark.anyio
async def test_a_later_read_never_brings_the_copy_back(database, places) -> None:
    await _store(_listing(BGE_MAIN), _listing(BGE_CAMPUS, description=""))
    await board_copies.join_board_copies(get_engine(), places)
    await _store(_listing(BGE_MAIN), _listing(BGE_CAMPUS))
    assert await _open() == [BGE_MAIN]
    assert await board_copies.join_board_copies(get_engine(), places) == 0


@pytest.mark.anyio
async def test_a_restored_copy_is_left_alone(database, places) -> None:
    from app.services.merge_jobs import restore_job

    await _store(_listing(BGE_MAIN), _listing(BGE_CAMPUS, description=""))
    await board_copies.join_board_copies(get_engine(), places)
    (merge,) = await _run("SELECT id FROM job_merges")
    async with database() as db:
        assert await restore_job(db, merge[0])
        await db.commit()
    assert await board_copies.join_board_copies(get_engine(), places) == 0
    assert await _open() == [BGE_CAMPUS, BGE_MAIN]


@pytest.mark.anyio
async def test_a_list_job_is_not_a_board_copy(database, places) -> None:
    await _store(_listing(BGE_MAIN), _listing(BGE_CAMPUS))
    await _run("UPDATE job_postings SET source = 'simplify' WHERE apply_url = :url", url=BGE_CAMPUS)
    assert await board_copies.join_board_copies(get_engine(), places) == 0
    assert await _open() == [BGE_CAMPUS, BGE_MAIN]
