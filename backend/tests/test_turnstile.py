import httpx
import pytest
from fastapi import HTTPException

from app.config import get_settings
from app.services import turnstile

pytestmark = pytest.mark.anyio

PASSED = {"success": True, "action": "signup", "hostname": "jobs.example.com"}


@pytest.fixture
def cloudflare(monkeypatch):
    sent = []
    reply = dict(PASSED)
    real = httpx.AsyncClient

    def answer(request):
        sent.append(request)
        return httpx.Response(200, json=reply)

    monkeypatch.setattr(get_settings(), "turnstile_secret_key", "a-test-secret")
    monkeypatch.setattr(get_settings(), "web_url", "https://jobs.example.com")
    monkeypatch.setattr(
        turnstile.httpx, "AsyncClient", lambda **options: real(transport=httpx.MockTransport(answer), **options)
    )
    return reply, sent


async def test_a_token_from_this_form_on_this_site_passes(cloudflare):
    await turnstile.verify_turnstile("token", "signup")
    assert len(cloudflare[1]) == 1


@pytest.mark.parametrize("change", [
    {"success": False},
    {"action": "waitlist"},
    {"action": None},
    {"hostname": "localhost"},
    {"hostname": None},
])
async def test_any_other_token_is_refused(cloudflare, change):
    cloudflare[0].update(change)
    with pytest.raises(HTTPException) as refused:
        await turnstile.verify_turnstile("token", "signup")
    assert refused.value.status_code == 400


@pytest.mark.parametrize("token", [None, "", "x" * 2049], ids=["none", "empty", "huge"])
async def test_a_missing_or_huge_token_never_reaches_cloudflare(cloudflare, token):
    with pytest.raises(HTTPException) as refused:
        await turnstile.verify_turnstile(token, "signup")
    assert refused.value.status_code == 400
    assert cloudflare[1] == []


async def test_no_secret_means_no_check(cloudflare, monkeypatch):
    monkeypatch.setattr(get_settings(), "turnstile_secret_key", "")
    await turnstile.verify_turnstile(None, "signup")
    assert cloudflare[1] == []
