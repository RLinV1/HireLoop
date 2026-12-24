import re
import uuid

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import text
from sqlalchemy.dialects import postgresql
from workit_scraper.providers import PROVIDERS

from app.db import get_session
from app.deps import get_signed_in_applicant, get_signed_in_applicant_id
from app.main import app
from app.queries.jobs.facets import fetch_facets, site_counts
from app.queries.jobs.filters import JobFilters, matching
from app.queries.jobs.listings import fetch_listings
from app.schemas.preferences import JobPreferences
from app.services.job_sites import FOLDED, HOST_PATTERN, HOST_SITE, SITE_KEYS


def host_site(url):
    found = re.match(HOST_PATTERN, url.lower())
    return HOST_SITE[found[1]] if found else None


def sql(filters):
    return " AND ".join(
        str(c.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
        for c in matching(filters)
    )


def test_every_hiring_system_the_scraper_reads_has_a_site():
    assert {FOLDED.get(ats, ats) for ats in PROVIDERS} <= set(SITE_KEYS)
    assert set(HOST_SITE.values()) <= set(SITE_KEYS)


@pytest.mark.parametrize(("url", "site"), [
    ("https://job-boards.greenhouse.io/acme/jobs/1", "greenhouse"),
    ("https://recruiting.paylocity.com/Recruiting/Jobs/Details/1", "paylocity"),
    ("https://recruiting2.ultipro.com/ACM1000/JobBoard/x", "ukg"),
    ("https://jobs.dayforcehcm.com/en-US/acme/1", "dayforce"),
    ("https://acme.wd5.myworkdayjobs.com/Careers/job/1", "workday"),
    ("HTTPS://Jobs.Lever.CO/acme/1", "lever"),
    ("https://jobright.ai/jobs/info/1", "jobright"),
    ("https://jobs.clever.co/1", None),
    ("https://lever.co.example.com/1", None),
    ("https://example.com/?next=https://jobs.lever.co/1", None),
    ("https://jobs.lever.co@example.com/1", None),
    ("https://www.amazon.jobs/en/jobs/1", None),
    ("https://careers.capgemini.com/job/1", None),
])
def test_a_link_names_its_site_by_exact_host_or_subdomain(url, site):
    assert host_site(url) == site


def test_no_listed_host_sits_under_another():
    assert not [(a, b) for a in HOST_SITE for b in HOST_SITE if a != b and a.endswith(f".{b}")]


def test_the_filter_reads_the_scrapers_system_before_the_host():
    clause = sql(JobFilters(sites=["paylocity"])).lower()
    assert clause.index("job_sources") < clause.index("substring") < clause.index("'company'")
    assert "job_postings.source" not in clause


def test_picking_a_list_keeps_the_jobs_found_through_it():
    assert "job_sources" not in sql(JobFilters(sites=["simplify"]))
    assert "coalesce(job_postings.source, '') IN ('simplify')" in sql(JobFilters(sites=["simplify"]))


def test_a_hidden_site_drops_a_job_on_it_or_found_through_it():
    clause = sql(JobFilters(hidden_sites=["paylocity", "simplify"]))
    assert clause.startswith("NOT (")
    assert "coalesce(job_postings.source, '') IN ('simplify')" in clause


def test_an_explicit_pick_wins_over_the_hidden_sites():
    assert sql(JobFilters(sites=["lever"], hidden_sites=["lever"])) == sql(JobFilters(sites=["lever"]))


def test_jobs_named_by_id_are_never_hidden():
    assert "job_sources" not in sql(JobFilters(job_ids=[uuid.uuid4()], hidden_sites=["lever"]))


def test_facet_counts_include_the_jobs_found_through_a_list():
    rows = [("paylocity", "simplify", 2), ("paylocity", None, 3), ("jobright", "jobright", 4)]
    assert {c.value: c.jobs for c in site_counts(rows)} == {
        "paylocity": 5, "simplify": 2, "jobright": 4,
    }


def test_preferences_keep_hidden_sites_once_and_leave_them_out_when_unsent():
    assert JobPreferences().hidden_job_sites is None
    assert JobPreferences(hidden_job_sites=["lever", "lever"]).hidden_job_sites == ["lever"]


@pytest.mark.parametrize("bad", [["monster"], list(SITE_KEYS)])
def test_preferences_refuse_an_unknown_site_or_every_site(bad):
    with pytest.raises(ValidationError):
        JobPreferences(hidden_job_sites=bad)


@pytest.fixture
def counted(monkeypatch):
    seen = {}

    async def fetch_count(db, filters):
        seen["filters"] = filters
        return 0

    async def hidden(db, applicant_id):
        return ["lever"]

    monkeypatch.setattr("app.routers.jobs.fetch_count", fetch_count)
    monkeypatch.setattr("app.routers.jobs.fetch_hidden_sites", hidden)
    app.dependency_overrides[get_session] = lambda: None
    app.dependency_overrides[get_signed_in_applicant] = lambda: None
    yield seen
    app.dependency_overrides.clear()


def test_the_jobs_page_leaves_out_a_signed_in_applicants_hidden_sites(counted):
    app.dependency_overrides[get_signed_in_applicant_id] = lambda: uuid.uuid4()
    assert TestClient(app).get("/jobs/count").status_code == 200
    assert counted["filters"].hidden_sites == ["lever"]
    assert TestClient(app).get("/jobs/count?job_site=lever").status_code == 200
    assert (counted["filters"].sites, counted["filters"].hidden_sites) == (["lever"], ())


def test_signed_out_nothing_is_hidden(counted):
    assert TestClient(app).get("/jobs/count").status_code == 200
    assert counted["filters"].hidden_sites == ()


def test_an_unknown_job_site_is_refused(counted):
    assert TestClient(app).get("/jobs/count?job_site=monster").status_code == 422


@pytest.mark.anyio
async def test_postgres_names_and_filters_each_jobs_site(database):
    jobs = [
        ("https://careers.capgemini.example/job/1", None),
        ("https://recruiting.paylocity.com/1", "simplify"),
        ("https://jobs.clever.co/1", None),
        ("https://careers.amd.example/jobs/1", None),
    ]
    async with database() as session:
        for url, source in jobs:
            await session.execute(
                text("INSERT INTO job_postings (company_name, title, apply_url, source)"
                     " VALUES ('Acme', 'Engineer', :url, :source)"),
                {"url": url, "source": source},
            )
        for ats, url in [("successfactors", jobs[0][0]), ("jibe", jobs[3][0])]:
            schedule = await session.scalar(
                text("INSERT INTO scraper_schedules (ats, token, company)"
                     " VALUES (:ats, 'acme', 'Acme') RETURNING id"),
                {"ats": ats},
            )
            await session.execute(
                text("INSERT INTO job_sources (schedule_id, apply_url) VALUES (:s, :url)"),
                {"s": schedule, "url": url},
            )
        await session.commit()

        async def sites(**filters):
            found = await fetch_listings(session, 10, JobFilters(**filters))
            return {job.apply_url: job.site for job in found}

        assert await sites() == dict(zip(
            [url for url, _ in jobs],
            ["successfactors", "paylocity", "company", "icims"],
            strict=True,
        ))
        assert set(await sites(sites=["simplify", "icims"])) == {jobs[1][0], jobs[3][0]}
        assert set(await sites(hidden_sites=["simplify", "company"])) == {jobs[0][0], jobs[3][0]}
        facets = await fetch_facets(session)
        assert {c.value: c.jobs for c in facets.job_site} == {
            "successfactors": 1, "paylocity": 1, "simplify": 1, "company": 1, "icims": 1,
        }
