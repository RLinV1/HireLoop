"""Logos for jobs the scrape cycle didn't read (app/scraper/logo_backfill.py):
resting boards' older jobs and the lists' jobs."""

import pytest
from sqlalchemy import text

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper import logo_backfill
from app.scripts.import_jobs import import_feed

pytestmark = pytest.mark.anyio

UPLOAD = "https://app.ashbyhq.com/api/images/org-theme-logo/acme.png"


@pytest.fixture(autouse=True)
def fresh_tries():
    logo_backfill._tried.clear()
    yield
    logo_backfill._tried.clear()


async def _job(url: str, company: str = "Acme", *, domain=None, logo=None, source=None) -> None:
    async with get_engine().begin() as conn:
        await conn.execute(text(
            "INSERT INTO job_postings (id, title, status, company_name, apply_url,"
            " company_domain, company_logo_url, source)"
            " VALUES (gen_random_uuid(), 'Intern', 'published', :company, :url, :domain, :logo, :source)"
        ), {"company": company, "url": url, "domain": domain, "logo": logo, "source": source})


async def _logos() -> dict:
    async with get_engine().connect() as conn:
        rows = (await conn.execute(text(
            "SELECT apply_url, company_logo_url, company_domain FROM job_postings"))).all()
    return {row.apply_url: (row.company_logo_url, row.company_domain) for row in rows}


async def test_a_list_job_on_a_hiring_system_gets_its_boards_logo(database, monkeypatch):
    url = "https://jobs.ashbyhq.com/acme/0b1c2d3e-0000-4000-8000-000000000001"
    await _job(url, source="simplify")
    reads = []

    def read(boards):
        reads.append(boards)
        return {"ashby/acme": UPLOAD}, {"ashby/acme": "acme.com"}
    monkeypatch.setattr(logo_backfill, "read_logos", read)

    summary = await logo_backfill.backfill_logos(get_engine())
    await logo_backfill.backfill_logos(get_engine())

    assert (await _logos())[url] == (UPLOAD, "acme.com")
    assert summary["jobs_filled"] == 1
    assert reads == [[("ashby", "acme", "Acme")]]


async def test_a_catalog_board_read_once_is_kept_on_its_schedule(database, monkeypatch):
    url = "https://job-boards.greenhouse.io/acme/jobs/123"
    await _job(url)
    async with get_engine().begin() as conn:
        await conn.execute(text(
            "INSERT INTO scraper_schedules (ats, token, company) VALUES ('greenhouse', 'acme', 'Acme')"))
    monkeypatch.setattr(
        logo_backfill, "read_logos",
        lambda boards: ({"greenhouse/acme": None}, {"greenhouse/acme": "acme.com"}),
    )

    await logo_backfill.backfill_logos(get_engine())

    async with get_engine().connect() as conn:
        row = (await conn.execute(text(
            "SELECT logo_url, website, logo_read_at FROM scraper_schedules"))).one()
    assert (row.logo_url, row.website) == (None, "acme.com")
    assert row.logo_read_at is not None
    assert (await _logos())[url] == (None, "acme.com")


async def test_own_site_then_same_company(database, monkeypatch):
    def read(boards):
        raise AssertionError("no board to read")
    monkeypatch.setattr(logo_backfill, "read_logos", read)
    own = "https://careers.globex.com/jobs/1"
    other = "https://www.linkedin.com/jobs/view/2"
    await _job(own, "Globex")
    await _job(other, "GLOBEX")

    await logo_backfill.backfill_logos(get_engine())

    found = await _logos()
    assert found[own] == (None, "globex.com")
    assert found[other] == (None, "globex.com")


async def test_logos_off_fills_nothing(database, monkeypatch):
    monkeypatch.setenv("COMPANY_LOGOS", "0")
    await _job("https://careers.globex.com/jobs/1", "Globex")
    summary = await logo_backfill.backfill_logos(get_engine())
    assert summary["jobs_filled"] == 0
    assert (await _logos())["https://careers.globex.com/jobs/1"] == (None, None)


async def test_an_import_that_names_no_logo_keeps_the_stored_one(database):
    url = "https://jobs.ashbyhq.com/acme/0b1c2d3e-0000-4000-8000-000000000002"
    listing = JobListing(
        id=url, title="Software Engineer Intern", company="Acme", apply_url=url,
        experience_level="student", work_style=None, location=None, location_label=None,
        posted_at=None, logo_url=None, company_domain=None,
    )
    async with get_engine().begin() as conn:
        await import_feed(conn, [listing], close_missing=False)
        await conn.execute(text(
            "UPDATE job_postings SET company_domain = 'acme.com', company_logo_url = :logo"),
            {"logo": UPLOAD})
        await import_feed(conn, [listing], close_missing=False)

    assert (await _logos())[url] == (UPLOAD, "acme.com")
