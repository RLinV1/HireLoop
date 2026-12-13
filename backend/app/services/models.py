"""
The model each AI feature calls (KAN-356): one place that builds an `LLM`
from the SCOUT_* settings, so routers and scripts never build their own.

A feature asks for a size, never a model by name (`workit_scout.settings`):

- `get_llm`, the default chain (SCOUT_ENDPOINTS, or the four single
  SCOUT_* fields): Scout and intake.
- `get_reading_llm`, the default chain asking resume reading's own model
  (Settings > AI Models, "Resume Reading") on Ollama: reading every upload
  (KAN-732: upload, the parse preview, Import Updated Resume, Import Again).
- `get_large_llm` (SCOUT_ENDPOINTS_LARGE, then the default chain): Tailor's
  rewrite, the editor assistant.
- `get_search_llm` (SCOUT_ENDPOINTS_SEARCH alone): a model that searches
  the web live, for Possible connections' web search. None when unset, so
  that search is off; never the stack's Ollama, which can't search.
- `large_ready()`: whether the large chain can answer now, without asking
  it anything (the extension's auto-drafted answers, GET /autofill/ai).
- `get_small_llm` (SCOUT_ENDPOINTS_SMALL, then the default chain): every
  keyword extraction, so one posting's keywords come from one chain
  whichever path reads them first: the keyword match, Tailor, a company
  job's save and the feed import.

Each is a FastAPI dependency, so a test swaps it with
`app.dependency_overrides`; a route takes the one it needs and passes it on.
Each is built on first use and kept, so the API starts whether or not a model
is set up, and a changed .env needs a restart.

The local model picked in Settings > AI Models (`services/local_models.py`)
replaces SCOUT_MODEL on every endpoint that is the stack's Ollama. Each LLM
is kept per chosen model, so a new choice takes effect on the next request
with no restart.
"""

from functools import lru_cache

import httpx
from workit_scout.llm import LLM
from workit_scout.settings import ScoutSettings, Size

from app.config import ENV_FILE
from app.services import local_models


@lru_cache
def get_scout_settings() -> ScoutSettings:
    """SCOUT_* from the environment and the repo's .env, read once."""
    return ScoutSettings(_env_file=ENV_FILE)


def _llm(size: Size | None, chosen: str | None) -> LLM:
    return _built(size, chosen, local_models.enabled())


# Keyed by the Local AI switch too, so turning it on or off takes effect on
# the next request.
@lru_cache(maxsize=16)
def _built(size: Size | None, chosen: str | None, enabled: bool) -> LLM:
    settings = get_scout_settings()
    chain = local_models.apply(settings.chain(size), chosen)
    # Local AI off and no hosted endpoint: every ask answers "offline".
    if not chain:
        return LLM.offline()
    return LLM(chain, connect_timeout=settings.connect_timeout, read_timeout=settings.read_timeout)


def get_llm() -> LLM:
    return _llm(None, local_models.chosen())


def get_reading_llm() -> LLM:
    return _llm(None, local_models.reading_model())


def get_large_llm() -> LLM:
    return _llm("large", local_models.chosen())


def get_small_llm() -> LLM:
    return _llm("small", local_models.chosen())


@lru_cache
def _search_built() -> LLM | None:
    chain = get_scout_settings().search_chain()
    return LLM(chain) if chain else None


def search_enabled() -> bool:
    """Whether a live web search model is set (SCOUT_ENDPOINTS_SEARCH)."""
    return bool(get_scout_settings().search_chain())


def get_search_llm() -> LLM | None:
    return _search_built()


async def large_ready() -> bool:
    """Whether `get_large_llm` can answer now, asked of nothing but Ollama's
    model list: False with no endpoint left (Local AI off and none hosted);
    True when a hosted endpoint is in the chain (it is not probed, and it
    may still fail); else True only when the stack's Ollama answers and has
    the model the chain asks for. Never raises."""
    chain = local_models.apply(get_scout_settings().chain("large"), local_models.chosen())
    if not chain:
        return False
    url = local_models.ollama_url(chain)
    if any(not local_models.is_ollama(e, url) for e in chain):
        return True
    try:
        names = [m.name for m in await local_models.installed(url)]
    except (httpx.HTTPError, ValueError):
        return False
    return any(local_models.same_model(e.model, n) for e in chain for n in names)
