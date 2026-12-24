"""
Scout's configuration: the SCOUT_* environment variables.

Scout's own, not the API's: the API only says where its .env file is
(`ScoutSettings(_env_file=...)`). Every value has a default, so the API still
starts with nothing set; the defaults are a local Ollama. Production values,
and why they differ: ../CLAUDE.md.
"""

from dataclasses import dataclass
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

#: Seconds an endpoint gets to accept the connection. Short: an endpoint that
#: is down (Ollama not started, a dead host) should fail over at once.
CONNECT_TIMEOUT_S = 10.0
#: Seconds an endpoint may stay silent: before the first piece of a streamed
#: reply and between pieces, or for the whole of a structured reply (Ollama
#: sends that in one piece at the end). Long, for a local model on a CPU: a
#: resume reading there may take eight minutes (RESUME_MODEL_WAIT_SCALE), and
#: a caller that needs less passes `wait=`. It is the OpenAI SDK's own
#: default, written down so it is a setting rather than a library's choice.
READ_TIMEOUT_S = 600.0

# A feature asks for a size, never a model by name, so a provider's renamed
# or retired model is an env change. "large" is for writing and judgment
# (Tailor, the editor assistant), "small" for plain
# extraction at volume (a job posting's keywords).
Size = Literal["large", "small"]


@dataclass(frozen=True)
class Endpoint:
    """One OpenAI-compatible model endpoint: where it is and which model to ask."""

    base_url: str
    model: str
    # Ollama ignores the key but the SDK insists on one.
    api_key: str | None = None
    reasoning_effort: str | None = None
    temperature: float | None = None


class ScoutSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="SCOUT_", env_file_encoding="utf-8", extra="ignore"
    )

    # Any OpenAI-compatible endpoint.
    base_url: str = "http://localhost:11434/v1"
    model: str = "qwen3.5:4b"
    api_key: str | None = None
    # Sent only when set (`llm._effort`); unset by default, because providers
    # disagree: Gemini and GPT-5 reject "none" and want "minimal", gpt-oss
    # wants "low". The API gives the stack's own Ollama "none" (Qwen's
    # thinking off, so replies start at once) when this is unset
    # (backend/app/services/local_models.py, OLLAMA_EFFORT).
    reasoning_effort: str | None = None

    # SCOUT_CONNECT_TIMEOUT and SCOUT_READ_TIMEOUT, in seconds, for every
    # endpoint in every chain (see the constants above).
    connect_timeout: float = Field(default=CONNECT_TIMEOUT_S, gt=0)
    read_timeout: float = Field(default=READ_TIMEOUT_S, gt=0)

    # The endpoint chain, tried in order: a JSON list of objects with
    # base_url, model and, optionally, api_key, reasoning_effort and
    # temperature. Unset means one endpoint, the one the four fields above name.
    endpoints: list[Endpoint] = []
    # Each size's own chain (SCOUT_ENDPOINTS_LARGE, SCOUT_ENDPOINTS_SMALL),
    # same format. The default chain follows it, so the fallback (Gemini,
    # say) is written once; unset, the size is the default chain alone.
    endpoints_large: list[Endpoint] = []
    endpoints_small: list[Endpoint] = []
    # Models that search the web live on their own (Groq's groq/compound,
    # Perplexity's sonar), same format (SCOUT_ENDPOINTS_SEARCH). Only for
    # finding people a job seeker could reach out to (Possible connections,
    # docs/connections.md). Unset turns that search off: it never falls back
    # to the default chain, whose models would make people up.
    endpoints_search: list[Endpoint] = []

    def chain(self, size: Size | None = None) -> list[Endpoint]:
        default = self.endpoints or [
            Endpoint(self.base_url, self.model, self.api_key, self.reasoning_effort)
        ]
        own = {"large": self.endpoints_large, "small": self.endpoints_small}.get(size, [])
        # An endpoint in both is tried once, where the size's chain puts it.
        return [*own, *(e for e in default if e not in own)]

    def search_chain(self) -> list[Endpoint]:
        """The live web search models, in order; empty when none is set."""
        return list(self.endpoints_search)
