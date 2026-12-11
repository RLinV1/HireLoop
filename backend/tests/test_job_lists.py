"""Simplify's and Jobright's lists as jobs of their own (app/scraper/lists.py):
a board's job wins, Simplify's employer link wins over Jobright's, and only a
list read whole closes its jobs. Against real Postgres (backend/CLAUDE.md,
Tests)."""

import pytest
from sqlalchemy import text
from workit_scraper.lists import Listed, ListRead

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper.lists import posting_key, refresh_lists, title_key
from app.scripts.import_jobs import import_feed

pytestmark = pytest.mark.anyio

ASHBY = "https://jobs.ashbyhq.com/acme/3fba1c39-c5cb-47d7-9ad2-1cec4d7e9d0c"


def _simplify(url: str, title: str = "Software Engineer Intern", company: str = "Acme") -> Listed:
    return Listed(source="simplify", title=title, company=company, apply_url=url, student=True,
                  locations=("Austin, TX",), posted_at="2026-12-01T00:00:00+00:00",
                  start_term="Summer 2027")


def _jobright(url: str, title: str = "Software Engineer", company: str = "Globex") -> Listed:
    return Listed(source="jobright", title=title, company=company, apply_url=url, student=False,
                  locations=("Plano, TX, United States",), posted_at="2026-12-11T00:00:00+00:00",
                  work_style="hybrid", company_domain="globex.com")


def _reader(*jobs: Listed, complete=("simplify", "jobright")):
    return lambda: ListRead(jobs=list(jobs), complete=set(complete))


async def _board(url: str, title: str = "Backend Intern", company: str = "Initech") -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [JobListing(
            id=url, title=title, company=company, apply_url=url, experience_level="student",
            job_type="internship", work_style="onsite", location="Austin, TX",
            posted_at="2026-12-01T00:00:00+00:00", logo_url=None, description="Build things.",
        )], close_missing=False)


async def _rows() -> dict[str, tuple]:
    async with get_engine().connect() as conn:
        rows = await conn.execute(text(
            "SELECT apply_url, source, status::text, closed_reason, experience_level::text"
            " FROM job_postings"))
        return {r.apply_url: (r.source, r.status, r.closed_reason, r.experience_level) for r in rows}


def test_posting_key_reads_one_posting_behind_two_link_shapes() -> None:
    assert posting_key(ASHBY + "/application?embed=true") == posting_key(ASHBY)
    assert posting_key("https://boards.greenhouse.io/acme/jobs/7012345") == posting_key(
        "https://job-boards.greenhouse.io/acme/jobs/7012345?gh_jid=7012345")
    # A Workday number is only unique within one company's site.
    assert posting_key("https://a.wd1.myworkdayjobs.com/x/job/Austin/SWE_R12345") != posting_key(
        "https://b.wd5.myworkdayjobs.com/x/job/Austin/SWE_R12345")
    assert posting_key("https://acme.com/careers") is None
    assert title_key("Acme, Inc.", "Software Engineer  Intern") == title_key("ACME", "software engineer intern")


async def test_lists_add_jobs_marked_with_their_source(database) -> None:
    summary = await refresh_lists(get_engine(), read=_reader(
        _simplify("https://amazon.jobs/en/jobs/10626785/sde-intern"),
        _jobright("https://jobright.ai/jobs/info/6b1c2bf0c556152b40920ecc"),
    ))
    assert summary["kept"] == 2
    rows = await _rows()
    assert rows["https://amazon.jobs/en/jobs/10626785/sde-intern"] == ("simplify", "published", None, "student")
    assert rows["https://jobright.ai/jobs/info/6b1c2bf0c556152b40920ecc"] == (
        "jobright", "published", None, "new_grad")


async def test_a_board_job_wins_by_link_number_or_title(database) -> None:
    await _board(ASHBY)
    await _board("https://boards.greenhouse.io/initech/jobs/555555", title="Data Intern", company="Initech")
    summary = await refresh_lists(get_engine(), read=_reader(
        _simplify(ASHBY + "/application?embed=true"),
        _simplify("https://initech.com/careers/data-intern", title="Data Intern", company="Initech, Inc."),
        _simplify(ASHBY.replace("acme", "acme2")[:-4] + "0000"),
    ))
    assert summary["duplicates"] == 2 and summary["kept"] == 1
    assert {s for s, *_ in (await _rows()).values()} == {None, "simplify"}


async def test_simplify_link_wins_over_jobright_for_the_same_job(database) -> None:
    summary = await refresh_lists(get_engine(), read=_reader(
        _jobright("https://jobright.ai/jobs/info/aaa", title="SWE Intern", company="Acme"),
        _simplify("https://acme.com/jobs/12345", title="SWE Intern", company="Acme"),
    ))
    assert summary["kept"] == 1
    assert list(await _rows()) == ["https://acme.com/jobs/12345"]


async def test_only_a_list_read_whole_closes_its_jobs(database) -> None:
    one, two = "https://acme.com/jobs/11111", "https://jobright.ai/jobs/info/bbb"
    await refresh_lists(get_engine(), read=_reader(_simplify(one), _jobright(two)))
    # Next round: Simplify no longer lists it; Jobright's read failed.
    await refresh_lists(get_engine(), read=_reader(
        _simplify("https://acme.com/jobs/22222", title="Other"), complete=("simplify",)))
    rows = await _rows()
    assert rows[one][1:3] == ("closed", "gone_from_board")
    assert rows[two][1] == "published"


async def test_a_board_that_finds_the_job_claims_it(database) -> None:
    url = "https://job-boards.greenhouse.io/acme/jobs/7012345"
    other = "https://boards.greenhouse.io/acme/jobs/7099999"
    await refresh_lists(get_engine(), read=_reader(_simplify(url), _simplify(other, title="Other Intern")))
    # The board reads the first by the same link, the second by another shape.
    await _board(url, title="Software Engineer Intern", company="Acme")
    await _board("https://job-boards.greenhouse.io/acme/jobs/7099999", title="Other Intern", company="Acme")
    await refresh_lists(get_engine(), read=_reader(_simplify(url), _simplify(other, title="Other Intern")))
    rows = await _rows()
    assert rows[url][:2] == (None, "published")
    assert rows[other][:3] == ("simplify", "closed", "replaced")


async def test_a_board_feed_never_closes_a_list_job(database) -> None:
    await refresh_lists(get_engine(), read=_reader(_simplify("https://acme.com/jobs/33333")))
    async with get_engine().begin() as conn:
        await import_feed(conn, [JobListing(
            id="https://x.example/1", title="Intern", company="X", apply_url="https://x.example/1",
            experience_level="student", work_style=None, location=None, posted_at=None, logo_url=None,
        )], allow_mass_close=True)
    assert (await _rows())["https://acme.com/jobs/33333"][1] == "published"
