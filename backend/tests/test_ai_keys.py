"""
services/ai_keys: an applicant's own Anthropic or OpenAI key, sealed, checked
with its provider and used to draft written answers. Nothing reaches a real
provider: HTTP goes to a MockTransport. No database.
"""

import base64
import json
import os
import uuid
from types import SimpleNamespace

import httpx
import httpx2
import pytest
from workit_scout.identity import Identity
from workit_scout.llm import LLM, ScoutUnavailable

from app.schemas.autofill import DraftReading
from app.services import ai_keys, site_secrets

pytestmark = pytest.mark.anyio

ROOT = base64.b64encode(os.urandom(32)).decode()
ANTHROPIC_KEY = "sk-ant-api03-" + "a" * 40 + "WXYZ"
OPENAI_KEY = "sk-proj-" + "b" * 40 + "1234"
ME, OTHER = uuid.uuid4(), uuid.uuid4()


def _settings(monkeypatch, root: str | None = ROOT):
    monkeypatch.setattr(
        ai_keys,
        "get_settings",
        lambda: SimpleNamespace(
            site_accounts_key=root, ai_key_anthropic_model="claude-opus-5-5", ai_key_openai_model="gpt-5-mini"
        ),
    )


def _provider(monkeypatch, handler):
    """Every call of either SDK goes to `handler`, which answers
    (status, json) or None for a dropped connection; returns the requests
    it saw. Anthropic's SDK is built on httpx2, OpenAI's on httpx."""
    seen: list = []

    def transport(lib):
        def record(request):
            seen.append(request)
            reply = handler(request)
            if reply is None:
                raise lib.ConnectError("down", request=request)
            return lib.Response(reply[0], json=reply[1])

        return lambda: lib.AsyncClient(transport=lib.MockTransport(record))

    monkeypatch.setattr(ai_keys, "_anthropic_http", transport(httpx2))
    monkeypatch.setattr(ai_keys, "_openai_http", transport(httpx))
    return seen


def _message(text: str, stop_reason: str = "end_turn") -> dict:
    return {
        "id": "msg_1",
        "type": "message",
        "role": "assistant",
        "model": "claude-opus-5-5",
        "content": [{"type": "text", "text": text}],
        "stop_reason": stop_reason,
        "stop_sequence": None,
        "usage": {"input_tokens": 10, "output_tokens": 10},
    }


# ---------------------------------------------------------------- sealing


def test_a_sealed_key_opens_only_for_its_owner_and_provider(monkeypatch):
    _settings(monkeypatch)
    sealed = ai_keys.seal(ANTHROPIC_KEY, ME, "anthropic")
    assert ANTHROPIC_KEY.encode() not in sealed
    assert ai_keys.open_sealed(sealed, ME, "anthropic") == ANTHROPIC_KEY
    with pytest.raises(ai_keys.KeyBroken):
        ai_keys.open_sealed(sealed, OTHER, "anthropic")
    with pytest.raises(ai_keys.KeyBroken):
        ai_keys.open_sealed(sealed, ME, "openai")


def test_api_keys_are_not_sealed_under_the_site_password_key_itself(monkeypatch):
    _settings(monkeypatch)
    sealed = ai_keys.seal(ANTHROPIC_KEY, ME, "anthropic")
    root = site_secrets.load_key(ROOT)
    with pytest.raises(site_secrets.SealBroken):
        site_secrets.open_sealed(root, sealed, ME, ME)


def test_a_changed_site_key_leaves_a_saved_key_unreadable(monkeypatch):
    _settings(monkeypatch)
    sealed = ai_keys.seal(OPENAI_KEY, ME, "openai")
    _settings(monkeypatch, base64.b64encode(os.urandom(32)).decode())
    with pytest.raises(ai_keys.KeyBroken):
        ai_keys.open_sealed(sealed, ME, "openai")


def test_no_site_key_means_nothing_is_sealed(monkeypatch):
    _settings(monkeypatch, None)
    with pytest.raises(site_secrets.KeyMissing):
        ai_keys.seal(ANTHROPIC_KEY, ME, "anthropic")


@pytest.mark.parametrize(
    ("provider", "key", "ok"),
    [
        ("anthropic", ANTHROPIC_KEY, True),
        ("openai", OPENAI_KEY, True),
        ("openai", ANTHROPIC_KEY, False),
        ("anthropic", OPENAI_KEY, False),
        ("anthropic", "sk-ant-short", False),
        ("openai", "sk-proj-" + "b" * 20 + " 1234", False),
        ("openai", "a session token, not a key, at all", False),
    ],
)
def test_a_key_must_look_like_its_providers(provider, key, ok):
    assert ai_keys.looks_right(provider, key) is ok


def test_only_the_last_four_characters_are_kept_to_show():
    assert ai_keys.hint(ANTHROPIC_KEY) == "WXYZ"


# ---------------------------------------------------------------- checking with the provider


async def test_a_key_anthropic_takes_passes_the_check(monkeypatch):
    seen = _provider(monkeypatch, lambda r: (200, {"data": [], "has_more": False}))
    await ai_keys.check("anthropic", ANTHROPIC_KEY)
    assert seen[0].url.host == "api.anthropic.com"
    assert seen[0].url.path == "/v1/models"
    assert seen[0].headers["authorization"] == f"Bearer {ANTHROPIC_KEY}"


@pytest.mark.parametrize("provider", ["anthropic", "openai"])
@pytest.mark.parametrize("code", [401, 403])
async def test_a_key_the_provider_turns_down_is_refused(monkeypatch, provider, code):
    _provider(monkeypatch, lambda r: (code, {"type": "error", "error": {"type": "authentication_error", "message": "x"}}))
    key = ANTHROPIC_KEY if provider == "anthropic" else OPENAI_KEY
    with pytest.raises(ai_keys.KeyRefused):
        await ai_keys.check(provider, key)


async def test_a_key_checked_while_openai_is_down_is_not_called_wrong(monkeypatch):
    seen = _provider(monkeypatch, lambda r: None)
    with pytest.raises(ai_keys.ProviderDown):
        await ai_keys.check("openai", OPENAI_KEY)
    assert seen[0].url.host == "api.openai.com"


# ---------------------------------------------------------------- drafting


async def test_claude_drafts_on_the_applicants_key_without_their_identity(monkeypatch):
    _settings(monkeypatch)
    answer = json.dumps({"answer": "I built a scheduling tool used by 40 teams.", "missing": []})
    seen = _provider(monkeypatch, lambda r: (200, _message(answer)))
    drafter = ai_keys.drafter("anthropic", ANTHROPIC_KEY)
    messages = [
        {"role": "system", "content": "Write the applicant's answer."},
        {"role": "user", "content": "I am Ada Lovelace, ada@example.com. Why this role?"},
    ]
    reading = await drafter.complete_json(messages, DraftReading, identity=Identity(name="Ada Lovelace", email="ada@example.com"), max_tokens=4000)

    assert reading.answer == "I built a scheduling tool used by 40 teams."
    request = seen[0]
    assert request.url.path == "/v1/messages"
    assert request.headers["authorization"] == f"Bearer {ANTHROPIC_KEY}"
    body = json.loads(request.content)
    assert body["model"] == "claude-opus-5-5"
    assert body["system"] == "Write the applicant's answer."
    assert [m["role"] for m in body["messages"]] == ["user"]
    sent = json.dumps(body)
    assert "Ada" not in sent and "Lovelace" not in sent and "ada@example.com" not in sent
    # Answers come back in the draft's shape, and a decline on a safety
    # check falls back to another model instead of stopping.
    assert body["output_config"]["format"]["type"] == "json_schema"
    assert body["fallbacks"] == "default"
    assert "server-side-fallback-2026-07-01" in request.headers["anthropic-beta"]
    assert body["max_tokens"] >= 16000


@pytest.mark.parametrize(
    ("response", "words"),
    [
        ((200, _message("", "refusal")), "declined"),
        ((200, _message('{"answer": "I', "max_tokens")), "cut off"),
        ((200, _message('{"reply": "not the shape"}')), "right shape"),
        ((401, {"type": "error", "error": {"type": "authentication_error", "message": "x"}}), "turned down"),
        ((429, {"type": "error", "error": {"type": "rate_limit_error", "message": "x"}}), "credit"),
    ],
)
async def test_a_claude_draft_that_fails_says_why_without_the_key(monkeypatch, response, words):
    _settings(monkeypatch)
    _provider(monkeypatch, lambda r: response)
    with pytest.raises(ScoutUnavailable) as caught:
        await ai_keys.drafter("anthropic", ANTHROPIC_KEY).complete_json(
            [{"role": "user", "content": "Why us?"}], DraftReading, identity=Identity()
        )
    assert words in str(caught.value)
    assert ANTHROPIC_KEY not in str(caught.value)


def test_openai_drafts_through_the_stacks_own_model_seam(monkeypatch):
    _settings(monkeypatch)
    drafter = ai_keys.drafter("openai", OPENAI_KEY)
    assert isinstance(drafter, LLM)
    (endpoint, _client), = drafter._endpoints
    assert endpoint.base_url == ai_keys.OPENAI_URL
    assert endpoint.model == "gpt-5-mini"
    assert endpoint.api_key == OPENAI_KEY


@pytest.mark.parametrize(
    ("model", "falls_back"),
    [("claude-opus-5-5", True), ("claude-fable-5-2", True), ("claude-sonnet-5-5", True), ("claude-haiku-5-5", False)],
)
def test_only_models_that_take_it_ask_for_the_server_side_fallback(model, falls_back):
    assert bool(ai_keys._fallbacks(model)) is falls_back


# ------------------------------------------------------------- web search

FIND = [{"role": "system", "content": "Find people."}, {"role": "user", "content": "COMPANY: Acme"}]


def _searched(text: str, stop_reason: str = "end_turn", content=None) -> dict:
    results = [{"type": "web_search_result", "url": "https://acme.com/team", "title": "Team",
                "encrypted_content": "abc", "page_age": None}]
    return {**_message(text, stop_reason), "content": [
        {"type": "server_tool_use", "id": "srvtoolu_1", "name": "web_search", "input": {"query": "acme"}},
        {"type": "web_search_tool_result", "tool_use_id": "srvtoolu_1",
         "content": results if content is None else content},
        {"type": "text", "text": text},
    ]}


async def test_an_anthropic_key_searches_and_goes_on_after_a_pause(monkeypatch):
    _settings(monkeypatch)
    replies = iter([_searched("", "pause_turn"), _message('{"people": []}')])
    seen = _provider(monkeypatch, lambda r: (200, next(replies)))
    answer = await ai_keys.search_web("anthropic", ANTHROPIC_KEY, FIND, identity=Identity())
    assert answer == ai_keys.WebAnswer('{"people": []}', ["https://acme.com/team"])
    first, second = (json.loads(r.content) for r in seen)
    assert first["tools"][0]["type"] == "web_search_20260318"
    assert first["tools"][0]["max_uses"] == ai_keys.SEARCHES
    assert [m["role"] for m in second["messages"]] == ["user", "assistant"]


async def test_a_failed_search_inside_an_answer_adds_no_pages(monkeypatch):
    _settings(monkeypatch)
    error = {"type": "web_search_tool_result_error", "error_code": "unavailable"}
    _provider(monkeypatch, lambda r: (200, _searched("{}", content=error)))
    answer = await ai_keys.search_web("anthropic", ANTHROPIC_KEY, FIND, identity=Identity())
    assert answer.pages == []


async def test_a_search_that_never_ends_stops(monkeypatch):
    _settings(monkeypatch)
    seen = _provider(monkeypatch, lambda r: (200, _searched("", "pause_turn")))
    with pytest.raises(ai_keys.DraftFailed):
        await ai_keys.search_web("anthropic", ANTHROPIC_KEY, FIND, identity=Identity())
    assert len(seen) == ai_keys.RESUMES + 1


async def test_an_openai_key_searches_with_its_sources(monkeypatch):
    _settings(monkeypatch)
    seen = _provider(monkeypatch, lambda r: (200, {
        "id": "resp_1", "object": "response", "created_at": 0, "model": "gpt-5-mini", "status": "completed",
        "parallel_tool_calls": True, "tool_choice": "required", "tools": [], "output": [
            {"type": "web_search_call", "id": "ws_1", "status": "completed", "action": {
                "type": "search", "query": "acme", "sources": [{"type": "url", "url": "https://acme.com/team"}]}},
            {"type": "message", "id": "msg_1", "role": "assistant", "status": "completed",
             "content": [{"type": "output_text", "text": "{}", "annotations": []}]},
        ]}))
    answer = await ai_keys.search_web("openai", OPENAI_KEY, FIND, identity=Identity())
    assert answer == ai_keys.WebAnswer("{}", ["https://acme.com/team"])
    sent = json.loads(seen[0].content)
    assert sent["tools"] == [{"type": "web_search"}]
    assert sent["store"] is False


@pytest.mark.parametrize("code", [400, 401, 429, 500])
async def test_a_refused_search_says_what_to_do(monkeypatch, code):
    _settings(monkeypatch)
    _provider(monkeypatch, lambda r: (code, {"type": "error", "error": {"type": "x", "message": "secret detail"}}))
    for provider, key in (("anthropic", ANTHROPIC_KEY), ("openai", OPENAI_KEY)):
        with pytest.raises(ai_keys.DraftFailed) as failed:
            await ai_keys.search_web(provider, key, FIND, identity=Identity())
        assert "secret detail" not in str(failed.value)
