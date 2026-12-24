"""
Settings > AI Models (services/local_models.py, routers/ai_settings.py).
Nothing here reaches a real Ollama: HTTP goes to a MockTransport. Route tests
use the `database` fixture (real Postgres, tests/conftest.py).
"""

import asyncio
import json
import uuid

import httpx
import pytest
from sqlalchemy import text
from workit_scout.settings import Endpoint

from app.deps import get_current_account
from app.main import app
from app.models.ai_settings import AI_Settings
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services import local_models, models

pytestmark = pytest.mark.anyio

OLLAMA = Endpoint("http://ollama:11434/v1", "qwen3.5:4b", None, "none", 0.2)
HOSTED = Endpoint("https://api.groq.com/openai/v1", "openai/gpt-oss-120b", "key", "low")


@pytest.fixture(autouse=True)
def _clean(monkeypatch):
    monkeypatch.delenv("OLLAMA_URL", raising=False)
    local_models.set_chosen(None)
    local_models.set_reading(None)
    local_models.set_enabled(True)
    local_models._pulls.clear()
    yield
    local_models.set_chosen(None)
    local_models.set_reading(None)
    local_models.set_enabled(False)
    local_models._pulls.clear()


@pytest.fixture
def ollama(monkeypatch):
    """A fake Ollama with qwen3.5:4b installed; a pull of anything else
    streams progress and installs it."""
    have = ["qwen3.5:4b"]
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        if request.url.path == "/api/tags":
            return httpx.Response(200, json={"models": [
                {"name": n, "size": 3_400_000_000, "details": {"parameter_size": "4.7B", "quantization_level": "Q4_K_M"}}
                for n in have
            ]})
        if request.url.path == "/api/version":
            return httpx.Response(200, json={"version": "0.30.0"})
        if request.url.path == "/api/pull":
            model = json.loads(request.content)["model"]
            if model == "nope:1b":
                return httpx.Response(200, content=b'{"error":"pull model manifest: file does not exist"}\n')
            have.append(model)
            lines = [
                {"status": "pulling manifest"},
                {"status": "pulling abc", "total": 100, "completed": 40},
                {"status": "pulling abc", "total": 100, "completed": 100},
                {"status": "success"},
            ]
            return httpx.Response(200, content="\n".join(json.dumps(x) for x in lines).encode())
        return httpx.Response(404)

    monkeypatch.setattr(local_models, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    monkeypatch.setattr(models, "get_scout_settings", lambda: _settings([OLLAMA]))
    import app.routers.ai_settings as router

    monkeypatch.setattr(router, "get_scout_settings", lambda: _settings([OLLAMA]))
    return seen


def _settings(chain):
    from workit_scout.settings import ScoutSettings

    return ScoutSettings(endpoints=chain)


# ---------------------------------------------------------------- pure


def test_one_default_and_every_tier_is_known():
    assert sum(m.default for m in local_models.RECOMMENDED) == 1
    assert local_models.default_model() == "qwen3.5:4b"
    assert {m.tier for m in local_models.RECOMMENDED} == {"light", "standard", "strong"}
    for m in local_models.RECOMMENDED:
        assert local_models.MODEL_NAME.match(m.name), m.name


def test_recommended_for_a_use():
    names = [m.name for m in local_models.recommended_for("ats_score")]
    assert "qwen3.5:4b" in names and "qwen3.5:2b" not in names


def test_ollama_url_from_chain_and_env(monkeypatch):
    assert local_models.ollama_url([HOSTED, OLLAMA]) == "http://ollama:11434"
    assert local_models.ollama_url([HOSTED]) == "http://localhost:11434"
    monkeypatch.setenv("OLLAMA_URL", "http://gpu-box:11434/")
    assert local_models.ollama_url([OLLAMA]) == "http://gpu-box:11434"


def test_apply_swaps_only_ollama_endpoints():
    chain = [OLLAMA, HOSTED]
    assert local_models.apply(chain) == chain  # nothing chosen
    out = local_models.apply(chain, "qwen3.5:9b")
    assert out[0].model == "qwen3.5:9b" and out[0].base_url == OLLAMA.base_url
    assert out[1] == HOSTED


def test_apply_turns_the_local_models_thinking_off_unless_an_effort_is_set():
    """Scout sends no reasoning effort unless one is set, so a hosted model
    never gets "none" (Gemini and GPT-5 reject it); the stack's own Ollama
    still gets "none" by default, or a CPU thinks for minutes first."""
    was = local_models.chosen()
    local_models.set_enabled(True)
    try:
        unset = Endpoint("http://ollama:11434/v1", "qwen3.5:4b", None, None)
        own = Endpoint("http://ollama:11434/v1", "gpt-oss:20b", None, "low")
        hosted = Endpoint("https://api.example/v1", "gpt-5-mini", "key", None)
        local_models.set_chosen(None)
        out = local_models.apply([unset, hosted])
        assert out[0].reasoning_effort == local_models.OLLAMA_EFFORT == "none"
        assert out[1] == hosted
        assert local_models.apply([own])[0].reasoning_effort == "low"
        assert local_models.apply([unset], "qwen3.5:9b")[0] == Endpoint(
            "http://ollama:11434/v1", "qwen3.5:9b", None, "none", local_models.OLLAMA_TEMPERATURE)
        assert out[0].temperature == local_models.OLLAMA_TEMPERATURE == 0.2
        warm = Endpoint("http://ollama:11434/v1", "qwen3.5:4b", None, None, 0.7)
        assert local_models.apply([warm])[0].temperature == 0.7
    finally:
        local_models.set_chosen(was)


def test_apply_drops_ollama_while_local_ai_is_off():
    local_models.set_enabled(False)
    assert local_models.apply([OLLAMA, HOSTED], "qwen3.5:9b") == [HOSTED]
    assert local_models.apply([OLLAMA]) == []


async def test_local_ai_off_answers_offline_at_once(ollama):
    from workit_scout.llm import OFFLINE, ScoutUnavailable

    models._built.cache_clear()
    local_models.set_enabled(False)
    llm = models.get_llm()
    assert llm._endpoints == []
    with pytest.raises(ScoutUnavailable) as err:
        async for _ in llm.stream([], identity=None):
            pass
    assert str(err.value) == OFFLINE
    local_models.set_enabled(True)
    assert [e.model for e, _ in models.get_llm()._endpoints] == ["qwen3.5:4b"]
    models._built.cache_clear()


def test_apply_tries_a_swapped_duplicate_once():
    other = Endpoint("http://ollama:11434/v1", "gemma4:e4b", None, "none")
    out = local_models.apply([OLLAMA, other], "qwen3.5:9b")
    assert len(out) == 1


def test_same_model_reads_latest():
    assert local_models.same_model("qwen3.5", "qwen3.5:latest")
    assert not local_models.same_model("qwen3.5:4b", "qwen3.5:9b")


def test_model_name_refuses_odd_input():
    for bad in ["", "a b", "../x", "x:", "http://x", "/x", "a/b/c/d"]:
        assert not local_models.MODEL_NAME.match(bad), bad


def test_model_name_takes_custom_models():
    for good in ["MyResumeReader", "me/reader:v2", "hf.co/bartowski/Qwen3-4B-GGUF:Q4_K_M", "qwen3.5:4b"]:
        assert local_models.MODEL_NAME.match(good), good
    assert local_models.same_model("MyReader", "myreader:latest")


async def test_chosen_model_reaches_every_size(ollama):
    models._built.cache_clear()
    assert [e.model for e, _ in models.get_llm()._endpoints] == ["qwen3.5:4b"]
    local_models.set_chosen("qwen3.5:9b")
    for get in (models.get_llm, models.get_large_llm, models.get_small_llm):
        assert [e.model for e, _ in get()._endpoints] == ["qwen3.5:9b"]
    models._built.cache_clear()


async def test_reading_model_reaches_only_resume_reading(ollama):
    models._built.cache_clear()
    local_models.set_chosen("qwen3.5:9b")
    assert [e.model for e, _ in models.get_reading_llm()._endpoints] == ["qwen3.5:9b"]
    local_models.set_reading("my-reader:latest")
    assert [e.model for e, _ in models.get_reading_llm()._endpoints] == ["my-reader:latest"]
    for get in (models.get_llm, models.get_large_llm, models.get_small_llm):
        assert [e.model for e, _ in get()._endpoints] == ["qwen3.5:9b"]
    models._built.cache_clear()


async def test_pull_reports_progress_and_success(ollama):
    pull = local_models.start_pull("http://ollama:11434", "qwen3.5:9b")
    assert local_models.start_pull("http://ollama:11434", "qwen3.5:9b") is pull  # one at a time
    for _ in range(50):
        if pull.done:
            break
        await asyncio.sleep(0.01)
    assert pull.done and pull.error is None
    assert pull.status == "success" and pull.completed == pull.total == 100


async def test_pull_keeps_ollamas_error(ollama):
    pull = local_models.start_pull("http://ollama:11434", "nope:1b")
    for _ in range(50):
        if pull.done:
            break
        await asyncio.sleep(0.01)
    assert pull.error and "does not exist" in pull.error


# ---------------------------------------------------------------- routes


async def _applicant(database) -> uuid.UUID:
    applicant_id = uuid.uuid4()
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        await s.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :e, 'Sam Lee')"),
            {"id": applicant_id, "e": f"{applicant_id.hex[:8]}@example.com"},
        )
        await s.commit()
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=applicant_id,
        email="sam@example.com",
        full_name="Sam Lee",
        account_type=AccountType.APPLICANT,
        onboarding_completed=True,
    )
    return applicant_id


def _client():
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


async def test_read_shows_ollama_and_recommendations(database, ollama):
    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            # Local AI is off until turned on: no model is in use
            off = (await c.get(f"/applicants/{applicant_id}/ai")).json()["local"]
            assert off["enabled"] is False and off["active_model"] is None
            put = await c.put(f"/applicants/{applicant_id}/ai/local", json={"enabled": True})
            assert put.status_code == 204
            res = await c.get(f"/applicants/{applicant_id}/ai")
        assert res.status_code == 200
        body = res.json()
        assert body["writer"] == "local"
        assert body["local"]["enabled"] is True
        assert body["local"]["reachable"] and body["local"]["in_use"]
        assert body["local"]["active_model"] == "qwen3.5:4b"
        assert [m["name"] for m in body["local"]["installed"]] == ["qwen3.5:4b"]
        default = next(m for m in body["recommended"] if m["default"])
        assert default["installed"]
        assert body["claude"]["has_token"] is False
        assert body["claude"]["mcp_url"].endswith("/mcp")
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_writer_is_saved(database, ollama):
    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            assert (await c.patch(f"/applicants/{applicant_id}/ai", json={"writer": "claude"})).status_code == 204
            assert (await c.get(f"/applicants/{applicant_id}/ai")).json()["writer"] == "claude"
            assert (await c.patch(f"/applicants/{applicant_id}/ai", json={"writer": "gpt"})).status_code == 422
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_choose_pull_then_choose(database, ollama):
    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            await c.put(f"/applicants/{applicant_id}/ai/local", json={"enabled": True})
            res = await c.put(f"/applicants/{applicant_id}/ai/local-model", json={"model": "qwen3.5:9b"})
            assert res.status_code == 409  # not downloaded yet
            res = await c.post(f"/applicants/{applicant_id}/ai/pulls", json={"model": "qwen3.5:9b"})
            assert res.status_code == 202
            for _ in range(50):
                pulls = (await c.get(f"/applicants/{applicant_id}/ai/pulls")).json()
                if pulls and pulls[0]["done"]:
                    break
                await asyncio.sleep(0.01)
            assert pulls[0]["status"] == "success"
            res = await c.put(f"/applicants/{applicant_id}/ai/local-model", json={"model": "qwen3.5:9b"})
            assert res.status_code == 204
            assert local_models.chosen() == "qwen3.5:9b"
            body = (await c.get(f"/applicants/{applicant_id}/ai")).json()
            assert body["local"]["active_model"] == "qwen3.5:9b"
            assert body["local"]["env_model"] == "qwen3.5:4b"
        async with database() as s:
            row = await s.get(AI_Settings, 1)
            assert row.ollama_model == "qwen3.5:9b" and row.updated_by == applicant_id
        async with _client() as c:
            assert (await c.put(f"/applicants/{applicant_id}/ai/local-model", json={"model": None})).status_code == 204
        assert local_models.chosen() is None
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_bad_names_and_ollama_down(database, ollama, monkeypatch):
    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            res = await c.post(f"/applicants/{applicant_id}/ai/pulls", json={"model": "../etc"})
            assert res.status_code == 422

            def down():
                def fail(request):
                    raise httpx.ConnectError("refused", request=request)

                return httpx.AsyncClient(transport=httpx.MockTransport(fail))

            monkeypatch.setattr(local_models, "_http", down)
            res = await c.post(f"/applicants/{applicant_id}/ai/pulls", json={"model": "qwen3.5:9b"})
            assert res.status_code == 503
            body = (await c.get(f"/applicants/{applicant_id}/ai")).json()
            assert body["local"]["reachable"] is False and body["local"]["installed"] == []
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_someone_elses_settings_are_refused(database, ollama):
    await _applicant(database)
    try:
        async with _client() as c:
            res = await c.get(f"/applicants/{uuid.uuid4()}/ai")
        assert res.status_code in (403, 404)
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_choose_a_reading_model(database, ollama):
    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            await c.put(f"/applicants/{applicant_id}/ai/local", json={"enabled": True})
            res = await c.put(f"/applicants/{applicant_id}/ai/reading-model", json={"model": "my-reader"})
            assert res.status_code == 409  # not installed
            res = await c.put(f"/applicants/{applicant_id}/ai/reading-model", json={"model": "QWEN3.5:4b"})
            assert res.status_code == 204
            assert local_models.reading_chosen() == "qwen3.5:4b"  # Ollama's own spelling
            body = (await c.get(f"/applicants/{applicant_id}/ai")).json()
            assert body["local"]["reading_model"] == "qwen3.5:4b"
            assert body["local"]["reading_active_model"] == "qwen3.5:4b"
            assert body["last_reading"] is None
        async with database() as s:
            assert (await s.get(AI_Settings, 1)).reading_model == "qwen3.5:4b"
        async with _client() as c:
            res = await c.put(f"/applicants/{applicant_id}/ai/reading-model", json={"model": None})
            assert res.status_code == 204
        assert local_models.reading_chosen() is None
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_last_reading_says_who_read(database, ollama):
    from app.models.resume_readings import Resume_Reading

    applicant_id = await _applicant(database)
    async with database() as s:
        s.add(Resume_Reading(applicant_id=applicant_id, route="upload", read_by="parser",
                             reason="model_unavailable", duration_ms=5, entries=3, skills=4))
        await s.commit()
    try:
        async with _client() as c:
            last = (await c.get(f"/applicants/{applicant_id}/ai")).json()["last_reading"]
        assert last["read_by"] == "parser" and last["reason"] == "model_unavailable"
        assert last["model"] is None
    finally:
        app.dependency_overrides.pop(get_current_account, None)


# ---------------------------------------------------------------- own API key, live site

ANTHROPIC_KEY = "sk-ant-api03-" + "a" * 40 + "WXYZ"


@pytest.fixture
def site_key(monkeypatch):
    import base64
    import os

    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "site_accounts_key", base64.b64encode(os.urandom(32)).decode())


@pytest.fixture
def provider(monkeypatch):
    """Anthropic's key check, faked: `ok` False turns the key down."""
    from app.services import ai_keys

    state = {"ok": True, "checked": 0}

    async def check(provider, key):
        state["checked"] += 1
        if not state["ok"]:
            raise ai_keys.KeyRefused()

    monkeypatch.setattr(ai_keys, "check", check)
    return state


async def test_an_api_key_is_saved_sealed_and_never_sent_back(database, ollama, site_key, provider):
    from app.models.ai_settings import AI_Key

    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            res = await c.put(f"/applicants/{applicant_id}/ai/key", json={"provider": "anthropic", "key": ANTHROPIC_KEY})
            assert res.status_code == 200, res.text
            assert res.json() == {"provider": "anthropic", "hint": "WXYZ", "model": "claude-opus-5-5"}
            read = await c.get(f"/applicants/{applicant_id}/ai")
            assert read.json()["api_key"] == {"provider": "anthropic", "hint": "WXYZ", "model": "claude-opus-5-5"}
            assert ANTHROPIC_KEY not in read.text and ANTHROPIC_KEY not in res.text
            async with database() as s:
                row = await s.get(AI_Key, applicant_id)
                assert ANTHROPIC_KEY.encode() not in row.sealed
            assert (await c.delete(f"/applicants/{applicant_id}/ai/key")).status_code == 204
            assert (await c.get(f"/applicants/{applicant_id}/ai")).json()["api_key"] is None
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_a_key_the_provider_or_the_shape_turns_down_is_not_saved(database, ollama, site_key, provider):
    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            wrong = await c.put(f"/applicants/{applicant_id}/ai/key", json={"provider": "openai", "key": ANTHROPIC_KEY})
            assert wrong.status_code == 422 and provider["checked"] == 0
            provider["ok"] = False
            refused = await c.put(f"/applicants/{applicant_id}/ai/key", json={"provider": "anthropic", "key": ANTHROPIC_KEY})
            assert refused.status_code == 422 and "turned down" in refused.json()["detail"]
            assert ANTHROPIC_KEY not in refused.text
            assert (await c.get(f"/applicants/{applicant_id}/ai")).json()["api_key"] is None
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_no_site_key_means_no_saved_api_key(database, ollama, provider, monkeypatch):
    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "site_accounts_key", None)
    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            res = await c.put(f"/applicants/{applicant_id}/ai/key", json={"provider": "anthropic", "key": ANTHROPIC_KEY})
        assert res.status_code == 503
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_the_live_site_has_no_local_ai(database, ollama, monkeypatch):
    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "hireloop_hosted", True)
    assert local_models.enabled() is False
    applicant_id = await _applicant(database)
    try:
        async with _client() as c:
            body = (await c.get(f"/applicants/{applicant_id}/ai")).json()
            assert body["hosted"] is True and body["local"]["active_model"] is None
            for method, path, payload in [
                ("put", "local", {"enabled": True}),
                ("put", "local-model", {"model": "qwen3.5:4b"}),
                ("put", "reading-model", {"model": "qwen3.5:4b"}),
                ("post", "pulls", {"model": "qwen3.5:9b"}),
            ]:
                res = await getattr(c, method)(f"/applicants/{applicant_id}/ai/{path}", json=payload)
                assert res.status_code == 409, path
    finally:
        app.dependency_overrides.pop(get_current_account, None)
