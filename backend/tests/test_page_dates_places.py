import datetime
from dataclasses import replace
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import text
from sqlalchemy.dialects import postgresql
from workit_scraper import providers
from workit_scraper.details import Facts, Pay
from workit_scraper.providers import Job, Page

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper import descriptions
from app.scraper.closures import update_sources
from app.scraper.worker import job_to_listing
from app.scripts.import_jobs import Report, _upsert, import_feed
from app.services.location_resolver import LocationResolver
from tests.test_closures import URL_A, URL_B, _seed_posting, _seed_schedule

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
    assert (
        "job_postings.posted_at IS DISTINCT FROM"
        " coalesce(excluded.posted_at, job_postings.posted_at)"
    ) in sql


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


PAGE_COLUMNS = (
    "description", "experience_level", "work_style", "job_type", "min_years_experience",
    "start_term", "sponsorship",
)


async def _upsert_sql():
    conn = AsyncMock()
    conn.execute.return_value = []
    await _upsert(conn, [{"apply_url": URL_A, "title": "Intern", "company_name": "Acme"}], Report())
    return str(conn.execute.await_args.args[0].compile(dialect=postgresql.dialect()))


async def test_a_listing_without_a_description_keeps_what_the_page_gave():
    update = (await _upsert_sql()).split(" DO UPDATE SET ")[1]
    for column in PAGE_COLUMNS[1:]:
        assert (
            f"{column}=CASE WHEN (excluded.description IS NULL)"
            f" THEN coalesce(excluded.{column}, job_postings.{column}) ELSE excluded.{column} END"
        ) in update.replace(f"{column} = ", f"{column}=")
    assert "coalesce(excluded.description, job_postings.description)" in update
    for column in ("salary", "salary_min", "salary_max", "salary_currency", "salary_period"):
        assert f"THEN job_postings.{column} ELSE excluded.{column} END" in update


def _board_job(external_id="a", url=URL_A, **page):
    job = Job("greenhouse", "acme", "Acme", external_id, "Software Engineer", url)
    if page:
        job = replace(job, page=Page(providers.PAGE_VERSION, **page))
    return job


async def _stored(conn):
    return (await conn.execute(text(
        "SELECT description, experience_level, work_style, job_type, min_years_experience,"
        " start_term, sponsorship, salary_min, salary_max, salary_currency, salary_period,"
        " posted_at, location_raw, location_label, embedding::text AS embedding,"
        " keywords, keywords_hash FROM job_postings WHERE apply_url = :url"
    ), {"url": URL_A})).one()


FACTS = Facts(
    job_type="full_time", work_style="Hybrid", min_years=2, start_term="Summer 2027",
    sponsorship="sponsors", pay=Pay("CAD", 100000, 120000, "year"),
)


async def test_a_board_read_again_keeps_what_the_page_gave(database):
    listed = job_to_listing(_board_job(), "Acme")
    async with get_engine().connect() as conn:
        await import_feed(conn, [listed], close_missing=False)
        board = await _seed_schedule(conn)
        await update_sources(conn, board, [(URL_A, "a")])
        row = SimpleNamespace(apply_url=URL_A, schedule_id=board)
        described = _board_job(
            description="About the job", facts=FACTS, offices=("Austin, Texas",)
        )
        described = replace(described, posted_at=PAGE)
        await descriptions.commit_description_batch(
            conn, [(row, described, None)], await _resolver(conn)
        )
        await conn.execute(
            text(
                "UPDATE job_postings SET embedding = CAST(:vector AS extensions.vector),"
                " keywords = '[]'::jsonb, keywords_hash = 'cached' WHERE apply_url = :url"
            ),
            {"vector": "[" + ",".join(["1"] * 768) + "]", "url": URL_A},
        )
        before = await _stored(conn)

        new = job_to_listing(_board_job("b", URL_B), "Acme")
        report = await import_feed(conn, [listed, new], close_missing=False)

        assert (report.inserted, report.updated, report.unchanged) == (1, 0, 1)
        assert await _stored(conn) == before
        assert before.description == "About the job"
        assert before.embedding is not None
        assert await _places(conn) == [("US", "US-TX")]


async def test_a_listing_with_a_description_clears_a_removed_fact(database):
    async with get_engine().begin() as conn:
        full = _listing(description="Old", start_term="Summer 2027", salary_min=1, salary_max=2,
                        salary_currency="CAD", sponsorship="sponsors")
        await import_feed(conn, [full], close_missing=False)
        await import_feed(conn, [_listing(description="New")], close_missing=False)
        after = await _stored(conn)
        assert (after.description, after.start_term, after.sponsorship, after.salary_min) == (
            "New", None, None, None
        )
        assert after.salary_currency == "USD"
