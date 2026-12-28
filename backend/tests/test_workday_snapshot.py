"""The snapshot's Workday and iCIMS postings (app/scraper/snapshot.py, add_missing),
which GitHub's scraper read from boards this stack may not reach. Against real
Postgres where a test asks for `database` (backend/CLAUDE.md, Tests)."""

import datetime as dt
import json

import pytest
from sqlalchemy import text
from workit_scraper import lists

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper.lists import refresh_lists
from app.scraper.snapshot import add_missing, recent_elsewhere
from app.scripts.import_jobs import import_feed

pytestmark = pytest.mark.anyio

BOARD = "https://acme.wd5.myworkdayjobs.com/ext/job/x/"
ICIMS = "https://careers-acme.icims.com/jobs/1234/data-analyst/job"


def _row(url: str, days_ago: int | None = 1, location: str = "Austin, TX", title: str = "Data Analyst") -> dict:
    posted = None if days_ago is None else (dt.datetime.now(dt.UTC) - dt.timedelta(days=days_ago)).isoformat()
    return {"id": url, "title": title, "company": "Acme", "apply_url": url,
            "experience_level": "student", "job_type": "internship", "work_style": "onsite",
            "location": location, "posted_at": posted, "logo_url": None, "description": "Look at data."}


def _feed(*rows: dict):
    return lambda url: json.dumps(rows).encode()


async def _jobs() -> dict[str, tuple[str, str]]:
    async with get_engine().connect() as conn:
        rows = await conn.execute(text("SELECT apply_url, title, status::text FROM job_postings"))
        return {row.apply_url: (row.title, row.status) for row in rows}


def test_only_recent_postings_on_those_systems_are_taken() -> None:
    rows = [JobListing(**row) for row in (
        _row(BOARD + "new"), _row(BOARD + "old", 20), _row(BOARD + "undated", None),
        _row("https://boards.greenhouse.io/acme/jobs/1"), _row(ICIMS),
    )]
    assert [row.apply_url for row in recent_elsewhere(rows)] == [BOARD + "new", ICIMS]


async def test_no_address_downloads_nothing() -> None:
    assert await add_missing(None, url="", download=lambda url: pytest.fail("downloaded")) == 0


async def test_a_job_the_stack_lacks_is_added(database) -> None:
    feed = _feed(_row(BOARD + "1"), _row(BOARD + "abroad", location="Paris, France"),
                 _row("https://boards.greenhouse.io/acme/jobs/1"))
    assert await add_missing(get_engine(), url="https://a.test/feed", download=feed) == 1
    assert await _jobs() == {BOARD + "1": ("Data Analyst", "published")}
    assert await add_missing(get_engine(), url="https://a.test/feed", download=feed) == 0


async def test_a_job_the_stack_holds_or_closed_is_left_alone(database) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [
            JobListing(**_row(BOARD + "held", title="Our Title")),
            JobListing(**_row(BOARD + "closed", title="Closed")),
        ], close_missing=False)
        await conn.execute(
            text("UPDATE job_postings SET status = 'closed' WHERE apply_url = :u"), {"u": BOARD + "closed"})
    feed = _feed(_row(BOARD + "held"), _row(BOARD + "closed"))
    assert await add_missing(get_engine(), url="https://a.test/feed", download=feed) == 0
    assert await _jobs() == {
        BOARD + "held": ("Our Title", "published"),
        BOARD + "closed": ("Closed", "closed"),
    }


async def test_the_same_posting_under_another_link_is_not_added(database) -> None:
    held = BOARD + "Data-Analyst_R-123456"
    async with get_engine().begin() as conn:
        await import_feed(conn, [JobListing(**{**_row(held), "source": "simplify"})], close_missing=False)
    copy = "https://acme.wd5.myworkdayjobs.com/en-US/campus/job/x/Data-Analyst_R-123456"
    assert await add_missing(get_engine(), url="https://a.test/feed", download=_feed(_row(copy))) == 0
    assert set(await _jobs()) == {held}


async def test_the_lists_close_their_copy_of_an_added_job(database) -> None:
    listed = lists.Listed(
        source="jobright", title="Data Analyst Intern", company="Acme",
        apply_url="https://jobright.ai/jobs/info/68f0a1b2c3d4e5f6a7b8c9d0",
        locations=("Austin, TX",), posted_at=dt.datetime.now(dt.UTC).isoformat(), student=True,
    )

    def read() -> lists.ListRead:
        return lists.ListRead(jobs=[listed])

    await refresh_lists(get_engine(), read=read)
    feed = _feed(_row(BOARD + "Intern_R-123456", title="Data Analyst Intern"))
    assert await add_missing(get_engine(), url="https://a.test/feed", download=feed) == 1
    await refresh_lists(get_engine(), read=read)
    assert {url: status for url, (_, status) in (await _jobs()).items()} == {
        listed.apply_url: "closed", BOARD + "Intern_R-123456": "published",
    }


async def test_the_full_posting_takes_the_place_of_a_lists_bare_copy(database) -> None:
    listed = lists.Listed(
        source="speedyapply", title="Data Analyst", company="Acme",
        apply_url="https://acme.wd5.myworkdayjobs.com/en-US/campus/job/x/Data-Analyst_R-123456",
        locations=("Austin, TX",), posted_at=dt.datetime.now(dt.UTC).isoformat(), student=True,
    )

    def read() -> lists.ListRead:
        return lists.ListRead(jobs=[listed])

    await refresh_lists(get_engine(), read=read)
    full = BOARD + "Data-Analyst_R-123456"
    assert await add_missing(get_engine(), url="https://a.test/feed", download=_feed(_row(full))) == 1
    await refresh_lists(get_engine(), read=read)
    assert {url: status for url, (_, status) in (await _jobs()).items()} == {
        listed.apply_url: "closed", full: "published",
    }
