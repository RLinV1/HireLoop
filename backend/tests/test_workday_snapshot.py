"""The snapshot's Workday postings (app/scraper/snapshot.py, add_workday),
which GitHub's scraper read from boards this stack may not reach. Against real
Postgres where a test asks for `database` (backend/CLAUDE.md, Tests)."""

import datetime as dt
import json

import pytest
from sqlalchemy import text

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper.snapshot import add_workday, workday_postings
from app.scripts.import_jobs import import_feed

pytestmark = pytest.mark.anyio

BOARD = "https://acme.wd5.myworkdayjobs.com/ext/job/x/"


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


def test_only_recent_workday_postings_are_taken() -> None:
    rows = [JobListing(**row) for row in (
        _row(BOARD + "new"), _row(BOARD + "old", 20), _row(BOARD + "undated", None),
        _row("https://boards.greenhouse.io/acme/jobs/1"),
    )]
    assert [row.apply_url for row in workday_postings(rows)] == [BOARD + "new"]


async def test_no_address_downloads_nothing() -> None:
    assert await add_workday(None, url="", download=lambda url: pytest.fail("downloaded")) == 0


async def test_a_job_the_stack_lacks_is_added(database) -> None:
    feed = _feed(_row(BOARD + "1"), _row(BOARD + "abroad", location="Paris, France"),
                 _row("https://boards.greenhouse.io/acme/jobs/1"))
    assert await add_workday(get_engine(), url="https://a.test/feed", download=feed) == 1
    assert await _jobs() == {BOARD + "1": ("Data Analyst", "published")}
    assert await add_workday(get_engine(), url="https://a.test/feed", download=feed) == 0


async def test_a_job_the_stack_holds_or_closed_is_left_alone(database) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [
            JobListing(**_row(BOARD + "held", title="Our Title")),
            JobListing(**_row(BOARD + "closed", title="Closed")),
        ], close_missing=False)
        await conn.execute(
            text("UPDATE job_postings SET status = 'closed' WHERE apply_url = :u"), {"u": BOARD + "closed"})
    feed = _feed(_row(BOARD + "held"), _row(BOARD + "closed"))
    assert await add_workday(get_engine(), url="https://a.test/feed", download=feed) == 0
    assert await _jobs() == {
        BOARD + "held": ("Our Title", "published"),
        BOARD + "closed": ("Closed", "closed"),
    }
