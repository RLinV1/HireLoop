"""
Local models through Ollama (docs/ai-models.md): the recommended list, what
the user's Ollama has installed, downloads, and the one model every AI
feature uses on it.

THE CHOSEN MODEL IS ONE SETTING FOR THE WHOLE STACK. HireLoop is self-hosted,
so the Ollama is the user's own machine, shared by every account on it. The
choice is a row in `ai_settings` (app/models/ai_settings.py). `apply()`
puts it into the SCOUT_* chain: every endpoint that is the stack's Ollama
asks the chosen model instead of SCOUT_MODEL. An endpoint that is not Ollama
(a hosted model with an API key) is never changed. No choice saved means the
chain is exactly what SCOUT_* says.

A feature never names a model (scout/CLAUDE.md, "Which model, where"). One
that wants a recommendation reads `RECOMMENDED` and its `good_for` tags,
never a model name in its own code.

The chosen model is held in memory (`chosen()`), read from the database at
start-up and set again by the route that saves it. The API runs one uvicorn
worker (selfhost/api.Dockerfile); with more, each would need a restart to see
another's save. Downloads are held in memory the same way: a restart forgets
their progress, and Ollama keeps what it already has.
"""

import asyncio
import dataclasses
import json
import logging
import os
import re
from dataclasses import dataclass
from urllib.parse import urlsplit

import httpx
from workit_scout.settings import Endpoint

logger = logging.getLogger(__name__)

DEFAULT_OLLAMA_URL = "http://localhost:11434"

# What Ollama accepts as a model name: `name`, `name:tag`, `namespace/name:tag`.
# Any name Ollama takes: `qwen3.5:4b`, a namespaced `user/model:tag`, your own
# `ollama create MyResumeReader`, or a GGUF from Hugging Face
# (`hf.co/user/Repo-GGUF:Q4_K_M`). A URL, a path or a space never matches.
MODEL_NAME = re.compile(
    r"^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*){0,2}(:[A-Za-z0-9][A-Za-z0-9._-]*)?$"
)


@dataclass(frozen=True)
class Recommended:
    """One model on the recommended list. Sizes are Ollama's 4-bit download
    and the memory it wants with room for a resume-sized prompt."""

    name: str
    label: str
    tier: str  # "light", "standard" or "strong"
    download_gb: float
    min_ram_gb: int
    min_vram_gb: int
    good_for: tuple[str, ...]
    note: str
    default: bool = False


# Checked against ollama.com/library on 2026-12-10. Every model here takes
# tools, structured output and a 128K or longer context, which resume reading
# needs. Revisit when a new family lands; the page shows this list as it is.
RECOMMENDED: tuple[Recommended, ...] = (
    Recommended(
        name="qwen3.5:2b",
        label="Qwen 3.5 2B",
        tier="light",
        download_gb=2.7,
        min_ram_gb=4,
        min_vram_gb=0,
        good_for=("keywords",),
        note="For an old laptop. Fine for job keywords; too weak for cover letters.",
    ),
    Recommended(
        name="qwen3.5:4b",
        label="Qwen 3.5 4B",
        tier="light",
        download_gb=3.4,
        min_ram_gb=8,
        min_vram_gb=0,
        good_for=("keywords", "resume_reading", "ats_score"),
        note="The default. Runs on most laptops with no graphics card.",
        default=True,
    ),
    Recommended(
        name="qwen3.5:9b",
        label="Qwen 3.5 9B",
        tier="standard",
        download_gb=6.6,
        min_ram_gb=16,
        min_vram_gb=8,
        good_for=("keywords", "resume_reading", "ats_score", "answers", "cover_letters", "scout"),
        note="The best pick for 16 GB. Clearly better at answers and tool calls than 4B.",
    ),
    Recommended(
        name="gemma4:e4b",
        label="Gemma 4 E4B",
        tier="standard",
        download_gb=6.6,
        min_ram_gb=16,
        min_vram_gb=8,
        good_for=("answers", "cover_letters", "resume_reading"),
        note="Google's laptop model. Natural writing for answers and cover letters.",
    ),
    Recommended(
        name="gpt-oss:20b",
        label="gpt-oss 20B",
        tier="strong",
        download_gb=14,
        min_ram_gb=24,
        min_vram_gb=16,
        good_for=("answers", "cover_letters", "ats_score", "scout"),
        note="OpenAI's open model. Strong reasoning; set SCOUT_REASONING_EFFORT=low.",
    ),
    Recommended(
        name="gemma4:26b",
        label="Gemma 4 26B",
        tier="strong",
        download_gb=17,
        min_ram_gb=32,
        min_vram_gb=20,
        good_for=("answers", "cover_letters", "resume_reading", "ats_score"),
        note="Mixture of experts: big-model quality at small-model speed.",
    ),
    Recommended(
        name="qwen3.8:27b",
        label="Qwen 3.8 27B",
        tier="strong",
        download_gb=18,
        min_ram_gb=32,
        min_vram_gb=24,
        good_for=("keywords", "resume_reading", "ats_score", "answers", "cover_letters", "scout"),
        note="The best all-round local model for a 24 GB graphics card or a 32 GB Mac.",
    ),
)


def default_model() -> str:
    return next(m.name for m in RECOMMENDED if m.default)


def recommended_for(use: str) -> list[Recommended]:
    """The recommended models good for one use ("ats_score", "answers"...),
    lightest first."""
    return [m for m in RECOMMENDED if use in m.good_for]


# ---------------------------------------------------------------- where Ollama is


def _same_server(a: str, b: str) -> bool:
    pa, pb = urlsplit(a), urlsplit(b)
    return (pa.hostname, pa.port) == (pb.hostname, pb.port)


def ollama_url(chain: list[Endpoint]) -> str:
    """Ollama's own address (not its /v1): OLLAMA_URL, else the first
    endpoint on Ollama's port, else localhost."""
    env = os.environ.get("OLLAMA_URL", "").strip()
    if env:
        return env.rstrip("/")
    for endpoint in chain:
        parts = urlsplit(endpoint.base_url)
        if parts.port == 11434:
            return f"{parts.scheme}://{parts.netloc}"
    return DEFAULT_OLLAMA_URL


def is_ollama(endpoint: Endpoint, url: str) -> bool:
    return _same_server(endpoint.base_url, url)


def first_is_ollama(chain: list[Endpoint]) -> bool:
    """Whether the chain's first model is the stack's Ollama: a local model,
    often on a CPU, which needs far longer than a hosted one."""
    return bool(chain) and is_ollama(chain[0], ollama_url(chain))


# ---------------------------------------------------------------- the switch

# Local AI is off until a user turns it on (Settings > AI Models). Off, no AI
# feature asks the stack's Ollama: `apply()` drops its endpoints, and a chain
# left empty answers "offline" at once, so features fall back as they do when
# no model answers.
_enabled: bool = False


def enabled() -> bool:
    """The Local AI switch, always off on the live, shared site
    (HIRELOOP_HOSTED): its AI runs on each applicant's own Claude, ChatGPT
    or API key, never on a model the site runs."""
    from app.config import get_settings

    return _enabled and not get_settings().hireloop_hosted


def set_enabled(on: bool) -> None:
    global _enabled
    _enabled = on


# ---------------------------------------------------------------- the chosen model

_chosen: str | None = None


def chosen() -> str | None:
    return _chosen


def set_chosen(model: str | None) -> None:
    global _chosen
    _chosen = model


# Resume reading's own model (Settings > AI Models, "Resume Reading"): None
# reads with the stack's choice above.
_reading: str | None = None


def reading_chosen() -> str | None:
    return _reading


def set_reading(model: str | None) -> None:
    global _reading
    _reading = model


def reading_model() -> str | None:
    """The model resume reading asks on Ollama: its own choice, else the
    stack's."""
    return _reading or _chosen


#: The reasoning effort the stack's Ollama gets when SCOUT_* names none.
OLLAMA_EFFORT = "none"
OLLAMA_TEMPERATURE = 0.2


def apply(chain: list[Endpoint], model: str | None = None) -> list[Endpoint]:
    """`chain` with every Ollama endpoint asking `model` (the saved choice
    when not given) with thinking off unless an effort is set
    (`OLLAMA_EFFORT`) and a low temperature (`OLLAMA_TEMPERATURE`), or
    with no Ollama endpoint while local AI is off.
    Endpoints that are not Ollama are kept as they are; a duplicate made by
    the swap is tried once. The result may be empty (`LLM.offline()`)."""
    url = ollama_url(chain)
    if not _enabled:
        return [e for e in chain if not is_ollama(e, url)]
    model = model if model is not None else _chosen
    out: list[Endpoint] = []
    for endpoint in chain:
        if is_ollama(endpoint, url):
            endpoint = dataclasses.replace(
                endpoint,
                model=model or endpoint.model,
                # Thinking off for the stack's own model unless the env says
                # otherwise (SCOUT_REASONING_EFFORT=low for gpt-oss): a CPU
                # thinking first takes minutes to start a reply. Scout sends
                # no effort when none is set, so a hosted model never gets
                # "none", which Gemini and GPT-5 reject.
                reasoning_effort=endpoint.reasoning_effort or OLLAMA_EFFORT,
                temperature=OLLAMA_TEMPERATURE if endpoint.temperature is None else endpoint.temperature,
            )
        if endpoint not in out:
            out.append(endpoint)
    return out


async def load_chosen(session) -> None:
    """Reads the saved choice into memory. A database that is down leaves
    the env's model in use: the API starts without one."""
    from app.models.ai_settings import AI_Settings

    try:
        row = await session.get(AI_Settings, 1)
    except Exception:
        logger.warning("Could not read ai_settings; using SCOUT_MODEL", exc_info=True)
        return
    set_chosen(row.ollama_model if row else None)
    set_reading(row.reading_model if row else None)
    set_enabled(bool(row and row.local_enabled))


# ---------------------------------------------------------------- talking to Ollama


def _http() -> httpx.AsyncClient:
    """Tests swap this for a MockTransport."""
    return httpx.AsyncClient(timeout=httpx.Timeout(5.0, read=None))


@dataclass
class Installed:
    name: str
    size_bytes: int
    parameter_size: str | None
    quantization: str | None


async def installed(url: str) -> list[Installed]:
    """What Ollama has on disk (GET /api/tags). Raises httpx.HTTPError when
    Ollama is not reachable."""
    async with _http() as client:
        res = await client.get(f"{url}/api/tags", timeout=5.0)
        res.raise_for_status()
        body = res.json()
    out = []
    for m in body.get("models") or []:
        details = m.get("details") or {}
        out.append(
            Installed(
                name=m.get("name") or m.get("model") or "",
                size_bytes=int(m.get("size") or 0),
                parameter_size=details.get("parameter_size"),
                quantization=details.get("quantization_level"),
            )
        )
    return [m for m in out if m.name]


async def version(url: str) -> str | None:
    try:
        async with _http() as client:
            res = await client.get(f"{url}/api/version", timeout=5.0)
            res.raise_for_status()
            return res.json().get("version")
    except (httpx.HTTPError, ValueError):
        return None


def same_model(a: str, b: str) -> bool:
    """`qwen3.5` and `qwen3.5:latest` name one model."""
    def norm(n: str) -> str:
        n = n.lower()
        return n if ":" in n else f"{n}:latest"

    return norm(a) == norm(b)


# ---------------------------------------------------------------- downloads


@dataclass
class Pull:
    model: str
    status: str = "starting"
    completed: int = 0
    total: int = 0
    done: bool = False
    error: str | None = None


_pulls: dict[str, Pull] = {}
_tasks: set[asyncio.Task] = set()


def pulls() -> list[Pull]:
    return list(_pulls.values())


def start_pull(url: str, model: str) -> Pull:
    """Starts downloading `model` into Ollama, or returns the download
    already running. Progress is read with `pulls()`."""
    running = _pulls.get(model)
    if running and not running.done:
        return running
    pull = Pull(model=model)
    _pulls[model] = pull
    task = asyncio.get_running_loop().create_task(_run_pull(url, pull))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return pull


async def _run_pull(url: str, pull: Pull) -> None:
    try:
        async with _http() as client, client.stream(
            "POST", f"{url}/api/pull", json={"model": pull.model, "stream": True}
        ) as res:
            if res.status_code >= 400:
                await res.aread()
                pull.error = _ollama_error(res) or f"Ollama answered {res.status_code}."
                return
            async for line in res.aiter_lines():
                if not line.strip():
                    continue
                try:
                    event = json.loads(line)
                except ValueError:
                    continue
                if event.get("error"):
                    pull.error = str(event["error"])[:300]
                    return
                pull.status = str(event.get("status") or pull.status)[:120]
                if event.get("total"):
                    pull.total = int(event["total"])
                    pull.completed = int(event.get("completed") or 0)
                if pull.status == "success":
                    pull.completed = pull.total
        if pull.status != "success" and not pull.error:
            pull.error = "The download stopped before it finished."
    except httpx.HTTPError as exc:
        pull.error = f"Could not reach Ollama ({type(exc).__name__})."
    except Exception:  # a download must never take the API down
        logger.exception("Ollama pull of %s failed", pull.model)
        pull.error = "The download failed."
    finally:
        pull.done = True


def _ollama_error(res: httpx.Response) -> str | None:
    try:
        return str(res.json().get("error"))[:300] or None
    except ValueError:
        return None
