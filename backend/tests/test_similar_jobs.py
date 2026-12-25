import uuid
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy import text

from app.deps import get_signed_in_applicant_id
from app.main import app
from app.models.hidden_companies import Hidden_Company
from app.models.preferences import Applicant_Preferences
from app.queries.jobs import kept_options, similar
from tests.test_saved_jobs import _seed_applicant

pytestmark = pytest.mark.anyio


def _row(title="Data Engineer", company="Globex", closeness=0.9, job_type=None):
    return SimpleNamespace(
        title=title, company_name=company, closeness=closeness, job_type=job_type, company_domain=None
    )


SOURCE = _row(title="Backend Engineer", company="Acme")


def _titles(rows):
    return [(row.company_name, row.title) for row in similar.pick_similar(SOURCE, rows)]


def test_nearest_first_and_at_most_four():
    rows = [_row(company=f"C{n}", closeness=0.8 + n / 100) for n in range(6)]

    assert [company for company, _ in _titles(rows)] == ["C5", "C4", "C3", "C2"]


def test_copies_of_the_job_and_of_each_other_are_left_out():
    rows = [
        _row("Backend Engineer (Remote)", "Acme, Inc.", 0.99),
        _row("Data Engineer", "Globex", 0.95),
        _row("Data Engineer", "Globex LLC", 0.94),
        _row("Backend Engineer", "Globex", 0.93),
    ]

    assert _titles(rows) == [("Globex", "Data Engineer"), ("Globex", "Backend Engineer")]


def test_at_most_two_from_one_company():
    rows = [
        _row("Data Engineer", "Globex", 0.99),
        _row("Web Engineer", "Globex", 0.98),
        _row("ML Engineer", "Globex Inc", 0.97),
        _row("Data Engineer", "Initech", 0.96),
    ]

    assert _titles(rows) == [("Globex", "Data Engineer"), ("Globex", "Web Engineer"), ("Initech", "Data Engineer")]


async def _seed(database, company: str, title="Backend Software Engineer", *, days=1, role="software_engineer",
                job_type=None, status="published", source=None) -> str:
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (title, company_name, apply_url, status, experience_level,"
                " job_type, posted_at, source) VALUES (:title, :company, :url, :status, 'new_grad',"
                " CAST(:job_type AS job_type), now() - make_interval(days => :days), :source) RETURNING id"
            ),
            {"title": title, "company": company, "url": f"https://jobs.example/{uuid.uuid4().hex}",
             "status": status, "days": days, "source": source, "job_type": job_type},
        )
        if role:
            await session.execute(
                text("INSERT INTO job_role_tags (job_id, role_slug) VALUES (:job, :role)"), {"job": job, "role": role})
        await session.commit()
    return str(job)


async def _get(job: str) -> list[dict]:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(f"/jobs/{job}/similar")
    assert res.status_code == 200, res.text
    return res.json()


async def test_a_visitor_gets_the_close_listed_jobs_nearest_first(database):
    job = await _seed(database, "Acme")
    second = await _seed(database, "Globex", "Software Engineer, Backend Platform")
    first = await _seed(database, "Initech", "Backend Software Engineer II")
    await _seed(database, "Unrelated", "Registered Nurse", role="nurse")
    await _seed(database, "Old", days=30)
    await _seed(database, "Closed", status="closed")

    found = await _get(job)

    assert [j["id"] for j in found] == [first, second]
    assert "description" not in found[0]


async def test_a_title_alone_is_enough_without_a_role(database):
    job = await _seed(database, "Acme", "Auto Glass Technician", role=None)
    close = await _seed(database, "Globex", "Auto Glass Technician Trainee", role=None)
    await _seed(database, "Initech", "Dental Technician", role=None)

    assert [j["id"] for j in await _get(job)] == [close]


async def test_words_that_only_say_who_a_job_is_for_match_nothing(database):
    job = await _seed(database, "Acme", "Summer 2027 Intern", role=None)
    await _seed(database, "Globex", "Summer 2027 Intern", role=None)
    await _seed(database, "Initech", "Marketing Intern - Summer 2027", role="marketing_specialist")

    assert await _get(job) == []


async def test_a_program_manager_is_not_any_manager(database):
    job = await _seed(database, "Acme", "Program Manager Intern", role=None)
    close = await _seed(database, "Globex", "Program Manager", role=None)
    await _seed(database, "Initech", "Manager Trainee", role=None)

    assert [j["id"] for j in await _get(job)] == [close]


async def test_the_same_kind_of_job_comes_first(database):
    job = await _seed(database, "Acme", "Data Analyst Intern", role="data_analyst", job_type="internship")
    full_time = await _seed(database, "Globex", "Data Analyst", role="data_analyst", job_type="full_time")
    internship = await _seed(database, "Initech", "Data Analyst Intern", role="data_analyst", job_type="internship",
                             days=3)

    assert [j["id"] for j in await _get(job)] == [internship, full_time]


async def test_copies_in_many_places_do_not_use_up_the_rows_read(database, monkeypatch):
    monkeypatch.setattr(similar, "NEAREST", 3)
    job = await _seed(database, "Acme")
    for _ in range(4):
        await _seed(database, "Acme")
    other = await _seed(database, "Globex")

    assert [j["id"] for j in await _get(job)] == [other]


async def test_nothing_for_no_such_job(database):
    await _seed(database, "Globex")

    assert await _get(str(uuid.uuid4())) == []


async def test_a_hidden_companys_jobs_leave_only_its_owners_list(database, monkeypatch):
    me = uuid.uuid4()
    await _seed_applicant(database, me)
    job = await _seed(database, "Acme")
    refused = await _seed(database, "Refused")
    other = await _seed(database, "Other")
    kept_options.forget()
    async with database() as session:
        session.add(Hidden_Company(applicant_id=me, company_key="refused", name="Refused"))
        await session.commit()

    monkeypatch.setitem(app.dependency_overrides, get_signed_in_applicant_id, lambda: me)
    assert [j["id"] for j in await _get(job)] == [other]

    monkeypatch.delitem(app.dependency_overrides, get_signed_in_applicant_id)
    assert {j["id"] for j in await _get(job)} == {refused, other}


async def test_saved_applied_and_hidden_jobs_leave_only_their_owners_list(database, monkeypatch):
    me = uuid.uuid4()
    await _seed_applicant(database, me)
    job = await _seed(database, "Acme")
    saved = await _seed(database, "Saved")
    applied = await _seed(database, "Applied")
    hidden = await _seed(database, "Hidden", source="simplify")
    other = await _seed(database, "Other")
    async with database() as session:
        session.add(Applicant_Preferences(applicant_id=me, hidden_job_sites=["simplify"]))
        for posting, stage in ((saved, "saved"), (applied, "applied")):
            await session.execute(
                text(
                    "INSERT INTO job_applications (applicant_id, job_id, stage, applied_at)"
                    " VALUES (:a, :j, CAST(:s AS application_stage),"
                    " CASE WHEN :applied THEN now() END)"
                ),
                {"a": me, "j": posting, "s": stage, "applied": stage == "applied"},
            )
        await session.commit()

    monkeypatch.setitem(app.dependency_overrides, get_signed_in_applicant_id, lambda: me)
    assert [j["id"] for j in await _get(job)] == [other]

    monkeypatch.delitem(app.dependency_overrides, get_signed_in_applicant_id)
    assert {j["id"] for j in await _get(job)} == {saved, applied, hidden, other}
