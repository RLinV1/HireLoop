import re
import uuid
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import text
from sqlalchemy.dialects import postgresql
from workit_scraper.providers import PROVIDERS

from app.auto_apply.hosts import GH_JID_URL_PATTERN
from app.db import get_session
from app.deps import (
    get_current_account,
    get_signed_in_applicant,
    get_signed_in_applicant_id,
)
from app.main import app
from app.queries.jobs import home
from app.queries.jobs.filters import JobFilters, matching
from app.queries.jobs.listings import LISTING_COLUMNS, fetch_listings, to_listing
from app.queries.preferences import known_sources
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.jobs import HomeMatches
from app.schemas.preferences import JobPreferences
from app.services.job_sites import (
    BYTEDANCE_URL_PATTERN,
    FOLDED,
    HOST_PATTERN,
    HOST_SITE,
    SITE_KEYS,
    SOURCE_KEYS,
)


def host_site(url):
    found = re.match(HOST_PATTERN, url.lower())
    return HOST_SITE[found[1]] if found else None


def sql(filters):
    return " AND ".join(
        str(c.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
        for c in matching(filters)
    )


@pytest.mark.parametrize(("url", "bytedance"), [
    ("https://joinbytedance.com/search/7714584826079480117", True),
    ("https://jobs.bytedance.com/en/position/1/detail", True),
    ("https://lifeattiktok.com/search/1", False),
    ("https://notjoinbytedance.com/search/1", False),
])
def test_bytedance_is_not_labelled_tiktok(url, bytedance):
    assert bool(re.match(BYTEDANCE_URL_PATTERN, url)) is bytedance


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
    assert clause.index("job_sources") < clause.index("substring") < clause.rindex("'company'")
    assert "job_postings.source" not in clause


def test_picking_a_list_keeps_the_jobs_found_through_it():
    assert "job_sources" not in sql(JobFilters(sites=["simplify"]))
    assert "coalesce(job_postings.source, 'boards') IN ('simplify')" in sql(JobFilters(sites=["simplify"]))


def test_a_list_and_a_hiring_system_add_up():
    clause = sql(JobFilters(sites=["ashby", "simplify"]))
    assert "job_sources" in clause
    assert "OR coalesce(job_postings.source, 'boards') IN ('simplify')" in clause


def test_a_saved_hiring_system_no_longer_hides_anything():
    assert known_sources(["lever", "simplify"]) == ["simplify"]
    assert known_sources(None) == []


def test_a_hidden_source_drops_the_jobs_found_through_it():
    clause = sql(JobFilters(hidden_sites=["boards", "simplify"]))
    assert "coalesce(job_postings.source, 'boards') NOT IN ('boards', 'simplify')" in clause


def test_an_explicit_pick_wins_over_the_hidden_sites():
    assert sql(JobFilters(sites=["lever"], hidden_sites=["lever"])) == sql(JobFilters(sites=["lever"]))


def test_jobs_named_by_id_are_never_hidden():
    assert "job_sources" not in sql(JobFilters(job_ids=[uuid.uuid4()], hidden_sites=["lever"]))


def test_preferences_keep_hidden_sites_once_and_leave_them_out_when_unsent():
    assert JobPreferences().hidden_job_sites is None
    assert JobPreferences(hidden_job_sites=["simplify", "simplify"]).hidden_job_sites == ["simplify"]


@pytest.mark.parametrize(("bad", "said"), [
    (["monster"], "Input should be"),
    (["lever"], "Input should be"),
    (list(SOURCE_KEYS), "Keep at least one job source on."),
    (["simplify"] * (len(SOURCE_KEYS) + 1), "at most"),
])
def test_preferences_refuse_hidden_sites_that_are_unknown_too_many_or_leave_no_job(bad, said):
    with pytest.raises(ValidationError, match=said):
        JobPreferences(hidden_job_sites=bad)


def test_one_source_left_on_is_enough():
    hidden = ["boards", "simplify"]
    assert JobPreferences(hidden_job_sites=hidden).hidden_job_sites == hidden


def test_a_companys_own_page_showing_a_greenhouse_posting_reads_as_greenhouse():
    clause = sql(JobFilters(sites=["greenhouse"])).lower()
    assert clause.index("job_sources") < clause.index("substring") < clause.index("gh_jid")
    assert clause.index("gh_jid") < clause.rindex("'company'")
    pattern = re.compile(GH_JID_URL_PATTERN, re.IGNORECASE)
    assert pattern.match("https://careers.acme.example/open?gh_jid=123")
    assert not pattern.match("https://careers.acme.example/open?gh_jid=abc")


def test_homes_matches_follow_the_job_preferences_and_the_hidden_sites(monkeypatch):
    me = uuid.uuid4()
    hidden, scored, filters = [], [], []
    saved = JobPreferences()

    async def made_from(db, applicant_id):
        return ("unchanged",)

    async def fetch_hidden(db, applicant_id):
        return list(hidden)

    async def fetch_saved(db, applicant_id):
        return saved

    async def load_bank(db, applicant_id):
        return SimpleNamespace(entries=[object()], skills=[])

    async def home_matches(db, account, bank, **kwargs):
        scored.append((kwargs["filters"].hidden_sites, kwargs["filters"].job_types))
        filters.append(kwargs["filters"])
        assert kwargs["filters"].tracked_by == me
        return HomeMatches(top=[], auto_apply=[], strong_posted=[])

    monkeypatch.setattr("app.routers.jobs.kept.made_from", made_from)
    monkeypatch.setattr("app.routers.jobs.fetch_hidden_sites", fetch_hidden)
    monkeypatch.setattr("app.routers.jobs.fetch_hidden_companies", AsyncMock(return_value=()))
    monkeypatch.setattr("app.routers.jobs.fetch_preferences", fetch_saved)
    monkeypatch.setattr("app.routers.jobs.load_bank", load_bank)
    monkeypatch.setattr(home, "home_matches", home_matches)
    app.dependency_overrides[get_session] = lambda: None
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=me, email="a@example.com", full_name="A",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )
    home.KEPT.clear()
    try:
        url = f"/jobs/recommended/{me}/home?posted_within=30&min_match=0"
        client = TestClient(app)
        assert client.get(url).status_code == client.get(url).status_code == 200
        hidden.append("lever")
        assert client.get(url).status_code == 200
        saved.job_type = ["full_time"]
        saved.experience = ["student", "new_grad"]
        saved.min_pay, saved.pay_per = Decimal(45), "hour"
        assert client.get(url).status_code == 200
    finally:
        app.dependency_overrides.clear()
        home.KEPT.clear()
    assert scored == [([], []), (["lever"], []), (["lever"], ["full_time", "internship"])]
    assert filters[-1].levels == ["new_grad"]
    assert filters[-1].min_yearly_pay == 45 * 2080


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
    monkeypatch.setattr("app.routers.jobs.fetch_hidden_companies", AsyncMock(return_value=()))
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
        second = await session.scalar(
            text("INSERT INTO scraper_schedules (ats, token, company)"
                 " VALUES ('workday', 'acme', 'Acme') RETURNING id"))
        await session.execute(
            text("INSERT INTO job_sources (schedule_id, apply_url) VALUES (:s, :url)"),
            {"s": second, "url": jobs[0][0]},
        )
        await session.commit()

        async def sites(**filters):
            found = await fetch_listings(session, 10, JobFilters(**filters))
            assert len(found) == len({job.apply_url for job in found})
            return {job.apply_url: job.site for job in found}

        assert await sites() == dict(zip(
            [url for url, _ in jobs],
            ["successfactors", "paylocity", "company", "icims"],
            strict=True,
        ))
        assert set(await sites(sites=["simplify", "icims"])) == {jobs[1][0], jobs[3][0]}
        assert set(await sites(sites=["simplify"])) == {jobs[1][0]}
        assert set(await sites(hidden_sites=["boards"])) == {jobs[1][0]}


@pytest.mark.parametrize("raw", ["In-Office", "In Office", "On-site", "Hybrid", "In Person"])
def test_a_work_model_is_not_sent_as_a_place(raw):
    row = SimpleNamespace(**{column: None for column in (c.key for c in LISTING_COLUMNS)})
    row.id, row.title, row.company_name, row.apply_url, row.location_raw = 1, "t", "c", "u", raw
    listing = to_listing(row)
    assert listing.location is None
    assert listing.work_style == ("hybrid" if raw == "Hybrid" else "onsite")
