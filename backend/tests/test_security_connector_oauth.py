"""
The connector's OAuth sign-in, from an attacker's side (docs/security-audit.md,
"MCP connector OAuth"). tests/test_connector.py covers which redirect URIs
register; these check the rest of the code's path: PKCE (a stolen code is
useless without its verifier), one use per code, the redirect URI bound to
the code, and `_allowed_redirect` on look-alike addresses.

The redirect checks need no database. The /token checks run against this
run's throwaway Postgres, like tests/test_connector.py, and skip without one.
"""

from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse

import pytest

from app.connector import oauth
from tests import test_connector
from tests.test_connector import REDIRECT, _api, _signed_in_as

pytestmark = pytest.mark.anyio

# test_connector's fixtures: the API running, and a student.
running = test_connector.running
applicant = test_connector.applicant

# RFC 7636, appendix B: this verifier's S256 challenge.
VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"


def _loopback(on: bool):
    return lambda: SimpleNamespace(connector_loopback_redirects=on)


@pytest.mark.parametrize(
    "uri",
    [
        "https://claude.ai/api/mcp/auth_callback/",
        "https://claude.ai/api/mcp/auth_callback?next=https://evil.example",
        "https://claude.ai/api/mcp/auth_callback#x",
        "https://claude.ai.evil.example/api/mcp/auth_callback",
        "https://evil.example/https://claude.ai/api/mcp/auth_callback",
        "https://claude.ai@evil.example/api/mcp/auth_callback",
        "http://claude.ai/api/mcp/auth_callback",
        "HTTPS://CLAUDE.AI/api/mcp/auth_callback",
        "https://claude.ai:8443/api/mcp/auth_callback",
        "javascript:alert(1)//https://claude.ai/api/mcp/auth_callback",
    ],
)
def test_a_look_alike_of_claudes_callback_is_refused(uri, monkeypatch):
    monkeypatch.setattr(oauth, "get_settings", _loopback(True))
    assert not oauth._allowed_redirect(uri)


def test_claudes_own_callbacks_are_allowed(monkeypatch):
    monkeypatch.setattr(oauth, "get_settings", _loopback(False))
    assert all(oauth._allowed_redirect(uri) for uri in oauth.CLAUDE_CALLBACKS)


@pytest.mark.parametrize(
    "uri",
    [
        "https://chatgpt.com/connector_platform_oauth_redirect",
        "https://chatgpt.com/connector/oauth/abc123",
        "https://chatgpt.com/connector/oauth/A-b_9",
    ],
)
def test_chatgpts_own_callbacks_are_allowed(uri, monkeypatch):
    monkeypatch.setattr(oauth, "get_settings", _loopback(False))
    assert oauth._allowed_redirect(uri)


@pytest.mark.parametrize(
    "uri",
    [
        "https://chatgpt.com/connector_platform_oauth_redirect/",
        "https://chatgpt.com/connector_platform_oauth_redirect?next=https://evil.example",
        "https://chatgpt.com/connector/oauth/",
        "https://chatgpt.com/connector/oauth/abc/../../evil",
        "https://chatgpt.com/connector/oauth/abc/def",
        "https://chatgpt.com/connector/oauth/abc?next=https://evil.example",
        "https://chatgpt.com/connector/oauth/abc#x",
        "https://chatgpt.com/connector/oauth/a%2F..%2Fevil",
        "https://chatgpt.com.evil.example/connector/oauth/abc",
        "https://chatgpt.com@evil.example/connector/oauth/abc",
        "https://chatgpt.com:8443/connector/oauth/abc",
        "http://chatgpt.com/connector/oauth/abc",
        "https://evil.chatgpt.com/connector/oauth/abc",
        "https://chat.openai.com/connector/oauth/abc",
        "https://chatgpt.com/connector/oauth/" + "a" * 129,
    ],
)
def test_a_look_alike_of_chatgpts_callback_is_refused(uri, monkeypatch):
    monkeypatch.setattr(oauth, "get_settings", _loopback(True))
    assert not oauth._allowed_redirect(uri)


@pytest.mark.parametrize(
    "uri",
    [
        "http://localhost:3118/callback",
        "http://127.0.0.1:50000/callback",
    ],
)
def test_a_loopback_redirect_needs_the_setting(uri, monkeypatch):
    monkeypatch.setattr(oauth, "get_settings", _loopback(False))
    assert not oauth._allowed_redirect(uri)
    monkeypatch.setattr(oauth, "get_settings", _loopback(True))
    assert oauth._allowed_redirect(uri)


@pytest.mark.parametrize(
    "uri",
    [
        "http://localhost.evil.example/callback",
        "http://127.0.0.1.nip.io/callback",
        "http://localhost:3118/callback/../admin",
        "http://localhost:3118/other",
        "https://localhost:3118/elsewhere",
        "http://evil.example@localhost:3118/elsewhere",
        "http://10.0.0.5:3118/callback",
        "http://0.0.0.0:3118/callback",
    ],
)
def test_the_loopback_setting_allows_only_this_computers_callback(uri, monkeypatch):
    monkeypatch.setattr(oauth, "get_settings", _loopback(True))
    assert not oauth._allowed_redirect(uri)


async def _approved_code(api, applicant_id, *, challenge=CHALLENGE, method="S256") -> tuple[dict, str]:
    """Registers a client, sends the student through /authorize and the
    consent page's Allow; answers the client and its code."""
    meta = (await api.post("/register", json={
        "client_name": "Claude", "redirect_uris": [REDIRECT], "token_endpoint_auth_method": "client_secret_post",
    })).json()
    res = await api.get("/authorize", params={
        "client_id": meta["client_id"], "redirect_uri": REDIRECT, "response_type": "code", "state": "s1",
        "code_challenge": challenge, "code_challenge_method": method,
    })
    assert res.status_code == 302, res.text
    request = parse_qs(urlparse(res.headers["location"]).query)["request"][0]
    _signed_in_as(applicant_id)
    approved = await api.post(f"/connector/requests/{request}/approve")
    assert approved.status_code == 200, approved.text
    return meta, parse_qs(urlparse(approved.json()["redirect_to"]).query)["code"][0]


async def _trade(api, meta, code, *, verifier=VERIFIER, redirect=REDIRECT):
    return await api.post("/token", data={
        "grant_type": "authorization_code", "code": code, "redirect_uri": redirect, "code_verifier": verifier,
        "client_id": meta["client_id"], "client_secret": meta["client_secret"],
    })


async def test_a_code_without_its_verifier_is_worthless(running, applicant):
    async with _api() as api:
        meta, code = await _approved_code(api, applicant)
        stolen = await _trade(api, meta, code, verifier="x" * 43)
        good = await _trade(api, meta, code)

    assert stolen.status_code == 400, stolen.text
    assert "access_token" not in stolen.text
    # A wrong guess spends nothing: the real client still signs in.
    assert good.status_code == 200, good.text


async def test_a_code_is_traded_once(running, applicant):
    async with _api() as api:
        meta, code = await _approved_code(api, applicant)
        first = await _trade(api, meta, code)
        again = await _trade(api, meta, code)

    assert first.status_code == 200, first.text
    assert again.status_code == 400, again.text


async def test_a_code_is_bound_to_its_redirect_uri(running, applicant):
    async with _api() as api:
        meta, code = await _approved_code(api, applicant)
        moved = await _trade(api, meta, code, redirect="https://claude.com/api/mcp/auth_callback")

    assert moved.status_code == 400, moved.text


async def test_a_code_is_bound_to_its_client(running, applicant):
    async with _api() as api:
        _, code = await _approved_code(api, applicant)
        other, _ = await _approved_code(api, applicant)
        taken = await _trade(api, other, code)

    assert taken.status_code == 400, taken.text


async def test_the_plain_pkce_method_is_refused(running, applicant):
    """S256 only (OAuth 2.1): with "plain" the challenge is the verifier, so
    anyone who saw the authorize URL could trade the code."""
    async with _api() as api:
        meta = (await api.post("/register", json={"client_name": "Claude", "redirect_uris": [REDIRECT]})).json()
        res = await api.get("/authorize", params={
            "client_id": meta["client_id"], "redirect_uri": REDIRECT, "response_type": "code", "state": "s1",
            "code_challenge": VERIFIER, "code_challenge_method": "plain",
        })

    # Never to the consent page: an error, or back to Claude with one.
    location = res.headers.get("location", "")
    assert "/connect/claude" not in location, location
    assert res.status_code in (302, 400), res.text


async def test_authorize_refuses_a_redirect_the_client_did_not_register(running, applicant):
    async with _api() as api:
        meta = (await api.post("/register", json={"client_name": "Claude", "redirect_uris": [REDIRECT]})).json()
        res = await api.get("/authorize", params={
            "client_id": meta["client_id"], "redirect_uri": "https://evil.example/cb", "response_type": "code",
            "code_challenge": CHALLENGE, "code_challenge_method": "S256",
        })

    # Never redirected to the unregistered address, never to the consent page.
    location = res.headers.get("location", "")
    assert not location.startswith("https://evil.example"), location
    assert "/connect/claude" not in location, location
