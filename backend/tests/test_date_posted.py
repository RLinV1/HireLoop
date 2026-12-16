"""
Date Posted on the Jobs page (openspec job-sources, "Students narrow the
window by Date Posted"): each choice's count and the list it filters date a
job the same way, by its employer's posted_at, else, when its board gives no
date (TikTok, some Rippling and iCIMS postings), by when this stack first
imported it (created_at). Before, the counts dated undated jobs by import and
the filter left them out, so a choice listed fewer jobs than its count said.

The clause checks need no database; the count check runs against this run's
throwaway Postgres and skips without one.
"""

import datetime

import pytest
from sqlalchemy import text
from sqlalchemy.dialects import postgresql

from app.queries.jobs.facets import fetch_facets
from app.queries.jobs.filters import POSTED_WITHIN_DAYS, JobFilters, matching
from app.queries.jobs.listings import fetch_count

pytestmark = pytest.mark.anyio


def _sql(clause) -> str:
    return str(clause.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))


def test_date_posted_dates_an_undated_job_by_its_import():
    since = datetime.datetime(2026, 12, 12, tzinfo=datetime.UTC)
    (clause,) = matching(JobFilters(posted_since=since))
    sql = _sql(clause)
    assert "job_postings.posted_at >= " in sql
    assert "job_postings.posted_at IS NULL AND job_postings.created_at >= " in sql


async def test_each_date_posted_count_is_what_its_filter_lists(database):
    # Employer dates 0, 2, 5 and 10 days ago, and three jobs with no date,
    # first imported 0, 2 and 5 days ago.
    async with database() as session:
        for name, posted, imported in [
            ("today", 0, 0), ("two", 2, 2), ("five", 5, 5), ("ten", 10, 10),
            ("undated-today", None, 0), ("undated-two", None, 2), ("undated-five", None, 5),
        ]:
            await session.execute(
                text(
                    "INSERT INTO job_postings (title, company_name, apply_url, status, experience_level,"
                    " posted_at, created_at) VALUES ('Engineer', 'Acme', :url, 'published', 'new_grad',"
                    " CASE WHEN CAST(:posted AS int) IS NULL THEN NULL"
                    " ELSE now() - make_interval(days => CAST(:posted AS int)) END,"
                    " now() - make_interval(days => :imported))"
                ),
                {"url": f"https://jobs.example/{name}", "posted": posted, "imported": imported},
            )
        await session.commit()

    async with database() as session:
        facets = await fetch_facets(session)
        counts = {int(f.value): f.jobs for f in facets.posted_within}
        now = datetime.datetime.now(datetime.UTC)
        listed = {
            days: await fetch_count(session, JobFilters(posted_since=now - datetime.timedelta(days=days)))
            for days in POSTED_WITHIN_DAYS
        }

    # Past 24 hours: today and undated-today; past 3 days adds both "two" jobs;
    # past week and two weeks add both "five" jobs, and two weeks adds "ten".
    assert counts == {1: 2, 3: 4, 7: 6, 14: 7}
    assert listed == counts
