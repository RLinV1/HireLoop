import re
import uuid

import httpx
import pytest

from app import deps
from app.main import app
from app.queries.jobs import kept_options
from app.queries.jobs.filters import JobFilters, matching
from app.queries.jobs.listings import fetch_listings
from app.routers.jobs import preferred_filters
from app.services.ai_training import BUILDERS, COMPANIES, GIGS, TASKS
from tests.test_company_follows import _add, _applicant, _job


def _hidden(title: str, company: str) -> bool:
    def says(pattern: str) -> bool:
        return re.search(pattern, title, re.IGNORECASE) is not None

    return company.lower() in COMPANIES or says(GIGS) or (says(TASKS) and not says(BUILDERS))


GIG_JOBS = [
    ("Gujarati Speaker", "Prolific"),
    ("Survey Participant", "Prolific"),
    ("AI Trainer - Bosnian", "Any"),
    ("Software Engineer - Freelance AI Trainer Project", "Any"),
    ("Generalist AI Trainer - Visual Evaluator", "Weekday AI"),
    ("Data Annotator - AI Training", "NoGigiddy"),
    ("Accountants - AI Training - Austin, US", "Invisible Technologies"),
    ("Korean Fluent Speakers - AI Training", "Any"),
    ("AI Training Data Contributor (College Students) - Remote", "Recruitment Room - Global"),
    ("AI Data Quality Rater", "RWS"),
    ("English Android Rater - United States (Remote)", "Kuikco"),
    ("Search Engine Evaluator - Chinese Simplified", "RWS"),
    ("AI Tutor – Math", "SpaceX"),
    ("AI Evaluator – Musicians, Singers & Music Students, Intern", "Volga Partners"),
    ("Generative AI Associate -  Flexible Hours", "Innodata Inc."),
    ("Generative AI Associate Japanese Speaking", "Innodata"),
    ("AI Training Specialist - Flexible Hours", "Innodata Inc."),
]

REAL_JOBS = [
    ("AI Model Training and Deployment Developer New Grad", "Flexspring"),
    ("AI Inference & Training Framework Engineer Intern", "NeuroSpark"),
    ("Software Engineer - AI Training", "Any"),
    ("Machine Learning Engineer, AI Training Infrastructure", "Any"),
    ("Product Manager, AI Tutor", "Any"),
    ("Engineer Intern - AI Evaluation", "Huawei"),
    ("AI Engineer - Flexible Hours", "Any"),
    ("2026 AI Enablement Trainer", "Bitovi"),
    ("Client Delivery Associate - AI Training Pod", "NewtonX"),
    ("Annotation Project Coordinator", "University of Chicago"),
    ("Data Annotator 1", "Torc Robotics"),
    ("Data Annotation Specialist - Computer Vision", "Bobyard"),
    ("Data Collection Operator - Optimus", "Tesla"),
    ("Retail Data Collector", "SAS Retail Services"),
    ("HERS Rater", "DiLandro Andrews"),
    ("Delivery Driver - Flexible Hours", "Domino's"),
    ("Enterprise AI Associate", "Mercor"),
    ("Thai Tutor", "Any"),
    ("Scientist", "Prolific Machines"),
]


@pytest.mark.parametrize(("title", "company"), GIG_JOBS)
def test_ai_training_gigs_are_told_from_their_title_or_company(title, company):
    assert _hidden(title, company)


@pytest.mark.parametrize(("title", "company"), REAL_JOBS)
def test_real_jobs_with_similar_titles_stay(title, company):
    assert not _hidden(title, company)


def test_only_a_list_that_asks_hides_them():
    assert matching(JobFilters()) == []
    assert len(matching(JobFilters(hide_ai_training=True))) == 1


@pytest.mark.anyio
async def test_gigs_are_off_every_list_until_the_filter_shows_them(database):
    applicant_id = await _applicant(database)
    gig, study, nameless, real = (
        _job("AI Trainer - Bosnian"),
        _job("Gujarati Speaker", company="Prolific"),
        _job("Cook", company=None),
        _job("Software Engineer - AI Training"),
    )
    await _add(database, gig, study, nameless, real)
    kept_options.forget()
    app.dependency_overrides[deps.get_signed_in_applicant_id] = lambda: applicant_id

    async def titles(client, **params):
        return {job["title"] for job in (await client.get("/jobs", params=params)).json()}

    shown = {"Cook", "Software Engineer - AI Training"}
    every = shown | {"AI Trainer - Bosnian", "Gujarati Speaker"}
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
            assert await titles(client) == shown
            assert (await client.get("/jobs/count")).json()["jobs"] == 2
            assert await titles(client, ai_training="true") == every
            assert (await client.get("/jobs/count", params={"ai_training": "true"})).json()["jobs"] == 4
            assert await titles(client, company="prolific") == {"Gujarati Speaker"}, "its own page lists them"
            assert (await client.get(f"/jobs/{gig.id}")).status_code == 200
        async with database() as session:
            digest = await preferred_filters(session, applicant_id)
            assert {job.title for job in await fetch_listings(session, 50, digest)} == shown
            kept = await fetch_listings(session, 50, JobFilters(job_ids=[uuid.UUID(str(gig.id))]))
            assert [job.title for job in kept] == ["AI Trainer - Bosnian"]
    finally:
        app.dependency_overrides.clear()
