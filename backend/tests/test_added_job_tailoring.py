# ruff: noqa: F811
import uuid

import pytest
from sqlalchemy import text
from workit_scout.testing import ScriptedLLM

from app.main import app
from app.models.applications import Job_Application
from app.models.jobs import Job_Post
from app.services import keywords, postings
from app.services.models import get_small_llm
from tests import fake_models
from tests.test_keyword_match import reading
from tests.test_tailor import (  # noqa: F401
    DESCRIPTION,
    KEYWORDS,
    _sign_in,
    _words,
    built,
    reply,
    signed_in,
    student,
    use_model,
)
from tests.test_tracked_added_jobs import LOCKHEED, _add, _seed_student

THEIRS = "Build rockets in Fortran."


def test_an_added_jobs_keywords_are_kept_on_the_application_alone():
    posting = Job_Post(title="Typed by someone else", company_name="Other")
    mine = Job_Application(title="Backend Intern", company_name="Acme", description=DESCRIPTION)
    seen = postings.added_job(posting, mine)
    keywords.store(seen, [keywords.Keyword(**k) for k in KEYWORDS])

    assert (seen.title, seen.company_name, seen.description) == ("Backend Intern", "Acme", DESCRIPTION)
    assert mine.keywords == KEYWORDS and mine.keywords_hash == keywords.posting_text_hash("Backend Intern", DESCRIPTION)
    assert posting.keywords is None and posting.keywords_hash is None
    assert [k.model_dump() for k in keywords.cached(seen)] == KEYWORDS

    changed = Job_Application(title="Backend Intern", description=THEIRS, keywords=mine.keywords,
                              keywords_hash=mine.keywords_hash)
    assert keywords.cached(postings.added_job(posting, changed)) is None


async def _shared_job(student, database) -> tuple[str, uuid.UUID]:
    first = await _seed_student(database)
    _sign_in(first)
    a = await student.client.post("/jobs/added-by-link", json=_add(
        LOCKHEED, company="Other Co", title="Rocket Intern", description=THEIRS))
    assert a.status_code == 200, a.text
    _sign_in(student.id)
    b = await student.client.post("/jobs/added-by-link", json=_add(
        LOCKHEED, company="Acme", title="Backend Intern", description=DESCRIPTION))
    assert b.json()["job_id"] == a.json()["job_id"]
    return a.json()["job_id"], first


async def _kept(database, table: str, where: str, values: dict):
    async with database() as session:
        return (await session.execute(text(f"SELECT keywords FROM {table} WHERE {where}"), values)).scalar_one()


@pytest.mark.anyio
async def test_a_run_reads_the_students_own_added_job(student, database):
    job, first = await _shared_job(student, database)
    small = ScriptedLLM(reading(KEYWORDS))
    fake_models.use(ScriptedLLM(reply()))
    app.dependency_overrides[get_small_llm] = lambda: small
    try:
        match = await student.match(job)
        assert match.status_code == 200, match.text
        assert {*_words(match.json()["matched"]), *_words(match.json()["missing"])} == {k["keyword"] for k in KEYWORDS}
        assert match.json()["weak_match"] is False
        run = await student.tailor(job)
        assert run.status_code == 200, run.text
    finally:
        fake_models.clear()

    asked = str(small.prompts)
    assert "Kubernetes preferred" in asked and "Fortran" not in asked and "Rocket" not in asked
    assert len(small.prompts) == 1
    resume = run.json()["resume"]
    assert "Acme Backend Intern" in resume["name"]
    assert await _kept(database, "job_postings", "id = :j", {"j": job}) is None
    own = "applicant_id = :a AND job_id = :j"
    assert await _kept(database, "job_applications", own, {"a": student.id, "j": job}) == KEYWORDS
    assert await _kept(database, "job_applications", own, {"a": first, "j": job}) is None

    card = next(r for r in await student.resumes() if r["id"] == resume["id"])
    assert (card["posting_title"], card["posting_company"]) == ("Backend Intern", "Acme")
    assert card["posting_closed"] is False


@pytest.mark.anyio
async def test_the_score_reads_the_students_own_added_job(student, database):
    job, _ = await _shared_job(student, database)
    res = await student.post("/ats-score", {"job_posting_id": job, "built_resume_id": student.base})
    assert res.status_code == 200, res.text
    assert res.json()["job_title"] == "Backend Intern"
    assert "Kubernetes" in {k["keyword"] for k in res.json()["keywords"]}
    assert "Fortran" not in res.text


@pytest.mark.anyio
async def test_opening_an_added_jobs_form_moves_it_to_in_progress(student, database):
    job, first = await _shared_job(student, database)
    started = await student.client.post(f"/jobs/{job}/started")
    assert started.status_code == 200 and started.json()["stage"] == "in_progress"
    async with database() as session:
        await session.execute(text("DELETE FROM job_applications WHERE applicant_id = :a"), {"a": first})
        await session.commit()
    _sign_in(first)
    assert (await student.client.post(f"/jobs/{job}/started")).status_code == 404


@pytest.mark.anyio
async def test_another_students_added_job_is_not_found(student, database):
    job, _ = await _shared_job(student, database)
    async with database() as session:
        await session.execute(
            text("DELETE FROM job_applications WHERE applicant_id = :a"), {"a": student.id})
        await session.commit()
    assert (await student.match(job)).status_code == 404
    score = await student.post("/ats-score", {"job_posting_id": job, "built_resume_id": student.base})
    assert score.status_code == 404


@pytest.mark.anyio
async def test_a_tailored_resume_whose_added_job_was_removed_names_no_one_elses(student, database):
    job, _ = await _shared_job(student, database)
    async with database() as session:
        await session.execute(
            text("UPDATE built_resumes SET job_posting_id = :j WHERE id = :r"), {"j": job, "r": student.base})
        await session.execute(
            text("DELETE FROM job_applications WHERE applicant_id = :a"), {"a": student.id})
        await session.commit()
    card = next(r for r in await student.resumes() if r["id"] == student.base)
    assert (card["posting_title"], card["posting_company"], card["posting_closed"]) == (None, None, True)
    match = await student.client.get(f"{student.me}/built-resumes/{student.base}/keyword-match")
    assert match.status_code == 404
