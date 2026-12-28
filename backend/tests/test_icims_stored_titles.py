import asyncio
import importlib.util
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace

import pytest
from sqlalchemy import text
from workit_scraper import providers
from workit_scraper.details import Facts, Pay
from workit_scraper.providers import Job, Page

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper import descriptions
from app.scraper.closures import update_sources
from app.scripts import import_jobs
from app.services.location_resolver import LocationResolver
from tests.test_closures import URL_A, _seed_posting, _seed_schedule

VERSIONS = Path(__file__).resolve().parent.parent / "alembic" / "versions"


class Titles:
    def categorize(self, title):
        return frozenset({title})


def _described(title, description="About the job", stored="a slug", facts=Facts()):
    job = Job("icims", "acme", "Acme", "1", title, URL_A)
    job = replace(job, page=Page(providers.PAGE_VERSION, description, facts))
    return SimpleNamespace(apply_url=URL_A, schedule_id="board", title=stored), job, None


class Conn:
    def __init__(self, rows):
        self.rows = rows

    async def execute(self, statement, params=None):
        return self.rows

    async def commit(self):
        pass


def test_a_page_title_retags_the_posting_it_was_written_to(monkeypatch):
    seen = []

    async def sync(conn, role_tags, ids, report):
        seen.append((role_tags, ids))

    monkeypatch.setattr(descriptions, "_sync_roles", sync)
    conn = Conn([SimpleNamespace(apply_url=URL_A, id="job")])
    asyncio.run(descriptions.commit_description_batch(
        conn, [_described("The Page's Title")], role_resolver=Titles()
    ))
    assert seen == [({URL_A: frozenset({"The Page's Title"})}, {URL_A: "job"})]


def test_a_page_that_tells_nothing_is_tried_again():
    said = _described("a slug", description=None)
    assert asyncio.run(descriptions.commit_description_batch(Conn([]), [said])) == (0, 1)


def test_an_import_tags_a_slug_from_the_stored_title(monkeypatch):
    seen = {}

    async def nothing(*args, **kwargs):
        pass

    async def ids(conn, urls):
        return {URL_A: "job"}

    async def sync(conn, role_tags, found, report):
        seen.update(role_tags)

    for name in ("_take_over_added", "_upsert", "_sync_locations"):
        monkeypatch.setattr(import_jobs, name, nothing)
    monkeypatch.setattr(import_jobs, "_scraped_ids", ids)
    monkeypatch.setattr(import_jobs, "_sync_roles", sync)
    conn = Conn([SimpleNamespace(apply_url=URL_A, title="The Page's Title")])
    listing = JobListing(
        id=URL_A, title="the pages title", company="Acme", apply_url=URL_A,
        experience_level="student", job_type="internship", work_style=None,
        location=None, posted_at=None, logo_url=None,
    )
    asyncio.run(import_jobs.import_feed(
        conn, [listing], close_missing=False,
        resolver=LocationResolver(set(), {}), role_resolver=Titles(),
    ))
    assert seen == {URL_A: frozenset({"The Page's Title"})}


def _migration():
    path = next(VERSIONS.glob("*_reread_icims_slug_titles.py"))
    spec = importlib.util.spec_from_file_location("reread_icims", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _upgrade(sync_conn):
    from alembic.migration import MigrationContext
    from alembic.operations import Operations

    with Operations.context(MigrationContext.configure(sync_conn)):
        _migration().upgrade()


@pytest.mark.anyio
async def test_only_a_recent_icims_slug_is_read_again(database):
    cases = {
        "slug": ("icims", "published", "title = 'backend intern'"),
        "titled": ("icims", "published", None),
        "closed": ("icims", "closed", "title = 'backend intern'"),
        "added": ("icims", "published", "title = 'backend intern', added_by_student = TRUE"),
        "other": ("greenhouse", "published", "title = 'backend intern'"),
        "old": ("icims", "published", "title = 'backend intern', posted_at = now() - interval '15 days'"),
    }
    async with get_engine().begin() as conn:
        for name, (ats, status, change) in cases.items():
            url = f"https://boards.example.com/acme/{name}"
            board = await _seed_schedule(conn, ats=ats)
            await _seed_posting(conn, url, status=status)
            await conn.execute(
                text("UPDATE job_postings SET description = 'About' WHERE apply_url = :url"), {"url": url}
            )
            if change:
                await conn.execute(
                    text(f"UPDATE job_postings SET {change} WHERE apply_url = :url"), {"url": url}
                )
            await update_sources(conn, board, [(url, name)])
        await conn.execute(text("UPDATE job_sources SET description_version = 1, description_attempts = 2"))
        await conn.run_sync(_upgrade)
        after = {
            r.apply_url.rsplit("/", 1)[1]: (r.description_version, r.description_attempts)
            for r in await conn.execute(text(
                "SELECT apply_url, description_version, description_attempts FROM job_sources"
            ))
        }
        due = await conn.execute(descriptions._STALE_QUERY, {
            "version": 1, "cap": 10, "max_attempts": descriptions.MAX_DESCRIPTION_ATTEMPTS,
        })
        kept = await conn.scalar(text("SELECT count(*) FROM job_postings WHERE description = 'About'"))
        assert [r.apply_url.rsplit("/", 1)[1] for r in due] == ["slug"]
    assert after == {name: (None, 0) if name == "slug" else (1, 2) for name in cases}
    assert kept == len(cases)


@pytest.mark.anyio
async def test_a_page_with_no_description_wipes_nothing(database):
    async with get_engine().connect() as conn:
        board = await _seed_schedule(conn, ats="icims")
        await _seed_posting(conn, URL_A)
        await conn.execute(text("UPDATE job_postings SET description = 'About', min_years_experience = 2"))
        await update_sources(conn, board, [(URL_A, "1")])
        row, job, error = _described("Backend Intern II", description=None)
        row.schedule_id = board
        await descriptions.commit_description_batch(conn, [(row, job, error)])
        posting = (await conn.execute(text(
            "SELECT title, description, min_years_experience FROM job_postings"
        ))).one()
        assert tuple(posting) == ("Backend Intern II", "About", 2)
        assert await conn.scalar(text("SELECT description_version FROM job_sources")) == providers.PAGE_VERSION


@pytest.mark.anyio
@pytest.mark.parametrize(("stored", "after"), [
    ("salary_max = 50, salary_currency = 'USD', salary_period = 'year'", (None, 50, "USD", "year")),
    ("salary_max = NULL", (60, 70, "GBP", "hour")),
])
async def test_pay_is_kept_or_taken_whole(database, stored, after):
    async with get_engine().connect() as conn:
        board = await _seed_schedule(conn, ats="icims")
        await _seed_posting(conn, URL_A)
        await conn.execute(text(
            "UPDATE job_postings SET description = 'About', salary_min = NULL, salary_max = NULL"
        ))
        await conn.execute(text(f"UPDATE job_postings SET {stored}"))
        await update_sources(conn, board, [(URL_A, "1")])
        row, job, error = _described(
            "Backend Intern II", description=None, facts=Facts(pay=Pay("GBP", 60, 70, "hour"))
        )
        row.schedule_id = board
        await descriptions.commit_description_batch(conn, [(row, job, error)])
        pay = (await conn.execute(text(
            "SELECT salary_min, salary_max, salary_currency, salary_period::text FROM job_postings"
        ))).one()
        assert tuple(pay) == after
