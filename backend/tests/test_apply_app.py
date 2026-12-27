"""
Application Info's answers (routers/apply_app.py) on the real-Postgres test
database: what fills from the applicant's own answers is listed, edited and
removed. test_app_sign_in.py and test_web_view_session.py test the sign-in.
"""

import datetime
import json
import uuid

import httpx
import pytest
from sqlalchemy import text

from app.deps import get_current_account
from app.main import app
from app.schemas.auth import AccountType, AuthenticatedAccount

pytestmark = pytest.mark.anyio

NOW = datetime.datetime(2026, 11, 13, 10, 0, 30, tzinfo=datetime.UTC)


def _account(account_type: AccountType = AccountType.APPLICANT) -> AuthenticatedAccount:
    return AuthenticatedAccount(id=uuid.uuid4(), email="sam@example.com", full_name="Sam Seeker",
                                account_type=account_type, onboarding_completed=True)


@pytest.fixture
async def student(database, monkeypatch):
    account = _account()
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": account.id})
        await session.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name, phone_number)"
                 " VALUES (:id, :email, :name, '631-555-0142')"),
            {"id": account.id, "email": account.email, "name": account.full_name},
        )
        await session.commit()
    app.dependency_overrides[get_current_account] = lambda: account
    monkeypatch.setattr("app.routers.apply_app._now", lambda: NOW)
    yield account
    app.dependency_overrides.pop(get_current_account, None)


def _api() -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://localhost:8000")


async def test_a_company_account_is_refused(database):
    app.dependency_overrides[get_current_account] = lambda: _account(AccountType.COMPANY)
    try:
        async with _api() as api:
            assert (await api.get("/apply-app/answered")).status_code == 403
            assert (await api.patch("/apply-app/profile", json={})).status_code == 403
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_a_file_path_or_an_unknown_field_is_refused(student):
    async with _api() as api:
        path = await api.patch("/apply-app/profile", json={"facts": {"files.resume_pdf": "/Users/x/r.pdf"}})
        unknown = await api.patch("/apply-app/profile", json={"story": []})
    assert (path.status_code, unknown.status_code) == (422, 422)


@pytest.mark.parametrize(("method", "path"), [
    ("GET", "/apply-app/usage"), ("GET", "/apply-app/profile"), ("POST", "/apply-app/profile/upload"),
    ("GET", "/apply-app/engine"), ("POST", "/apply-app/engine-key"), ("GET", "/apply-app/types"),
    ("POST", "/apply-app/ask"), ("POST", "/apply-app/prompt"), ("POST", "/apply-app/reports"),
    ("GET", "/admin/apply-reports"), ("POST", "/extension/rules/token"), ("GET", "/extension/rules"),
    ("GET", "/admin/rules-anomalies"),
])
async def test_the_old_desktop_app_routes_are_gone(student, method, path):
    async with _api() as api:
        assert (await api.request(method, path)).status_code in (404, 405)


async def test_application_info_lists_what_fills_from_the_apps_answers_and_removes_one(student, database):
    """The website shows and edits what HireLoop Auto Apply kept in fill_profile. Fault: a fact a HireLoop field holds was
    listed (editing it changes no form, since that field wins), a file's path was listed, or Remove left the answer
    or the fact (or the section it emptied) in place."""
    async with database() as session:
        await session.execute(text("UPDATE applicant_profiles SET fill_profile = :fill WHERE id = :id"), {
            "id": student.id,
            "fill": '{"answered_questions": {"Which shift?": "Nights", "Skipped?": ""},'
                    ' "identity": {"legal_first_name": "Old", "pronouns": "he/him"},'
                    ' "screeners": {"willing_to_travel": true}, "files": {"resume_pdf": "/Users/x/r.pdf"}}'})
        await session.commit()
    async with _api() as api:
        listed = (await api.get("/apply-app/answered")).json()
        removed = await api.patch("/apply-app/profile", json={"remove_answered": ["Which shift?"],
                                                               "remove_facts": ["screeners.willing_to_travel"]})
        after = (await api.get("/apply-app/answered")).json()

    assert listed["answered"] == [{"question": "Skipped?", "answer": ""},
                                  {"question": "Which shift?", "answer": "Nights"}]
    # HireLoop's own first name wins over "Old", so only the pronouns and the screener fill from fill_profile.
    assert listed["facts"] == [{"key": "identity.pronouns", "value": "he/him"},
                               {"key": "screeners.willing_to_travel", "value": True}]
    assert removed.status_code == 204, removed.text
    assert after == {"answered": [{"question": "Skipped?", "answer": ""}],
                     "facts": [{"key": "identity.pronouns", "value": "he/him"}]}
    async with database() as session:
        fill = await session.scalar(text("SELECT fill_profile FROM applicant_profiles WHERE id = :id"), {"id": student.id})
    assert "screeners" not in fill  # the section the Remove emptied goes with it


async def test_a_needs_you_fact_a_website_field_holds_is_saved_in_that_field(student):
    """A fact the app's Needs you saves goes where the website shows it. Fault: it stayed in fill_profile (Application
    Info's field showed nothing), a field the student answered was written over, or one typed answer took a field it
    isn't (a city in Address Line 1)."""
    async with _api() as api:
        saved = await api.patch("/apply-app/profile", json={"facts": {
            "logistics.willing_to_relocate_for_summer": True, "identity.pronouns": "she/her",
            "links.linkedin_url": "linkedin.com/in/sam", "identity.phone": "631-555-0199",
            "identity.home_address.city": "Boston", "screeners.made_up_fact": True}})
        answers = (await api.get(f"/applicants/{student.id}/autofill-answers")).json()
        profile = (await api.get(f"/applicants/{student.id}/profile")).json()
        listed = (await api.get("/apply-app/answered")).json()

    assert saved.status_code == 204, saved.text
    assert (answers["willing_to_relocate"], answers["pronouns"]) == ("yes", "she_her")
    assert answers["address_line1"] is None
    assert profile["linkedin_url"] == "https://linkedin.com/in/sam"  # as My Profile's own save keeps a link
    assert profile["phone_number"] == "631-555-0142"  # the student's own, never written over
    assert listed["facts"] == [{"key": "identity.home_address.city", "value": "Boston"},
                               {"key": "screeners.made_up_fact", "value": True}]


async def test_a_profile_over_the_answer_cap_can_still_remove_one(student, database):
    """Fault: the cap was counted before the Remove, so an imported profile over it could never shrink."""
    many = {f"Question {n}?": "Yes" for n in range(2_001)}
    async with database() as session:
        await session.execute(text("UPDATE applicant_profiles SET fill_profile = CAST(:fill AS jsonb) WHERE id = :id"),
                              {"id": student.id, "fill": json.dumps({"answered_questions": many})})
        await session.commit()
    async with _api() as api:
        removed = await api.patch("/apply-app/profile", json={"remove_answered": ["Question 0?"]})
    assert removed.status_code == 204, removed.text
