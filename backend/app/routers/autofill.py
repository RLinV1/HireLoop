"""
The browser form helper's routes (`extension/` at the repo root): a Chrome
extension that fills job application forms from the student's saved data,
with the student reviewing every field and pressing Submit themselves.

It talks to this API alone, so a self-hosted install needs one address and
one host permission: sign-in goes through here to Supabase Auth rather than
from the browser to Supabase.

GET  /autofill/config          public. {"service": "workit-autofill",
                               "version", "web_url", "sign_in": ["password"]
                               and "google" where it is on}:
                               lets the helper check the address it was given
                               before it sends a password.
POST /autofill/session         {"email", "password"} -> HelperSession. A
                               password sign-in at Supabase Auth (the
                               password grant), answered with its tokens.
                               401 for a wrong email or password; 429 with
                               Retry-After after 5 failures for one email in
                               15 minutes, or 30 from one client address
                               (services/shared_limit.py); 502
                               when Supabase Auth can't be reached; 503 when
                               SUPABASE_URL is unset. An account signed up
                               with Google alone has no password: it sets one
                               on the web app first.
POST /autofill/session/refresh {"refresh_token"} -> HelperSession, the
                               refresh grant; 401 when the token is spent.
POST /autofill/session/logout  Bearer access token -> 204: signs the session
                               out at Supabase Auth, so its refresh token is
                               spent (the extension's Sign out). 502 when
                               Auth can't be reached.
GET  /autofill/me              ?page_url=&resume_kind=&resume_id=
                               HelperData: the profile, the Application
                               answers, the experience bank and the resume a
                               form gets, as that resume shows them: an
                               upload's header details (name, email, phone,
                               place, links) over the profile's, and only that
                               resume's entries and skills (`from_resume`,
                               `bank_from_resume`; docs/extension-resume.md).
                               `gmail_codes`: Fill Verification Codes From
                               Gmail, "on", "off" or null when this server
                               does not offer it. Never reads Gmail.
                               The resume: the one named, else
                               `services/autofill.pick_resume` (tailored to
                               the page's posting, else starred, else the
                               newest upload). Its file is
                               GET /autofill/resumes/{kind}/{id}/file, in
                               routers/autofill_resumes.py).
                               Applicant accounts only (403 otherwise).
POST /autofill/draft           DraftRequest -> DraftReply: a draft answer to
                               one written question, from the facts of the
                               resume the form gets (named, else the page's
                               pick, as /me) and the job page's text, for the student to
                               review and edit. Nothing is saved but the
                               count: one `autofill` AI use, counted only when
                               the model answers in shape (429 at the cap,
                               503 when the model fails). Identity data goes
                               through the model seam's removal like every
                               other model call, so a draft may hold
                               placeholders, listed in `placeholders`.
                               With the applicant's own API key saved
                               (services/ai_keys.py), the draft is written on
                               their key and counts no use. On the live site
                               (HIRELOOP_HOSTED) there is no stack model:
                               without a key it answers 409.

GET  /autofill/ai               HelperAI: which model can write this
                               applicant's answers now (the Settings > AI
                               Models writer, the stack's model answering,
                               their Claude connected, drafts left today),
                               so the extension drafts written questions on
                               its own only when one can. Asks no model and
                               counts no use (services/models.large_ready).
                               `api_key` names the provider of their own
                               saved key; `hosted` is the live site.

POST /autofill/applied          {"page_url"} -> {"job_id", "stage",
                               "applied_at"} or null: this applicant's own
                               application on exactly the job at that address,
                               once applied, interviewing, offer or rejected
                               (queries/applications.applied_to_page; never the
                               bare link, which many postings share). A POST so
                               the address stays out of URLs and logs.

GET  /autofill/cover-letter    ?page_url=&company=&title=&job_id= -> {"letter",
                               "match"}: the newest ready letter for this job
                               (by posting id, else page address, else the
                               same company and title, ignoring case; match
                               "job"), else the applicant's default letter
                               (match "default"), else {"letter": null,
                               "match": null}. Reads only.
POST /autofill/cover-letter    GenerateIn -> Letter (routers/cover_letters.py,
                               POST .../letters/generate for this applicant):
                               the local model writes one now (an `ollama`
                               letter, one `cover_letter` AI use), or the
                               applicant's Claude gets a pending one.
GET  /autofill/cover-letter/{id}/file  ?format=pdf|docx|txt -> the letter's
                               bytes, for a form's file field (the page is
                               never sent a path, only these bytes).

Tracking an application uses POST /jobs/added-by-link with "track_only":
true (routers/applications.py); this router adds no write of its own.
"""

import logging
import uuid
from typing import Any, Literal

import httpx
from fastapi import (
    APIRouter,
    Depends,
    Header,
    HTTPException,
    Query,
    Request,
    Response,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.identity import placeholders_in
from workit_scout.llm import LLM, ScoutUnavailable

from app.client_address import relayed_address
from app.config import get_settings
from app.connector import oauth, personal
from app.db import get_session
from app.deps import get_current_account
from app.models.ai_settings import AI_Key
from app.models.gmail_connection import GmailConnection
from app.models.profiles import Applicant_Profile
from app.queries import cover_letters as letter_queries
from app.queries.applications import applied_to_page
from app.queries.autofill import upload_text
from app.queries.autofill_answers import fetch_bank
from app.routers.cover_letters import generated, letter_file
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.autofill import (
    AppliedJob,
    AppliedPage,
    DraftReading,
    DraftReply,
    DraftRequest,
    HelperAI,
    HelperConfig,
    HelperData,
    HelperResume,
    HelperSession,
    PasswordSignIn,
    RefreshSignIn,
)
from app.schemas.autofill_answers import answers_from_bank
from app.schemas.cover_letters import GenerateIn, Letter, Match
from app.schemas.profile import ApplicantProfileResponse
from app.services import (
    ai_keys,
    ai_writer,
    auto_apply_settings,
    gmail_codes,
    letter_writer,
    local_models,
    picked_resume,
    site_secrets,
)
from app.services import autofill as helper
from app.services.ai_messages import AIMessages
from app.services.bank import bank_response
from app.services.built_resumes import file_name as built_file_name
from app.services.identity import load_identity
from app.services.models import get_large_llm, large_ready
from app.services.resume_contact import Contact, read_contact
from app.services.shared_limit import SharedLimit
from app.services.usage import Feature, count_use, uses_left

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/autofill", tags=["autofill"])

AI = AIMessages(
    spent="You've used today's drafted answers. They reset at midnight UTC.",
    offline="HireLoop AI can't be reached right now. Try again in a minute.",
    lost="HireLoop AI's answer came back in the wrong shape. Try again.",
)

WRONG_PASSWORD = "Wrong email or password."
failed_sign_ins = SharedLimit("sign-in", 5, 900)  # per email: 5 failures / 15 minutes
# Per client address, so one machine can't walk through many emails. Behind a
# reverse proxy every caller shares the proxy's address, so the cap is wide.
failed_sign_ins_by_ip = SharedLimit("sign-in-address", 30, 900)


class AuthUnavailable(Exception):
    """Supabase Auth could not be reached or answered with a server error."""


async def request_tokens(grant: str, body: dict[str, str]) -> tuple[int, dict[str, Any]]:
    """One token request to Supabase Auth: the status and the JSON body.
    The project's public key goes as `apikey` (SUPABASE_ANON_KEY, else the
    service key, which never leaves this server)."""
    settings = get_settings()
    if not settings.supabase_url:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Sign-in isn't set up on this server.")
    key = settings.supabase_anon_key or settings.supabase_service_key or ""
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            res = await client.post(
                f"{settings.supabase_auth_url}/token",
                params={"grant_type": grant},
                json=body,
                headers={"apikey": key, "Authorization": f"Bearer {key}"} if key else {},
            )
    except httpx.HTTPError as exc:
        raise AuthUnavailable() from exc
    if res.status_code >= 500:
        raise AuthUnavailable()
    try:
        data = res.json()
    except ValueError:
        data = {}
    return res.status_code, data if isinstance(data, dict) else {}


def _session(data: dict[str, Any]) -> HelperSession:
    try:
        user = data.get("user") or {}
        return HelperSession(
            access_token=data["access_token"],
            refresh_token=data["refresh_token"],
            expires_at=int(data.get("expires_at") or 0),
            email=user.get("email"),
        )
    except (KeyError, TypeError, ValueError):
        logger.warning("Supabase Auth answered a token request without tokens")
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Sign-in failed. Try again.")


@router.get("/config", response_model=HelperConfig)
async def get_config() -> HelperConfig:
    settings = get_settings()
    ways = ["password", "google"] if settings.google_auth_enabled else ["password"]
    return HelperConfig(web_url=settings.web_url, sign_in=ways)


@router.post("/session", response_model=HelperSession)
async def sign_in(body: PasswordSignIn, request: Request) -> HelperSession:
    key = body.email.lower()
    # As uvicorn resolved it from a trusted proxy's X-Forwarded-For, never
    # the header a client sent (app/client_address.py).
    ip = relayed_address(request, "x-workit-client-ip")
    # Counted as failed until Supabase answers, so guesses sent at once
    # cannot all pass while the first is still out.
    at_ip = await failed_sign_ins_by_ip.begin(ip)
    try:
        at_key = await failed_sign_ins.begin(key)
    except BaseException:
        await failed_sign_ins_by_ip.forgive(at_ip)
        raise
    try:
        code, data = await request_tokens("password", {"email": body.email, "password": body.password})
    except BaseException as exc:
        await failed_sign_ins.forgive(at_key)
        await failed_sign_ins_by_ip.forgive(at_ip)
        if isinstance(exc, AuthUnavailable):
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Sign-in is unavailable right now. Try again.")
        raise
    if code != 200:
        said = str(data.get("error_code") or data.get("error") or "")
        if "not_confirmed" in said:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Confirm your email first, then sign in.")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, WRONG_PASSWORD)
    await failed_sign_ins.succeeded(key)
    await failed_sign_ins_by_ip.forgive(at_ip)
    return _session(data)


@router.post("/session/refresh", response_model=HelperSession)
async def refresh(body: RefreshSignIn) -> HelperSession:
    try:
        code, data = await request_tokens("refresh_token", {"refresh_token": body.refresh_token})
    except AuthUnavailable:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Sign-in is unavailable right now. Try again.")
    if code != 200:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Signed out. Sign in again.")
    return _session(data)


async def revoke_session(access_token: str) -> int:
    """Signs this session out at Supabase Auth (`/logout`, scope local), so
    its refresh token can't be used again. Answers Auth's status."""
    settings = get_settings()
    if not settings.supabase_url:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Sign-in isn't set up on this server.")
    key = settings.supabase_anon_key or settings.supabase_service_key or ""
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            res = await client.post(
                f"{settings.supabase_auth_url}/logout",
                params={"scope": "local"},
                headers={"apikey": key, "Authorization": f"Bearer {access_token}"},
            )
    except httpx.HTTPError as exc:
        raise AuthUnavailable() from exc
    if res.status_code >= 500:
        raise AuthUnavailable()
    return res.status_code


@router.post("/session/logout", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out(authorization: str | None = Header(None)) -> Response:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in.")
    try:
        # A token Auth no longer knows (401/403/404) is signed out already.
        await revoke_session(token.strip())
    except AuthUnavailable:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Sign-out couldn't reach the server's sign-in service.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _applicant(account: AuthenticatedAccount) -> uuid.UUID:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only applicant accounts can fill applications.")
    return account.id


@router.get("/me", response_model=HelperData)
async def get_me(
    page_url: str | None = Query(None, max_length=2000),
    resume_kind: Literal["uploaded", "built"] | None = None,
    resume_id: uuid.UUID | None = None,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> HelperData:
    applicant_id = _applicant(account)
    profile = await session.get(Applicant_Profile, applicant_id)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profile not found")
    picked = await picked_resume.pick(session, applicant_id, resume_kind, resume_id, page_url)
    view = ApplicantProfileResponse.model_validate(profile)
    bank, shown = await picked_resume.bank_for(session, applicant_id, picked)
    resume, taken, from_resume = None, [], False
    if picked is not None:
        filename = picked.name if picked.kind == "uploaded" else built_file_name(picked.name, "pdf")
        resume = HelperResume(id=picked.id, kind=picked.kind, filename=filename, is_default=picked.starred)
        if picked.kind == "uploaded":
            # A built resume's header prints the profile's own details, so only
            # an upload's header can differ from the profile.
            view, taken = _with_contact(view, read_contact(await upload_text(session, applicant_id, picked.id)))
        from_resume = shown is not bank
        bank = shown
    return HelperData(
        applicant_id=applicant_id,
        profile=view,
        answers=answers_from_bank(await fetch_bank(session, applicant_id)),
        bank=helper.with_companies(bank_response(bank)),
        resume=resume,
        web_url=get_settings().web_url,
        from_resume=taken,
        bank_from_resume=from_resume,
        auto_apply=await auto_apply_settings.for_extension(session, applicant_id),
        gmail_codes=gmail_codes.setting(await session.get(GmailConnection, applicant_id)),
    )


def _with_contact(view: ApplicantProfileResponse, contact: Contact) -> tuple[ApplicantProfileResponse, list[str]]:
    """The profile with the resume header's details over its own, and which
    fields that changed."""
    update: dict = {}
    taken: list[str] = []
    if contact.name:
        update.update(full_name=contact.name, first_name=contact.first_name,
                      middle_name=contact.middle_name, last_name=contact.last_name)
        taken.append("name")
    pairs = (("email", "contact_email", contact.email), ("phone", "phone_number", contact.phone),
             ("location", "location", contact.location), ("linkedin_url", "linkedin_url", contact.linkedin_url),
             ("github_url", "github_url", contact.github_url), ("portfolio_url", "portfolio_url", contact.portfolio_url))
    for label, field, value in pairs:
        if value:
            update[field] = value
            taken.append(label)
    # A resume phone written with its own code ("+44 20 ...") says the
    # country itself: the saved code could be another phone's (#305).
    if contact.phone and contact.phone.lstrip().startswith(("+", "00")):
        update["phone_country"] = None
    return view.model_copy(update=update), taken


async def pick_drafter(session: AsyncSession, applicant_id: uuid.UUID, llm: LLM) -> tuple[Any, bool]:
    """Who drafts this applicant's answer, and whether it counts against the
    daily cap. Their own API key comes first: they chose it, and it is theirs
    to spend. Then the stack's model, counted, where the site runs one (a
    self-hosted stack). The live site (HIRELOOP_HOSTED) runs none: 409, and
    the applicant asks Claude or ChatGPT over MCP."""
    row = await session.get(AI_Key, applicant_id)
    if row is not None:
        try:
            return ai_keys.drafter(row.provider, ai_keys.open_sealed(row.sealed, applicant_id, row.provider)), False
        except (ai_keys.KeyBroken, site_secrets.KeyMissing):
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "Your saved API key can't be read anymore. Add it again in AI settings.",
            ) from None
    if get_settings().hireloop_hosted:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "HireLoop AI has no model on this site. Ask Claude or ChatGPT, or add your own API key in AI settings.",
        )
    return llm, True


@router.post("/draft", response_model=DraftReply)
async def draft(
    body: DraftRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    session: AsyncSession = Depends(get_session),
) -> DraftReply:
    applicant_id = _applicant(account)
    left = await uses_left(session, applicant_id, Feature.AUTOFILL)
    drafter, counted = await pick_drafter(session, applicant_id, llm)
    if counted and left <= 0:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, AI.spent)
    profile = await session.get(Applicant_Profile, applicant_id)
    # The resume the form gets (the one picked in the extension, else the
    # page's pick), so the answer uses what the attached resume says.
    picked = await picked_resume.pick(session, applicant_id, body.resume_kind, body.resume_id, body.page_url)
    _, shown = await picked_resume.bank_for(session, applicant_id, picked)
    facts = helper.facts_text(bank_response(shown), profile.headline if profile else None)
    messages = helper.draft_prompt(
        body.question, facts, body.page_text, company=body.company, title=body.title, max_words=body.max_words
    )
    identity = await load_identity(session, account)
    try:
        reading = await drafter.complete_json(messages, DraftReading, identity=identity, max_tokens=4000)
    except ScoutUnavailable as exc:
        detail = str(exc) if isinstance(exc, ai_keys.DraftFailed) else AI.failure(exc)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail) from exc
    if counted:
        await count_use(session, applicant_id, Feature.AUTOFILL)
        await session.commit()
        left -= 1
    written, noted = helper.split_missing(reading.answer)
    answer = helper.trimmed(written, body.max_words)
    return DraftReply(
        answer=answer,
        missing=list(dict.fromkeys(m.strip() for m in [*reading.missing, *noted] if m.strip())),
        placeholders=placeholders_in(answer),
        uses_left=max(0, left),
    )


@router.get("/ai", response_model=HelperAI)
async def ai_status(
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> HelperAI:
    """Which model can write this applicant's answers now (HelperAI). Reads
    only; asks no model, so it spends no AI use."""
    applicant_id = _applicant(account)
    await local_models.load_chosen(session)
    claude = await oauth.added(session, applicant_id) or await personal.current(session, applicant_id) is not None
    key = await session.get(AI_Key, applicant_id)
    hosted = get_settings().hireloop_hosted
    return HelperAI(
        writer=await ai_writer.writer(session, applicant_id),
        local=not hosted and await large_ready(),
        claude=claude,
        drafts_left=max(0, await uses_left(session, applicant_id, Feature.AUTOFILL)),
        api_key=key.provider if key else None,
        hosted=hosted,
    )


@router.post("/applied", response_model=AppliedJob | None)
async def applied(
    body: AppliedPage,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> AppliedJob | None:
    found = await applied_to_page(session, _applicant(account), body.page_url)
    return None if found is None else AppliedJob.model_validate(found)


@router.get("/cover-letter", response_model=Match)
async def find_cover_letter(
    page_url: str | None = Query(None, max_length=2000),
    company: str | None = Query(None, max_length=300),
    title: str | None = Query(None, max_length=300),
    job_id: uuid.UUID | None = None,
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Match:
    """The letter a form's file field should get: this job's, else the default."""
    applicant_id = _applicant(account)
    found = await letter_queries.for_job(
        session, applicant_id, job_id=job_id, page_url=page_url, company=company, title=title)
    kind = "job"
    if found is None:
        found, kind = await letter_queries.default_letter(session, applicant_id), "default"
    if found is None:
        return Match(letter=None, match=None)
    return Match(letter=await letter_writer.view(session, found), match=kind)


@router.post("/cover-letter", response_model=Letter)
async def write_cover_letter(
    body: GenerateIn,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    session: AsyncSession = Depends(get_session),
) -> Letter:
    _applicant(account)
    return await generated(session, account, body, llm)


@router.get("/cover-letter/{letter_id}/file")
async def cover_letter_file(
    letter_id: uuid.UUID,
    format: Literal["pdf", "docx", "txt"] = Query("pdf"),
    account: AuthenticatedAccount = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Response:
    applicant_id = _applicant(account)
    letter = await letter_queries.get_letter(session, applicant_id, letter_id)
    if letter is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cover letter not found")
    return await letter_file(session, letter, format)
