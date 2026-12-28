"""A public list's job gets its description from its own posting page
(app/scraper/descriptions.py describe_lists). Against real Postgres."""

import datetime as dt
from dataclasses import replace

import pytest
from sqlalchemy import text
from workit_scraper import providers
from workit_scraper.details import Facts, Pay
from workit_scraper.lists import Listed, ListRead
from workit_scraper.providers import Page, Refused

from app.db import get_engine
from app.scraper.descriptions import describe_lists
from app.scraper.lists import refresh_lists

pytestmark = pytest.mark.anyio

URL = "https://acme.wd5.myworkdayjobs.com/en-US/campus/job/x/Engineer_JR123456"
POSTED = dt.datetime.now(dt.UTC).isoformat()


class _Robots:
    def allows(self, url):
        return True

    def pace(self, url):
        pass


def _listed(url: str = URL, **changes) -> Listed:
    return replace(Listed(
        source="speedyapply", title="Engineer, Summer Program", company="Acme", apply_url=url, student=True,
        locations=("Austin, TX",), posted_at=POSTED,
        pay=Pay("USD", 50, 50, "hour"),
    ), **changes)


async def _list(*jobs: Listed) -> None:
    await refresh_lists(get_engine(), read=lambda: ListRead(jobs=list(jobs)))


async def _row(url: str = URL):
    async with get_engine().connect() as conn:
        return (await conn.execute(text(
            "SELECT title, description, experience_level::text, job_type::text, work_style::text,"
            " salary_min, salary_max, sponsorship::text, updated_at"
            " FROM job_postings WHERE apply_url = :u"), {"u": url})).one()


def _page(monkeypatch, facts: Facts, asked: list | None = None) -> None:
    def describe(job):
        if asked is not None:
            asked.append((job.ats, job.token, job.external_id))
        return replace(job, title="Page Title", page=Page(providers.PAGE_VERSION, "Build things.", facts))

    monkeypatch.setattr(providers, "describe", describe)


async def test_the_page_fills_the_job_and_the_next_list_read_keeps_it(database, monkeypatch) -> None:
    asked: list = []
    _page(monkeypatch, Facts(work_style="Hybrid", sponsorship="sponsors"), asked)
    await _list(_listed())
    summary = await describe_lists(get_engine(), robots=_Robots())
    assert summary["descriptions_fetched"] == 1
    assert asked == [("workday", "acme.wd5/campus", "/job/x/Engineer_JR123456")]
    filled = await _row()
    assert filled[:8] == ("Engineer, Summer Program", "Build things.", "student", "internship", "hybrid",
                          50, 50, "sponsors")
    await _list(_listed())
    assert await _row() == filled
    await describe_lists(get_engine(), robots=_Robots())
    assert len(asked) == 1


async def test_the_pages_pay_range_wins_over_the_lists_figure(database, monkeypatch) -> None:
    _page(monkeypatch, Facts(pay=Pay("USD", 45, 60, "hour")))
    await _list(_listed())
    await describe_lists(get_engine(), robots=_Robots())
    await _list(_listed())
    assert (await _row())[5:7] == (45, 60)


async def test_a_refused_page_and_a_link_that_names_no_posting_change_nothing(database, monkeypatch) -> None:
    def refuse(job):
        raise Refused("429")

    monkeypatch.setattr(providers, "describe", refuse)
    other = "https://acme.com/careers/77777"
    await _list(_listed(), _listed(other, title="Analyst"))
    summary = await describe_lists(get_engine(), robots=_Robots())
    assert summary == {"descriptions_fetched": 0, "descriptions_failed": 0}
    assert (await _row()).description is None and (await _row(other)).description is None
