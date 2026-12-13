"""
Settings > AI Models (docs/ai-models.md): how a user's AI features run, the
stack's local model on Ollama, and the user's own Claude through the MCP
server. The model choice and downloads live in services/local_models.py.

    GET   /applicants/{id}/ai               AISettings: the writer, Ollama's
                                            state, installed and recommended
                                            models, downloads, the Claude token
    PATCH /applicants/{id}/ai               {writer: "local" | "claude"}
    PUT   /applicants/{id}/ai/local         {enabled}: the Local AI switch, off
                                            by default. Off, no AI feature
                                            asks Ollama. One for the stack.
    PUT   /applicants/{id}/ai/local-model   {model}: the model every AI feature
                                            asks on the stack's Ollama; it
                                            must be installed (409 if not).
                                            {model: null} goes back to
                                            SCOUT_MODEL. One for the stack.
    PUT   /applicants/{id}/ai/reading-model {model}: the model resume reading
                                            asks instead (any installed one,
                                            a custom one too); {model: null}
                                            reads with the model above.
    POST  /applicants/{id}/ai/pulls         {model}: starts a download in
                                            Ollama (202); 503 if Ollama is down
    GET   /applicants/{id}/ai/pulls         [PullStatus]: download progress
    PUT   /applicants/{id}/ai/key           {provider, key}: the applicant's
                                            own Anthropic or OpenAI key, for
                                            drafting written answers. Checked
                                            with the provider (422 if it is
                                            turned down), sealed, never sent
                                            back. 503 without SITE_ACCOUNTS_KEY.
    DELETE /applicants/{id}/ai/key          forgets it

Any applicant may change the stack's model: HireLoop is self-hosted, and the
Ollama is the owner's own machine. On the live, shared site
(HIRELOOP_HOSTED) there is no Local AI: the routes that change it answer 409.
"""

import os
import uuid
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.connector import personal
from app.db import get_session
from app.deps import owned_applicant
from app.models.ai_settings import AI_Key, AI_Preference, AI_Settings
from app.models.resume_readings import Resume_Reading
from app.schemas.ai_settings import (
    AISettings,
    APIKeySave,
    APIKeyStatus,
    ClaudeStatus,
    InstalledModel,
    LastReading,
    LocalStatus,
    LocalSwitch,
    ModelChoice,
    PullRequest,
    PullStatus,
    RecommendedModel,
    WriterUpdate,
)
from app.services import ai_keys, local_models, site_secrets
from app.services.models import get_scout_settings

router = APIRouter(tags=["ai"])

_PATH = "/applicants/{applicant_id}/ai"


def self_hosted() -> None:
    """409 on the live, shared site: its Local AI stays off, and no
    applicant changes or downloads a model there."""
    if get_settings().hireloop_hosted:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Local AI isn't available on this site. Connect Claude or ChatGPT, or add your own API key.",
        )


def _memory_gb() -> float | None:
    try:
        return round(os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") / 1024**3, 1)
    except (AttributeError, ValueError, OSError):  # Windows has no sysconf
        return None


async def _local() -> tuple[LocalStatus, list[local_models.Installed]]:
    chain = get_scout_settings().chain()
    url = local_models.ollama_url(chain)
    ollama = [e for e in chain if local_models.is_ollama(e, url)]
    hosted = [urlsplit(e.base_url).hostname or e.base_url for e in chain if e not in ollama]
    env_model = ollama[0].model if ollama else None
    chosen = local_models.chosen()
    reading = local_models.reading_chosen()
    on = local_models.enabled() and bool(ollama)
    try:
        installed = await local_models.installed(url)
        reachable = True
    except (httpx.HTTPError, ValueError):
        installed, reachable = [], False
    return (
        LocalStatus(
            ollama_url=url,
            enabled=local_models.enabled(),
            reachable=reachable,
            version=await local_models.version(url) if reachable else None,
            in_use=bool(ollama),
            env_model=env_model,
            chosen_model=chosen,
            active_model=(chosen or env_model) if on else None,
            reading_model=reading,
            reading_active_model=(reading or chosen or env_model) if on else None,
            hosted=hosted,
            installed=[InstalledModel(**vars(m)) for m in installed],
            server_memory_gb=_memory_gb(),
        ),
        installed,
    )


def _pulls() -> list[PullStatus]:
    return [PullStatus(**vars(p)) for p in local_models.pulls()]


@router.get(_PATH, response_model=AISettings)
async def read_ai_settings(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> AISettings:
    await local_models.load_chosen(session)
    pref = await session.get(AI_Preference, applicant_id)
    local, installed = await _local()
    names = [m.name for m in installed]
    expires = await personal.current(session, applicant_id)
    key = await session.get(AI_Key, applicant_id)
    return AISettings(
        writer=pref.writer if pref else "local",
        hosted=get_settings().hireloop_hosted,
        api_key=APIKeyStatus(provider=key.provider, hint=key.hint, model=ai_keys.model_for(key.provider))
        if key
        else None,
        local=local,
        claude=ClaudeStatus(
            has_token=expires is not None,
            expires_at=expires,
            mcp_url=f"{get_settings().connector_api_url.rstrip('/')}/mcp",
        ),
        recommended=[
            RecommendedModel(
                **{**vars(m), "good_for": list(m.good_for)},
                installed=any(local_models.same_model(m.name, n) for n in names),
            )
            for m in local_models.RECOMMENDED
        ],
        pulls=_pulls(),
        last_reading=await _last_reading(session, applicant_id),
    )


async def _last_reading(session: AsyncSession, applicant_id: uuid.UUID) -> LastReading | None:
    """The applicant's newest resume reading, from the reading log: who read
    it, with which model, and if the rules read it, why."""
    row = (await session.execute(
        select(Resume_Reading)
        .where(Resume_Reading.applicant_id == applicant_id)
        .order_by(Resume_Reading.created_at.desc())
        .limit(1)
    )).scalar_one_or_none()
    if row is None:
        return None
    return LastReading(
        read_by=row.read_by, reason=row.reason,
        model=row.model if row.read_by == "model" else None, at=row.created_at,
    )


@router.patch(_PATH, status_code=status.HTTP_204_NO_CONTENT)
async def update_writer(
    body: WriterUpdate,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    pref = await session.get(AI_Preference, applicant_id)
    if pref is None:
        pref = AI_Preference(applicant_id=applicant_id)
        session.add(pref)
    pref.writer = body.writer
    await session.commit()


async def _installed_name(model: str | None) -> str | None:
    """`model` as Ollama names it, once it is installed: 422 for a name
    that is not one, 503 when Ollama is down, 409 when it is not there."""
    if model is None:
        return None
    if not local_models.MODEL_NAME.match(model):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "That is not a model name.")
    url = local_models.ollama_url(get_scout_settings().chain())
    try:
        names = [m.name for m in await local_models.installed(url)]
    except (httpx.HTTPError, ValueError):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Ollama is not running.")
    match = next((n for n in names if local_models.same_model(model, n)), None)
    if match is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Download the model first.")
    return match


async def _row(session: AsyncSession) -> AI_Settings:
    row = await session.get(AI_Settings, 1)
    if row is None:
        row = AI_Settings(id=1)
        session.add(row)
    return row


@router.put(f"{_PATH}/local", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(self_hosted)])
async def switch_local(
    body: LocalSwitch,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    row = await _row(session)
    row.local_enabled, row.updated_by = body.enabled, applicant_id
    await session.commit()
    local_models.set_enabled(body.enabled)


@router.put(f"{_PATH}/local-model", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(self_hosted)])
async def choose_local_model(
    body: ModelChoice,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    model = await _installed_name(body.model or None)
    row = await _row(session)
    row.ollama_model, row.updated_by = model, applicant_id
    await session.commit()
    local_models.set_chosen(model)


@router.put(f"{_PATH}/reading-model", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(self_hosted)])
async def choose_reading_model(
    body: ModelChoice,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    model = await _installed_name(body.model or None)
    row = await _row(session)
    row.reading_model, row.updated_by = model, applicant_id
    await session.commit()
    local_models.set_reading(model)


@router.post(
    f"{_PATH}/pulls", response_model=PullStatus, status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(self_hosted)],
)
async def start_pull(
    body: PullRequest,
    applicant_id: uuid.UUID = Depends(owned_applicant),
) -> PullStatus:
    if not local_models.MODEL_NAME.match(body.model):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "That is not a model name.")
    url = local_models.ollama_url(get_scout_settings().chain())
    if await local_models.version(url) is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Ollama is not running.")
    return PullStatus(**vars(local_models.start_pull(url, body.model)))


@router.get(f"{_PATH}/pulls", response_model=list[PullStatus])
async def read_pulls(applicant_id: uuid.UUID = Depends(owned_applicant)) -> list[PullStatus]:
    return _pulls()


@router.put(f"{_PATH}/key", response_model=APIKeyStatus)
async def save_api_key(
    body: APIKeySave,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> APIKeyStatus:
    """Saves the applicant's own key, after the provider takes it. Replaces
    any key saved before. The key is never logged or sent back."""
    name = ai_keys.NAMES[body.provider]
    if not ai_keys.looks_right(body.provider, body.key):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"That doesn't look like an {name} API key. It starts with {ai_keys.PREFIXES[body.provider]}.",
        )
    try:
        sealed = ai_keys.seal(body.key, applicant_id, body.provider)
    except site_secrets.KeyMissing:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Saving API keys isn't set up on this server: set SITE_ACCOUNTS_KEY "
            "(selfhost/supabase/generate-keys.sh writes one).",
        ) from None
    try:
        await ai_keys.check(body.provider, body.key)
    except ai_keys.KeyRefused:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"{name} turned down that key.") from None
    except ai_keys.ProviderDown:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, f"Couldn't reach {name} to check the key. Try again."
        ) from None
    row = await session.get(AI_Key, applicant_id)
    if row is None:
        row = AI_Key(applicant_id=applicant_id)
        session.add(row)
    row.provider, row.sealed, row.hint = body.provider, sealed, ai_keys.hint(body.key)
    await session.commit()
    return APIKeyStatus(provider=row.provider, hint=row.hint, model=ai_keys.model_for(row.provider))


@router.delete(f"{_PATH}/key", status_code=status.HTTP_204_NO_CONTENT)
async def forget_api_key(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> None:
    row = await session.get(AI_Key, applicant_id)
    if row is not None:
        await session.delete(row)
        await session.commit()
