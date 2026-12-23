import datetime
from dataclasses import replace
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import text
from sqlalchemy.dialects import postgresql
from workit_scraper import providers
from workit_scraper.details import Facts
from workit_scraper.providers import Job, Page

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper import descriptions
from app.scripts.import_jobs import Report, _upsert, import_feed
from app.services.location_resolver import LocationResolver
from tests.test_closures import URL_A, _seed_posting, _seed_schedule

pytestmark = pytest.mark.anyio

UTC = datetime.UTC
LISTED = datetime.datetime(2026, 12, 1, tzinfo=UTC)
PAGE = "2026-11-02T00:00:00+00:00"


def _described(posted_at=None, offices=()):
    row = SimpleNamespace(apply_url=URL_A, schedule_id="board")
    job = replace(
        Job("jazzhr", "acme", "Acme", "a", "Intern", URL_A, posted_at=posted_at),
        page=Page(providers.PAGE_VERSION, "About the job", Facts(), offices=offices),
    )
    return row, job, None


def _listing(**fields):
    return JobListing(**{
        "id": URL_A, "title": "Software Intern", "company": "Acme", "apply_url": URL_A,
        "experience_level": "student", "job_type": "internship", "work_style": None,
        "location": None, "posted_at": None, "logo_url": None, **fields,
    })


async def test_the_page_date_is_sent_to_the_update():
    conn = AsyncMock()
    await descriptions.commit_description_batch(conn, [_described(PAGE)])
    params = conn.execute.await_args_list[0].args[1]
    assert params["posted_ats"] == [datetime.datetime(2026, 11, 2, tzinfo=UTC)]


def test_the_page_date_only_fills_a_missing_one():
    sql = str(descriptions._BULK_UPDATE_POSTINGS)
    assert "posted_at = COALESCE(jp.posted_at, v.posted_at)" in sql


async def test_an_import_that_states_nothing_keeps_the_date_and_place():
    conn = AsyncMock()
    conn.execute.return_value = []
    await _upsert(conn, [{"apply_url": URL_A, "title": "Intern", "company_name": "Acme"}], Report())
    sql = str(conn.execute.await_args.args[0].compile(dialect=postgresql.dialect()))
    assert "posted_at = coalesce(excluded.posted_at, job_postings.posted_at)" in sql
    assert "location_raw = coalesce(excluded.location_raw, job_postings.location_raw)" in sql
    assert "excluded.posted_at IS NOT NULL AND job_postings.posted_at IS DISTINCT FROM" in sql


async def _posting(conn):
    return (await conn.execute(
        text(
            "SELECT id, posted_at, location_raw, location_label FROM job_postings"
            " WHERE apply_url = :url"
        ),
        {"url": URL_A},
    )).one()


async def _places(conn):
    return sorted(
        (await conn.execute(text(
            "SELECT l.country, l.state FROM job_locations l"
            " JOIN job_postings j ON j.id = l.job_id WHERE j.apply_url = :url"
        ), {"url": URL_A})).all()
    )


async def _resolver(conn):
    countries = set((await conn.scalars(text("SELECT code FROM countries"))).all())
    states = dict((await conn.execute(text("SELECT code, name FROM states"))).all())
    return LocationResolver(countries, states)


@pytest.mark.parametrize(
    "stored, page, expected",
    [
        (None, PAGE, datetime.datetime(2026, 11, 2, tzinfo=UTC)),
        (LISTED, None, LISTED),
        (LISTED, PAGE, LISTED),
    ],
)
async def test_the_page_date_is_stored(database, stored, page, expected):
    async with get_engine().connect() as conn:
        await _seed_posting(conn, URL_A)
        await conn.execute(text("UPDATE job_postings SET posted_at = :at"), {"at": stored})
        row, job, error = _described(page)
        row.schedule_id = await _seed_schedule(conn)
        await descriptions.commit_description_batch(conn, [(row, job, error)])
        assert (await _posting(conn)).posted_at == expected


async def test_the_page_places_fill_an_empty_location(database):
    async with get_engine().connect() as conn:
        await _seed_posting(conn, URL_A)
        board = await _seed_schedule(conn)
        row, job, error = _described(offices=("Austin, Texas", "Troy, Michigan"))
        row.schedule_id = board
        await descriptions.commit_description_batch(
            conn, [(row, job, error)], await _resolver(conn)
        )
        stored = await _posting(conn)
        assert stored.location_raw == "Austin, Texas; Troy, Michigan"
        assert stored.location_label == "Austin, TX; Troy, MI"
        assert await _places(conn) == [("US", "US-MI"), ("US", "US-TX")]


async def test_the_page_places_leave_a_stored_location(database):
    async with get_engine().connect() as conn:
        await _seed_posting(conn, URL_A)
        await conn.execute(text("UPDATE job_postings SET location_raw = 'Remote'"))
        row, job, error = _described(offices=("Austin, Texas",))
        row.schedule_id = await _seed_schedule(conn)
        await descriptions.commit_description_batch(
            conn, [(row, job, error)], await _resolver(conn)
        )
        assert (await _posting(conn)).location_raw == "Remote"
        assert await _places(conn) == []


async def test_an_import_without_a_date_or_place_keeps_both(database):
    async with get_engine().begin() as conn:
        await import_feed(
            conn, [_listing(location="Austin, TX", posted_at=PAGE)], close_missing=False
        )
        before = await _posting(conn)
        report = await import_feed(conn, [_listing()], close_missing=False)
        assert (report.updated, report.unchanged) == (0, 1)
        assert await _posting(conn) == before
        assert await _places(conn) == [("US", "US-TX")]


async def test_an_import_that_states_them_updates_both(database):
    async with get_engine().begin() as conn:
        await import_feed(
            conn, [_listing(location="Austin, TX", posted_at=PAGE)], close_missing=False
        )
        await import_feed(
            conn,
            [_listing(location="Troy, MI", posted_at=LISTED.isoformat())],
            close_missing=False,
        )
        after = await _posting(conn)
        assert (after.posted_at, after.location_raw, after.location_label) == (
            LISTED, "Troy, MI", "Troy, MI"
        )
        assert await _places(conn) == [("US", "US-MI")]
