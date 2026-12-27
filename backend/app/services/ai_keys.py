"""
An applicant's own AI API key (models/ai_keys.py, docs/ai-models.md): an
Anthropic or OpenAI key they add in Settings > AI Models so the extension's
written answers are drafted on their own account, with no daily cap.

Sealing: AES-256-GCM under a key derived (HKDF-SHA256) from
SITE_ACCOUNTS_KEY, so a deployment needs no second secret and a sealed API
key never opens under the site-password key itself. The associated data is
the owner and the provider, so a sealed key moved to another row does not
open. Unset SITE_ACCOUNTS_KEY: keys can't be saved (503).

Nothing here logs a key, and no exception carries one. A key goes to its
provider and nowhere else; the API never sends one back to a browser.
"""

import asyncio
import os
import uuid
from dataclasses import dataclass
from typing import Literal

import anthropic
import httpx
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from openai import APIConnectionError, APIStatusError, AsyncOpenAI
from pydantic import BaseModel, ValidationError
from workit_scout.identity import Identity
from workit_scout.llm import LLM, ScoutUnavailable
from workit_scout.settings import Endpoint

from app.config import get_settings
from app.services import site_secrets

Provider = Literal["anthropic", "openai"]
PROVIDERS: tuple[Provider, ...] = ("anthropic", "openai")
NAMES: dict[Provider, str] = {"anthropic": "Anthropic", "openai": "OpenAI"}

KEY_VERSION = 1
NONCE_BYTES = 12
# What every key of each provider starts with; a pasted key that doesn't is
# a slip (a Claude.ai session token, a ChatGPT one), turned away unsent.
PREFIXES: dict[Provider, str] = {"anthropic": "sk-ant-", "openai": "sk-"}
OPENAI_URL = "https://api.openai.com/v1"
# Seconds a key check or a draft may take before the provider counts as down.
CHECK_WAIT = 15.0
DRAFT_WAIT = 120.0


def _anthropic_http() -> anthropic.DefaultAsyncHttpxClient | None:
    """The HTTP client Anthropic's SDK uses (it is built on httpx2, which
    only comes with the SDK, so this module never imports it); None builds
    its own. Tests swap this for a MockTransport."""
    return None


def _openai_http() -> httpx.AsyncClient | None:
    """The same for OpenAI's SDK. It is built on httpx2 too but also takes
    an httpx client, which is a declared dependency."""
    return None


class KeyBroken(Exception):
    """A sealed key didn't open: SITE_ACCOUNTS_KEY changed, or the row was altered."""


class KeyRefused(Exception):
    """The provider said the key is not valid (401 or 403)."""


class ProviderDown(Exception):
    """The provider couldn't be reached to check the key."""


class DraftFailed(ScoutUnavailable):
    """A draft on the applicant's own key failed; the message says why, in
    words fit to show them (never the key)."""


def _key() -> bytes:
    """The sealing key, derived from SITE_ACCOUNTS_KEY (site_secrets.KeyMissing when unset)."""
    root = site_secrets.load_key(get_settings().site_accounts_key)
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=b"hireloop ai-keys v1").derive(root)


def _aad(applicant_id: uuid.UUID, provider: Provider) -> bytes:
    return f"ai-key:v{KEY_VERSION}:{applicant_id}:{provider}".encode()


def seal(api_key: str, applicant_id: uuid.UUID, provider: Provider) -> bytes:
    nonce = os.urandom(NONCE_BYTES)
    return nonce + AESGCM(_key()).encrypt(nonce, api_key.encode("utf-8"), _aad(applicant_id, provider))


def open_sealed(sealed: bytes, applicant_id: uuid.UUID, provider: Provider) -> str:
    try:
        nonce, body = bytes(sealed[:NONCE_BYTES]), bytes(sealed[NONCE_BYTES:])
        return AESGCM(_key()).decrypt(nonce, body, _aad(applicant_id, provider)).decode("utf-8")
    except (InvalidTag, ValueError, UnicodeDecodeError):
        raise KeyBroken() from None


def looks_right(provider: Provider, api_key: str) -> bool:
    """Whether `api_key` has the provider's shape: its prefix, no spaces, a
    plausible length. Says nothing of whether the provider takes it."""
    return (
        api_key.startswith(PREFIXES[provider])
        and 20 <= len(api_key) <= 400
        and not any(c.isspace() for c in api_key)
        # An OpenAI-shaped key that is an Anthropic one went in the wrong box.
        and not (provider == "openai" and api_key.startswith(PREFIXES["anthropic"]))
    )


def hint(api_key: str) -> str:
    """The key's last four characters, shown so the applicant knows which key is saved."""
    return api_key[-4:]


def model_for(provider: Provider) -> str:
    s = get_settings()
    return s.ai_key_anthropic_model if provider == "anthropic" else s.ai_key_openai_model


async def check(provider: Provider, api_key: str) -> None:
    """Asks the provider to list its models with `api_key`: free, and it
    proves the key works. KeyRefused on 401/403; ProviderDown otherwise."""
    try:
        if provider == "anthropic":
            async with anthropic.AsyncAnthropic(
                api_key=api_key, max_retries=1, timeout=CHECK_WAIT, http_client=_anthropic_http()
            ) as client:
                await client.models.list(limit=1)
        else:
            async with AsyncOpenAI(
                base_url=OPENAI_URL, api_key=api_key, max_retries=1, timeout=CHECK_WAIT, http_client=_openai_http()
            ) as client:
                await client.models.list()
    except (anthropic.AuthenticationError, anthropic.PermissionDeniedError):
        raise KeyRefused() from None
    except APIStatusError as exc:
        if exc.status_code in (401, 403):
            raise KeyRefused() from None
        raise ProviderDown() from None
    # Both SDKs turn a transport failure (httpx's or httpx2's) into their own
    # APIConnectionError, so httpx2 needs no clause of its own here.
    except (anthropic.APIError, APIConnectionError, httpx.HTTPError):
        raise ProviderDown() from None


# Models that take the server-side fallback: when one declines a request
# (a false positive on a safety check), the API answers on another model
# in the same call instead of stopping.
_FALLBACK_MODELS = ("claude-fable-5", "claude-opus-5", "claude-sonnet-5-5")


def _fallbacks(model: str) -> dict:
    if model.startswith(_FALLBACK_MODELS):
        return {"betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default"}
    return {}


@dataclass
class ClaudeDrafter:
    """Drafts on Anthropic's Messages API with the applicant's key: the same
    `complete_json` the stack's LLM offers, so /autofill/draft asks either.
    Identity data leaves every message first, as the LLM seam does."""

    api_key: str
    model: str

    async def complete_json[T: BaseModel](
        self, messages: list[dict[str, str]], schema: type[T], *, identity: Identity, max_tokens: int | None = None
    ) -> T:
        clean = [{**m, "content": identity.remove(m["content"])} for m in messages]
        system = "\n\n".join(m["content"] for m in clean if m["role"] == "system")
        turns = [m for m in clean if m["role"] != "system"]
        try:
            async with anthropic.AsyncAnthropic(
                api_key=self.api_key, max_retries=1, timeout=DRAFT_WAIT, http_client=_anthropic_http()
            ) as client:
                # Thinking is on for this model and counts toward max_tokens,
                # so the cap is the route's own plus room to think.
                response = await client.beta.messages.create(
                    model=self.model,
                    max_tokens=max(16000, max_tokens or 0),
                    system=system,
                    messages=turns,
                    output_config={"format": {"type": "json_schema", "schema": anthropic.transform_schema(schema)}},
                    **_fallbacks(self.model),
                )
        except (anthropic.AuthenticationError, anthropic.PermissionDeniedError):
            raise DraftFailed("Anthropic turned down your API key. Check it in AI settings.") from None
        except anthropic.RateLimitError:
            raise DraftFailed("Your Anthropic key is out of credit or rate limited. Try again later.") from None
        except anthropic.APIError:
            raise DraftFailed("Anthropic didn't answer. Try again in a minute.") from None
        # Read the stop reason before the text: a declined or cut-off reply
        # has no answer in the draft's shape to check.
        if response.stop_reason == "refusal":
            raise DraftFailed("Claude declined to answer this question. Write this one yourself.")
        if response.stop_reason == "max_tokens":
            raise DraftFailed("Claude's answer was cut off. Try again.")
        text = "".join(b.text for b in response.content if b.type == "text")
        try:
            return schema.model_validate_json(text)
        except ValidationError:
            raise DraftFailed("Claude's answer didn't come back in the right shape. Try again.") from None


SEARCH_WAIT = 90.0
SEARCHES = 6
RESUMES = 3
_NO_ANSWER = "The web search didn't finish. Try again in a minute."


@dataclass(frozen=True)
class WebAnswer:
    text: str
    pages: list[str]


async def _claude_search(api_key: str, model: str, messages: list[dict[str, str]]) -> WebAnswer:
    system = "\n\n".join(m["content"] for m in messages if m["role"] == "system")
    turns: list[dict] = [m for m in messages if m["role"] != "system"]
    pages: list[str] = []
    text = ""
    async with anthropic.AsyncAnthropic(
        api_key=api_key, max_retries=1, timeout=SEARCH_WAIT, http_client=_anthropic_http()
    ) as client:
        for _ in range(RESUMES + 1):
            response = await client.beta.messages.create(
                model=model,
                max_tokens=16000,
                system=system,
                messages=turns,
                output_config={"effort": "low"},
                tools=[{
                    "type": "web_search_20260318", "name": "web_search", "max_uses": SEARCHES,
                    "allowed_callers": ["direct"],
                }],
                **_fallbacks(model),
            )
            for block in response.content:
                if block.type == "web_search_tool_result" and isinstance(block.content, list):
                    pages += [result.url for result in block.content]
            text += "".join(b.text for b in response.content if b.type == "text")
            if response.stop_reason != "pause_turn":
                break
            turns = [*turns, {"role": "assistant", "content": response.content}]
    if response.stop_reason != "end_turn":
        raise DraftFailed(_NO_ANSWER)
    return WebAnswer(text, pages)


async def _openai_search(api_key: str, model: str, messages: list[dict[str, str]]) -> WebAnswer:
    async with AsyncOpenAI(
        base_url=OPENAI_URL, api_key=api_key, max_retries=1, timeout=SEARCH_WAIT, http_client=_openai_http()
    ) as client:
        response = await client.responses.create(
            model=model,
            input=messages,
            tools=[{"type": "web_search"}],
            tool_choice="required",
            reasoning={"effort": "low"},
            include=["web_search_call.action.sources"],
            store=False,
        )
    if response.status != "completed":
        raise DraftFailed(_NO_ANSWER)
    pages = [
        source.url
        for item in response.output if item.type == "web_search_call"
        for source in getattr(item.action, "sources", None) or [] if getattr(source, "url", None)
    ]
    return WebAnswer(response.output_text, pages)


async def search_web(
    provider: Provider, api_key: str, messages: list[dict[str, str]], *, identity: Identity
) -> WebAnswer:
    """The provider's own web search on the applicant's key, with every page it returned."""
    clean = [{**m, "content": identity.remove(m["content"])} for m in messages]
    ask = _claude_search if provider == "anthropic" else _openai_search
    name = NAMES[provider]
    try:
        async with asyncio.timeout(SEARCH_WAIT):
            return await ask(api_key, model_for(provider), clean)
    except TimeoutError:
        raise DraftFailed(_NO_ANSWER) from None
    except (anthropic.APIStatusError, APIStatusError) as exc:
        if exc.status_code in (401, 403):
            raise DraftFailed(f"{name} turned down your API key. Check it in AI settings.") from None
        if exc.status_code == 429:
            raise DraftFailed(f"Your {name} key is out of credit or rate limited. Try again later.") from None
        if exc.status_code == 400:
            raise DraftFailed(f"{name} refused the web search. Check that your account allows web search.") from None
        raise DraftFailed(f"{name} didn't answer. Try again in a minute.") from None
    except (anthropic.APIError, APIConnectionError, httpx.HTTPError):
        raise DraftFailed(f"{name} didn't answer. Try again in a minute.") from None


def drafter(provider: Provider, api_key: str):
    """What drafts written answers with this key: an object with the
    `complete_json` of workit_scout's LLM."""
    if provider == "anthropic":
        return ClaudeDrafter(api_key, model_for("anthropic"))
    # OpenAI speaks the chat-completions format the stack's LLM already
    # uses, structured replies included.
    return LLM([Endpoint(OPENAI_URL, model_for("openai"), api_key, None)])
