import uuid

import httpx
import pytest

from app.deps import get_current_account
from app.main import app
from app.schemas.auth import AuthenticatedAccount
from app.services.password_strength import TOO_EASY, is_strong
from tests.test_signup import BODY, FakeSupabase, _post


@pytest.mark.parametrize("password", [
    "password123", "Password1!", "P@ssw0rd2027", "qwertyuiop", "12345678", "iloveyou1",
    "Summer2027!", "aaaaaaaaaaaa", "abcd1234efgh", "hireloop2027", "HireLoop!2027",
    "JohnSmith99", "john.smith2027", "",
])
def test_common_and_easy_passwords_are_weak(password):
    assert not is_strong(password, "john.smith@example.com", "John Smith")


@pytest.mark.parametrize("password", [
    "correct horse battery staple", "purple-tiger-lamp", "MyDog$Barks2Loud", "E2e-kq82Vb0xLm3PzT7w",
    "Correct-horse-battery-9", "Demo-password-2027", "påskägg-kanin-moln", "x" * 5 + "kq8-Vb0!" * 20,
])
def test_long_or_random_passwords_are_strong(password):
    assert is_strong(password, "john.smith@example.com", "John Smith")


@pytest.mark.anyio
async def test_sign_up_refuses_a_common_password_before_making_the_account(monkeypatch):
    fake = FakeSupabase(taken=True)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)
    res = await _post({**BODY, "password": "password123"})
    assert res.status_code == 422
    assert res.json()["detail"] == TOO_EASY
    assert fake.created == []


async def _check(password: str) -> httpx.Response:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post("/auth/password-check", json={"password": password})


@pytest.mark.anyio
async def test_a_new_password_is_checked_for_the_signed_in_person(monkeypatch):
    account = AuthenticatedAccount(
        id=uuid.uuid4(), email="jsm@example.com", account_type="applicant", full_name="John Smith",
        onboarding_completed=True,
    )
    monkeypatch.setitem(app.dependency_overrides, get_current_account, lambda: account)
    refused = await _check("JohnSmith99")
    assert (refused.status_code, refused.json()["detail"]) == (422, TOO_EASY)
    assert (await _check("purple-tiger-lamp")).status_code == 204


@pytest.mark.anyio
async def test_the_password_check_needs_a_sign_in():
    assert (await _check("purple-tiger-lamp")).status_code == 401
