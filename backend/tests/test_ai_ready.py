"""
services/models.large_ready: whether the extension's auto-drafted answers
have a model to ask (GET /autofill/ai). Nothing reaches a real Ollama: HTTP
goes to a MockTransport. No database.
"""

import httpx
import pytest
from workit_scout.settings import Endpoint, ScoutSettings

from app.services import local_models, models

pytestmark = pytest.mark.anyio

OLLAMA = Endpoint("http://ollama:11434/v1", "qwen3.5:4b", None, "none")
HOSTED = Endpoint("https://api.groq.com/openai/v1", "openai/gpt-oss-120b", "key", "low")


@pytest.fixture(autouse=True)
def _clean(monkeypatch):
    monkeypatch.delenv("OLLAMA_URL", raising=False)
    local_models.set_chosen(None)
    local_models.set_enabled(True)
    yield
    local_models.set_chosen(None)
    local_models.set_enabled(False)


def _chain(monkeypatch, chain):
    monkeypatch.setattr(models, "get_scout_settings", lambda: ScoutSettings(endpoints=chain))


def _ollama(monkeypatch, have: list[str] | None):
    """Ollama with `have` installed; None: Ollama is down."""
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url.path)
        if have is None:
            raise httpx.ConnectError("down", request=request)
        return httpx.Response(200, json={"models": [{"name": n} for n in have]})

    monkeypatch.setattr(local_models, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    return asked


async def test_ready_when_ollama_has_the_model(monkeypatch):
    _chain(monkeypatch, [OLLAMA])
    asked = _ollama(monkeypatch, ["qwen3.5:4b"])
    assert await models.large_ready() is True
    assert asked == ["/api/tags"], "only the model list is read; no model is asked"


async def test_not_ready_when_ollama_is_down_or_lacks_the_model(monkeypatch):
    _chain(monkeypatch, [OLLAMA])
    _ollama(monkeypatch, None)
    assert await models.large_ready() is False
    _ollama(monkeypatch, ["llama3.2:3b"])
    assert await models.large_ready() is False


async def test_the_chosen_model_is_the_one_that_must_be_installed(monkeypatch):
    _chain(monkeypatch, [OLLAMA])
    _ollama(monkeypatch, ["llama3.2:3b"])
    local_models.set_chosen("llama3.2:3b")
    assert await models.large_ready() is True


async def test_not_ready_with_local_ai_off_and_nothing_hosted(monkeypatch):
    _chain(monkeypatch, [OLLAMA])
    asked = _ollama(monkeypatch, ["qwen3.5:4b"])
    local_models.set_enabled(False)
    assert await models.large_ready() is False
    assert asked == [], "with Local AI off, Ollama is not asked at all"


async def test_a_hosted_endpoint_counts_as_ready(monkeypatch):
    _chain(monkeypatch, [HOSTED, OLLAMA])
    _ollama(monkeypatch, None)
    assert await models.large_ready() is True
