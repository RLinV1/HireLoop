import datetime as dt

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_engine
from app.queries.jobs.listings import fetch_listing
from app.schemas.jobs import JobListing
from app.scraper.lists import refresh_lists
from app.scripts.import_jobs import import_feed
from tests.test_job_lists import _copy, _reader

pytestmark = pytest.mark.anyio


@pytest.fixture(autouse=True)
def _any_age(monkeypatch):
    monkeypatch.setattr("app.scraper.lists.window_opens", lambda: None)

URL = "https://boards.example.com/acme/1"


def _listing(posted: str | None, url: str = URL, source: str | None = None) -> JobListing:
    return JobListing(
        id=url, title="Backend Intern", company="Acme", apply_url=url,
        experience_level="student", job_type="internship", work_style="onsite", location="Austin, TX",
        posted_at=posted and f"2026-{posted}T00:00:00+00:00", logo_url=None, description="Build services.",
        source=source,
    )


async def _dates(url: str = URL) -> tuple[str, str | None, str | None]:
    async with get_engine().connect() as conn:
        row = (await conn.execute(
            text("SELECT posted_at, first_listed_at, relisted_at FROM job_postings WHERE apply_url = :url"),
            {"url": url},
        )).one()
    return tuple(day and day.astimezone(dt.UTC).strftime("%m-%d") for day in row)


async def _import(*listings: JobListing) -> None:
    for listing in listings:
        async with get_engine().begin() as conn:
            await import_feed(conn, [listing], close_missing=False)


async def test_a_board_job_put_up_again_keeps_its_first_date(database):
    await _import(_listing("11-12"))
    assert await _dates() == ("11-12", None, None)
    await _import(_listing("12-10"))
    assert await _dates() == ("12-10", "11-12", "12-10")
    await _import(_listing(None), _listing("12-10"))
    assert await _dates() == ("12-10", "11-12", "12-10")
    await _import(_listing("12-22"))
    assert await _dates() == ("12-22", "11-12", "12-22"), "the first date never moves"
    async with AsyncSession(get_engine()) as db:
        job = await fetch_listing(db, URL)
    assert (job.first_listed_at[:10], job.relisted_at[:10]) == ("2026-11-12", "2026-12-22")


async def test_a_date_moved_a_few_days_is_no_new_listing(database):
    await _import(_listing("12-01"), _listing("12-08"))
    assert await _dates() == ("12-08", None, None)


async def test_a_date_from_another_source_is_no_new_listing(database):
    await _import(_listing("11-12", source="simplify"), _listing("12-10"))
    assert await _dates() == ("12-10", None, None)


async def test_a_site_whose_dates_move_on_edits_is_never_relisted(database):
    url = "https://jobs.baesystems.com/job/1"
    await _import(_listing("11-12", url), _listing("12-10", url))
    assert await _dates(url) == ("11-12", None, None)


async def test_jobrights_newer_copy_is_the_day_it_was_listed_again(database):
    first = _copy("aaa", day="02")
    await refresh_lists(get_engine(), read=_reader(first))
    assert await _dates(first.apply_url) == ("12-02", None, None)
    await refresh_lists(get_engine(), read=_reader(first, _copy("bbb", day="20")))
    assert await _dates(first.apply_url) == ("12-02", "12-02", "12-20")


async def test_jobrights_copies_of_one_week_are_one_listing(database):
    second = _copy("bbb", day="08")
    await refresh_lists(get_engine(), read=_reader(_copy("aaa", day="02"), second))
    assert await _dates(second.apply_url) == ("12-02", None, None)
