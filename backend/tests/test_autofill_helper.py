"""
The browser form helper's routes that read the database (routers/autofill.py):
GET /autofill/me and POST /autofill/draft, against real Postgres
(backend/CLAUDE.md, "Tests against real Postgres"; skipped without one),
with ScriptedLLM standing in for the model.
"""

import datetime
import json
import uuid

import httpx
import pytest
from sqlalchemy import text
from workit_scout.testing import ScriptedLLM

from app.config import get_settings
from app.deps import get_current_account
from app.main import app
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services.autofill import split_missing
from tests import fake_models

pytestmark = pytest.mark.anyio


async def _seed(database, applicant_id: uuid.UUID) -> None:
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        await session.execute(
            text(
                "INSERT INTO applicant_profiles (id, email, full_name, phone_number, linkedin_url, headline)"
                " VALUES (:id, :email, 'Sam Seeker', '631-555-0100', 'https://linkedin.com/in/sam', 'Backend developer')"
            ),
            {"id": applicant_id, "email": f"sam{applicant_id.hex[:6]}@example.com"},
        )
        await session.commit()


def _account(applicant_id: uuid.UUID, kind: AccountType = AccountType.APPLICANT) -> AuthenticatedAccount:
    return AuthenticatedAccount(
        id=applicant_id, email="sam@example.com", full_name="Sam Seeker",
        account_type=kind, onboarding_completed=True,
    )


@pytest.fixture
async def student(database):
    applicant_id = uuid.uuid4()
    await _seed(database, applicant_id)
    app.dependency_overrides[get_current_account] = lambda: _account(applicant_id)
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            client.applicant_id = applicant_id
            client.database = database
            yield client
    finally:
        app.dependency_overrides.pop(get_current_account, None)


@pytest.fixture
def use_model():
    def install(*scripts) -> ScriptedLLM:
        fake = ScriptedLLM(*scripts)
        fake_models.use(fake)
        return fake

    yield install
    fake_models.clear()


async def _add_entry(client, body: dict) -> None:
    res = await client.post(f"/applicants/{client.applicant_id}/bank/entries", json=body)
    assert res.status_code == 201, res.text


async def test_me_bundles_profile_answers_bank_and_no_resume(student):
    await _add_entry(student, {
        "section": "experience", "title": "Software Intern", "organization": "Acme",
        "start_month": "2025-06", "end_kind": "present", "bullets": ["Built a billing service"],
    })
    patched = await student.patch(
        f"/applicants/{student.applicant_id}/autofill-answers", json={"needs_sponsorship": "no"}
    )
    assert patched.status_code == 200, patched.text

    res = await student.get("/autofill/me")

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["applicant_id"] == str(student.applicant_id)
    assert body["profile"]["first_name"] == "Sam"
    assert body["profile"]["last_name"] == "Seeker"
    assert body["profile"]["phone_number"] == "631-555-0100"
    assert (body["profile"]["phone_country"], body["profile"]["work_location"]) == (None, None)
    assert body["answers"]["needs_sponsorship"] == "no"
    assert body["answers"]["gender"] is None
    assert [e["title"] for e in body["bank"]["entries"]] == ["Software Intern"]
    assert body["resume"] is None
    assert body["web_url"] == get_settings().web_url


async def test_me_names_the_companies_already_applied_to(student):
    sent, saved = uuid.uuid4(), uuid.uuid4()
    async with student.database() as session:
        for job, company in ((sent, "Acme"), (saved, "Globex")):
            await session.execute(
                text(
                    "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                    " VALUES (:id, 'Engineer', 'published', :company, :url, 'student')"
                ),
                {"id": job, "company": company, "url": f"https://example.com/{job}"},
            )
            await session.execute(
                text("INSERT INTO job_applications (applicant_id, job_id, stage) VALUES (:me, :job, :stage)"),
                {"me": student.applicant_id, "job": job, "stage": "applied" if job == sent else "saved"},
            )
        await session.commit()

    assert (await student.get("/autofill/me")).json()["applied_companies"] == ["Acme"]


async def test_me_gives_the_saved_phone_country_and_work_location(student):
    patched = await student.patch(
        f"/applicants/{student.applicant_id}/profile",
        json={"phone_country": "+44", "work_location": "London, United Kingdom"},
    )
    assert patched.status_code == 200, patched.text

    profile = (await student.get("/autofill/me")).json()["profile"]

    assert (profile["phone_country"], profile["work_location"]) == ("+44", "London, United Kingdom")


async def test_me_picks_the_default_upload_over_a_newer_one(student):
    older, newer = uuid.uuid4(), uuid.uuid4()
    async with student.database() as session:
        for rid, name, when in ((older, "main.pdf", datetime.datetime(2026, 1, 1, tzinfo=datetime.UTC)), (newer, "other.pdf", datetime.datetime(2026, 2, 1, tzinfo=datetime.UTC))):
            await session.execute(
                text(
                    "INSERT INTO resumes (id, applicant_id, original_filename, storage_path, created_at)"
                    " VALUES (:id, :a, :n, :p, :w)"
                ),
                {"id": rid, "a": student.applicant_id, "n": name, "p": f"{student.applicant_id}/{name}", "w": when},
            )
        await session.execute(
            text("UPDATE applicant_profiles SET default_resume_id = :r WHERE id = :a"),
            {"r": older, "a": student.applicant_id},
        )
        await session.commit()

    body = (await student.get("/autofill/me")).json()

    assert body["resume"] == {"id": str(older), "kind": "uploaded", "filename": "main.pdf", "is_default": True}


async def test_a_company_account_is_refused(student):
    app.dependency_overrides[get_current_account] = lambda: _account(student.applicant_id, AccountType.COMPANY)
    assert (await student.get("/autofill/me")).status_code == 403
    assert (await student.post("/autofill/draft", json={"question": "Why us?"})).status_code == 403


async def test_a_draft_comes_from_the_bank_without_identity_and_counts_one_use(student, use_model):
    await _add_entry(student, {
        "section": "experience", "title": "Software Intern", "organization": "Acme",
        "bullets": ["Built a billing service in Python"],
    })
    fake = use_model([json.dumps({"answer": "At Acme I built a billing service in Python.", "missing": []})])

    res = await student.post("/autofill/draft", json={
        "question": "Why are you a good fit? Sam Seeker, 631-555-0100",
        "page_text": "Initech is hiring a backend intern.",
        "company": "Initech", "title": "Backend Intern",
    })

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["answer"] == "At Acme I built a billing service in Python."
    assert body["missing"] == []
    assert body["placeholders"] == []
    assert body["uses_left"] == get_settings().ai_autofill_cap - 1
    sent = "\n".join(m["content"] for m in fake.prompts[0])
    assert "Built a billing service in Python" in sent
    assert "Initech is hiring a backend intern." in sent
    assert "Sam" not in sent and "631-555-0100" not in sent


@pytest.mark.parametrize("tail", ["\n\nmissing: Why this company", "\n**Missing:** Why this company", "\n\nMissing facts:\n- Why this company"])
async def test_a_missing_line_a_model_writes_in_the_answer_never_reaches_the_form(student, use_model, tail):
    use_model([json.dumps({"answer": "I built a billing service." + tail, "missing": []})])
    body = (await student.post("/autofill/draft", json={"question": "Why us?"})).json()
    assert body["answer"] == "I built a billing service."
    assert body["missing"] == ["Why this company"]


def test_a_sentence_that_says_missing_stays_in_the_answer():
    answer = "I found what was missing: tests.\n\nMissing data was the hard part."
    assert split_missing(answer) == (answer, [])


async def test_missing_facts_and_placeholders_come_back_for_review(student, use_model):
    use_model([json.dumps({"answer": "I am [name].", "missing": ["Why this company"]})])
    body = (await student.post("/autofill/draft", json={"question": "Tell us about yourself"})).json()
    assert body["missing"] == ["Why this company"]
    assert body["placeholders"] == ["[name]"]


async def test_no_draft_past_the_daily_cap(student, use_model, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_autofill_cap", 0)
    use_model([json.dumps({"answer": "x", "missing": []})])
    res = await student.post("/autofill/draft", json={"question": "Why us?"})
    assert res.status_code == 429


async def test_a_model_failure_is_a_503_and_counts_nothing(student):
    # conftest's default model is unreachable
    res = await student.post("/autofill/draft", json={"question": "Why us?"})
    assert res.status_code == 503
    again = await student.post("/autofill/draft", json={"question": "Why us?"})
    assert again.status_code == 503


async def test_ai_status_says_which_model_can_write_answers(student, monkeypatch):
    import app.routers.autofill as router

    async def ready() -> bool:
        return True

    async def down() -> bool:
        return False

    monkeypatch.setattr(router, "large_ready", down)
    body = (await student.get("/autofill/ai")).json()
    assert body == {
        "writer": "local", "local": False, "claude": False, "drafts_left": get_settings().ai_autofill_cap,
        "api_key": None, "hosted": False,
    }

    monkeypatch.setattr(router, "large_ready", ready)
    assert (await student.post("/autofill/claude/token")).status_code == 200
    res = await student.patch(f"/applicants/{student.applicant_id}/ai", json={"writer": "claude"})
    assert res.status_code == 204, res.text
    body = (await student.get("/autofill/ai")).json()
    assert body == {
        "writer": "claude", "local": True, "claude": True, "drafts_left": get_settings().ai_autofill_cap,
        "api_key": None, "hosted": False,
    }


async def test_ai_status_counts_no_use_and_shows_none_left_past_the_cap(student, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_autofill_cap", 0)
    assert (await student.get("/autofill/ai")).json()["drafts_left"] == 0
    app.dependency_overrides[get_current_account] = lambda: _account(student.applicant_id, AccountType.COMPANY)
    assert (await student.get("/autofill/ai")).status_code == 403


ANTHROPIC_KEY = "sk-ant-api03-" + "a" * 40 + "WXYZ"


async def _save_key(student, monkeypatch) -> None:
    import base64
    import os

    from app.services import ai_keys

    async def check(provider, key):
        return None

    monkeypatch.setattr(get_settings(), "site_accounts_key", base64.b64encode(os.urandom(32)).decode())
    monkeypatch.setattr(ai_keys, "check", check)
    res = await student.put(f"/applicants/{student.applicant_id}/ai/key", json={"provider": "anthropic", "key": ANTHROPIC_KEY})
    assert res.status_code == 200, res.text


async def test_a_saved_api_key_drafts_without_using_the_daily_cap(student, use_model, monkeypatch):
    from app.services import ai_keys

    await _save_key(student, monkeypatch)
    monkeypatch.setattr(get_settings(), "ai_autofill_cap", 0)
    stack = use_model([json.dumps({"answer": "never asked", "missing": []})])
    asked: list[tuple[str, str]] = []
    fake = ScriptedLLM([json.dumps({"answer": "I built a billing service.", "missing": []})])

    def drafter(provider, key):
        asked.append((provider, key))
        return fake

    monkeypatch.setattr(ai_keys, "drafter", drafter)
    res = await student.post("/autofill/draft", json={"question": "Why us? Sam Seeker"})
    assert res.status_code == 200, res.text
    assert res.json()["answer"] == "I built a billing service."
    assert asked == [("anthropic", ANTHROPIC_KEY)]
    assert stack.prompts == []
    assert "Sam" not in "\n".join(m["content"] for m in fake.prompts[0])
    status = (await student.get("/autofill/ai")).json()
    assert status["api_key"] == "anthropic" and status["drafts_left"] == 0


async def test_the_live_site_drafts_only_on_the_applicants_own_key(student, use_model, monkeypatch):
    import app.routers.autofill as router

    async def ready() -> bool:
        return True

    monkeypatch.setattr(router, "large_ready", ready)
    monkeypatch.setattr(get_settings(), "hireloop_hosted", True)
    stack = use_model([json.dumps({"answer": "never asked", "missing": []})])
    res = await student.post("/autofill/draft", json={"question": "Why us?"})
    assert res.status_code == 409
    assert stack.prompts == []
    status = (await student.get("/autofill/ai")).json()
    assert status["hosted"] is True and status["local"] is False
