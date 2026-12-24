from dataclasses import replace
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import text
from workit_scraper import providers
from workit_scraper.details import Facts
from workit_scraper.providers import Job, Page

from app.db import get_engine
from app.scraper import descriptions
from app.scraper.worker import job_to_listing
from app.scripts.import_jobs import import_feed
from tests.test_closures import URL_A

pytestmark = pytest.mark.anyio


def _job(title, facts=None, described=False):
    page = Page(providers.PAGE_VERSION, "About the job", facts) if described else None
    return replace(Job("workday", "acme", "Acme", "a", title, URL_A), page=page)


@pytest.mark.parametrize(
    "title, facts, expected",
    [
        ("AI Factory Digital Twin Intern - Summer 2027", None, ("internship", "student")),
        ("Software Engineering Co-op", None, ("internship", "student")),
        ("Software Engineer Intern", Facts(job_type="full_time"), ("internship", "student")),
        ("Data Program", Facts(job_type="internship"), ("internship", "student")),
        ("New Grad Software Engineer", None, ("full_time", "new_grad")),
        ("New Grad Software Engineer", Facts(), ("full_time", "new_grad")),
        ("Junior Account Manager", Facts(job_type="part_time"), ("part_time", "new_grad")),
    ],
)
async def test_the_title_says_the_type_a_page_does_not(title, facts, expected):
    job = _job(title, facts, described=facts is not None)
    listed = job_to_listing(job, "Acme")
    assert (listed.job_type, listed.experience_level) == expected

    if facts is not None:
        conn = AsyncMock()
        row = type("Row", (), {"apply_url": URL_A, "schedule_id": "board"})
        await descriptions.commit_description_batch(conn, [(row, job, None)])
        params = conn.execute.await_args_list[0].args[1]
        assert (params["job_types"], params["experience_levels"]) == ([expected[0]], [expected[1]])


@pytest.mark.parametrize(
    "title, stored, expected",
    [
        ("Junior Account Manager", ("part_time", "new_grad"), ("part_time", "new_grad")),
        ("New Grad Program", ("internship", "student"), ("internship", "student")),
        ("Software Engineer Intern", ("full_time", "new_grad"), ("internship", "student")),
        ("Software Engineer Intern", (None, None), ("internship", "student")),
        ("Junior Account Manager", (None, None), ("full_time", "new_grad")),
    ],
)
async def test_a_type_read_from_the_page_outlives_a_guess(database, title, stored, expected):
    listed = job_to_listing(_job(title), "Acme")
    async with get_engine().begin() as conn:
        await import_feed(conn, [listed], close_missing=False)
        await conn.execute(
            text(
                "UPDATE job_postings SET description = 'About the job',"
                " job_type = CAST(:type AS job_type),"
                " experience_level = CAST(:level AS experience_level)"
            ),
            {"type": stored[0], "level": stored[1]},
        )
        await import_feed(conn, [listed], close_missing=False)
        after = (await conn.execute(
            text("SELECT job_type, experience_level FROM job_postings")
        )).one()
        assert tuple(after) == expected
        again = await import_feed(conn, [listed], close_missing=False)
        assert (again.updated, again.unchanged) == (0, 1)
