"""Settings > AI Models (routers/ai_settings.py, docs/ai-models.md)."""

import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Writer = Literal["local", "claude"]


class InstalledModel(BaseModel):
    name: str
    size_bytes: int
    parameter_size: str | None = None
    quantization: str | None = None


class RecommendedModel(BaseModel):
    name: str
    label: str
    tier: Literal["light", "standard", "strong"]
    download_gb: float
    min_ram_gb: int
    min_vram_gb: int
    good_for: list[str]
    note: str
    default: bool
    installed: bool


class PullStatus(BaseModel):
    model: str
    status: str
    completed: int
    total: int
    done: bool
    error: str | None = None


class LocalStatus(BaseModel):
    # Ollama's own address as the API reaches it (no key, nothing secret).
    ollama_url: str
    # The Local AI switch (off by default): off, no feature asks Ollama.
    enabled: bool = False
    reachable: bool
    version: str | None = None
    # Whether SCOUT_* sends the AI features to this Ollama at all. False when
    # only a hosted model is set: then a choice here changes nothing.
    in_use: bool
    # SCOUT_MODEL (or the chain's first Ollama model), the saved choice, and
    # the one in use now.
    env_model: str | None = None
    chosen_model: str | None = None
    active_model: str | None = None
    # Resume reading's own choice (null: the same as above), and the model
    # it reads with now.
    reading_model: str | None = None
    reading_active_model: str | None = None
    # Hosts of the endpoints that are not Ollama, in chain order.
    hosted: list[str] = []
    installed: list[InstalledModel] = []
    # Memory of the machine the API runs on, when the OS says.
    server_memory_gb: float | None = None


class ClaudeStatus(BaseModel):
    has_token: bool
    expires_at: datetime.datetime | None = None
    mcp_url: str


class LastReading(BaseModel):
    """The applicant's newest resume reading (models/resume_readings.py)."""

    read_by: Literal["model", "parser"]
    # Why the rules read it: one of PARSER_REASONS; null for the model's.
    reason: str | None = None
    model: str | None = None
    at: datetime.datetime


class APIKeyStatus(BaseModel):
    """The applicant's own API key (services/ai_keys.py): never the key itself."""

    provider: Literal["anthropic", "openai"]
    # The key's last four characters.
    hint: str
    # The model it drafts written answers with.
    model: str


class APIKeySave(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    provider: Literal["anthropic", "openai"]
    key: str = Field(min_length=20, max_length=400, repr=False)


class AISettings(BaseModel):
    writer: Writer
    # The live, shared site (HIRELOOP_HOSTED): no Local AI; answers come from
    # the applicant's Claude or ChatGPT over MCP, or their own API key.
    hosted: bool = False
    api_key: APIKeyStatus | None = None
    local: LocalStatus
    claude: ClaudeStatus
    recommended: list[RecommendedModel]
    pulls: list[PullStatus]
    last_reading: LastReading | None = None


class WriterUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    writer: Writer


class ModelChoice(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    # Null goes back to SCOUT_MODEL (for resume reading: to the model above).
    model: str | None = Field(default=None, max_length=200)


class LocalSwitch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool


class PullRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    model: str = Field(min_length=1, max_length=200)
