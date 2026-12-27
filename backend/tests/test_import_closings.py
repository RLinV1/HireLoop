"""Why the feed import closed a scraped job (KAN-412): `job_postings.closed_reason`,
from the scraper's closings.json. Against real Postgres (backend/CLAUDE.md,
"Tests against real Postgres"). A wrong or missing reason sends whoever looks
for a bad close to the wrong cause, so each case is one way it could be."""

import json
import uuid

import pytest
from sqlalchemy import text

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper.worker import _build_resolvers
from app.scripts.import_jobs import import_feed, keep_us_jobs, read_closings

pytestmark = pytest.mark.anyio

STAYS = "https://boards.example.com/acme/1"
GONE = "https://boards.example.com/acme/2"
FILTERED = "https://boards.example.com/acme/3"


def _listing(url: str) -> JobListing:
    return JobListing(
        id=url, title="Backend Intern", company="Acme", apply_url=url,
        experience_level="student", job_type="internship", work_style="onsite", location="Austin, TX",
        posted_at="2026-10-06T02:42:06+00:00", logo_url=None, description="Build services.",
    )


async def _import(urls: list[str], closings: dict[str, str] | None = None):
    async with get_engine().begin() as conn:
        return await import_feed(conn, [_listing(url) for url in urls], closings=closings)


async def _rows() -> dict[str, tuple[str, str | None]]:
    async with get_engine().connect() as conn:
        result = await conn.execute(text("SELECT apply_url, status, closed_reason FROM job_postings"))
        return {url: (status, reason) for url, status, reason in result}


async def test_each_close_takes_the_scrapers_reason(database):
    await _import([STAYS, GONE, FILTERED])
    report = await _import([STAYS], {GONE: "gone_from_board", FILTERED: "filtered_out"})
    assert await _rows() == {
        STAYS: ("published", None),
        GONE: ("closed", "gone_from_board"),
        FILTERED: ("closed", "filtered_out"),
    }
    assert report.closed == 2
    assert report.closed_by_reason == {"gone_from_board": 1, "filtered_out": 1}


async def test_a_job_the_file_does_not_name_is_unknown(database):
    await _import([STAYS, GONE])
    report = await _import([STAYS], {FILTERED: "filtered_out"})
    assert (await _rows())[GONE] == ("closed", "unknown")
    assert report.had_closings


async def test_no_closings_file_still_closes_as_unknown(database):
    # A local run or an older feed has no closings.json; its closes are real.
    await _import([STAYS, GONE])
    report = await _import([STAYS], None)
    assert (await _rows())[GONE] == ("closed", "unknown")
    assert not report.had_closings


async def test_a_reason_this_import_does_not_know_is_unknown(database):
    # A newer scraper's reason must not fail the CHECK and roll the run back.
    await _import([STAYS, GONE])
    report = await _import([STAYS], {GONE: "expired"})
    assert (await _rows())[GONE] == ("closed", "unknown")
    assert report.strange_reasons == {"expired"}


async def test_a_job_that_comes_back_has_no_reason(database):
    await _import([STAYS, GONE])
    await _import([STAYS], {GONE: "board_gone"})
    await _import([STAYS, GONE])
    assert (await _rows())[GONE] == ("published", None)


async def test_a_close_clears_the_vector_and_a_return_is_embedded_again(database):
    # KAN-726: nothing scores a closed job, and on the free plan its vector
    # is space for nothing. A job that comes back is this run's to embed.
    await _import([STAYS, GONE])
    async with get_engine().begin() as conn:
        await conn.execute(text(
            "UPDATE job_postings SET embedding = array_fill(0.1::real, ARRAY[768])::extensions.vector"
        ))
    await _import([STAYS], {GONE: "gone_from_board"})
    async with get_engine().connect() as conn:
        result = await conn.execute(text("SELECT apply_url, embedding IS NOT NULL FROM job_postings"))
        assert dict(result.all()) == {STAYS: True, GONE: False}

    report = await _import([STAYS, GONE])
    async with get_engine().connect() as conn:
        gone = await conn.scalar(text("SELECT id FROM job_postings WHERE apply_url = :u"), {"u": GONE})
    assert report.touched == [gone]


async def test_a_closed_job_keeps_the_reason_it_closed_with(database):
    # The next run's file may say something else; only a close writes it.
    await _import([STAYS, GONE])
    await _import([STAYS], {GONE: "board_gone"})
    await _import([STAYS], {GONE: "replaced"})
    assert (await _rows())[GONE] == ("closed", "board_gone")


async def test_the_database_refuses_a_misspelled_reason(database):
    await _import([STAYS])
    with pytest.raises(Exception, match="job_postings_closed_reason"):
        async with get_engine().begin() as conn:
            await conn.execute(text("UPDATE job_postings SET closed_reason = 'gone'"))


def test_read_closings(tmp_path):
    path = tmp_path / "closings.json"
    assert read_closings(path) is None
    path.write_text(json.dumps({GONE: "board_gone"}), encoding="utf-8")
    assert read_closings(path) == {GONE: "board_gone"}
    path.write_text("[1, 2]", encoding="utf-8")
    assert read_closings(path) is None
    path.write_text("{not json", encoding="utf-8")
    assert read_closings(path) is None


async def test_a_partial_feed_closes_nothing(database):
    # The scraper worker's listings are only the boards it read (KAN-605).
    await _import([STAYS, GONE])
    async with get_engine().begin() as conn:
        report = await import_feed(conn, [_listing(STAYS)], close_missing=False)
    assert await _rows() == {STAYS: ("published", None), GONE: ("published", None)}
    assert report.closed == 0


async def _place(url: str, raw: str, country: str) -> None:
    async with get_engine().begin() as conn:
        await conn.execute(
            text("UPDATE job_postings SET location_raw = :raw WHERE apply_url = :url"),
            {"raw": raw, "url": url},
        )
        await conn.execute(
            text(
                "UPDATE job_locations SET country = :country, state = NULL WHERE job_id ="
                " (SELECT id FROM job_postings WHERE apply_url = :url)"
            ),
            {"country": country, "url": url},
        )


async def _keep_us() -> int:
    async with get_engine().begin() as conn:
        resolver, _ = await _build_resolvers(conn)
        return await keep_us_jobs(conn, resolver)


async def test_a_job_that_moved_abroad_closes_and_stays_closed(database):
    await _import([STAYS, GONE])
    abroad = _listing(GONE).model_copy(update={"location": "Toronto, ON, Canada"})
    for _ in range(2):
        async with get_engine().begin() as conn:
            await import_feed(conn, [_listing(STAYS), abroad], close_missing=False)
        assert await _rows() == {STAYS: ("published", None), GONE: ("closed", "filtered_out")}


async def test_stored_jobs_outside_the_us_close(database):
    await _import([STAYS, GONE])
    await _place(GONE, "London, UK", "ZZ")
    assert await _keep_us() == 1
    assert await _rows() == {STAYS: ("published", None), GONE: ("closed", "filtered_out")}
    assert await _keep_us() == 0


async def test_a_us_job_filed_abroad_by_mistake_moves_back(database):
    await _import([STAYS])
    await _place(STAYS, "Mechanicsburg, PA, United States", "ZZ")
    assert await _keep_us() == 0
    assert await _rows() == {STAYS: ("published", None)}
    async with get_engine().connect() as conn:
        assert (await conn.execute(text("SELECT country, state FROM job_locations"))).all() == [
            ("US", "US-PA")
        ]


async def test_a_job_a_user_works_with_stays_open(database):
    await _import([GONE])
    await _place(GONE, "London, UK", "ZZ")
    user = {"id": uuid.uuid4()}
    async with get_engine().begin() as conn:
        await conn.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), user)
        await conn.execute(text(
            "INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, 'a@example.com', 'A')"
        ), user)
        await conn.execute(text(
            "INSERT INTO job_applications (applicant_id, job_id, stage)"
            " SELECT :id, id, 'saved' FROM job_postings"
        ), user)
    assert await _keep_us() == 0
    assert await _rows() == {GONE: ("published", None)}
