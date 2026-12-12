"""
The browser form helper's routes (`extension/` at the repo root): a Chrome
extension that fills job application forms from the student's saved data,
with the student reviewing every field and pressing Submit themselves.

It talks to this API alone, so a self-hosted install needs one address and
one host permission: sign-in goes through here to Supabase Auth rather than
from the browser to Supabase.

GET  /autofill/config          public. {"service": "workit-autofill",
                               "version", "web_url", "sign_in": ["password"]}:
                               lets the helper check the address it was given
                               before it sends a password.
POST /autofill/session         {"email", "password"} -> HelperSession. A
                               password sign-in at Supabase Auth (the
                               password grant), answered with its tokens.
                               401 for a wrong email or password; 429 with
                               Retry-After after 5 failures for one email in
                               15 minutes, or 30 from one client address
                               (services/rate_limit.py, this process's
                               memory); 502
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
                               The resume: the one named, else
                               `services/autofill.pick_resume` (tailored to
                               the page's posting, else starred, else the
                               newest upload). Its file is
                               GET /autofill/resumes/{kind}/{id}/file, in
                               routers/autofill_resumes.py).
                               Applicant accounts only (403 otherwise).
POST /autofill/draft           DraftRequest -> DraftReply: a draft answer to
                               one written question, from the bank's facts
                               and the job page's text, for the student to
                               review and edit. Nothing is saved but the
                               count: one `autofill` AI use, counted only when
                               the model answers in shape (429 at the cap,
                               503 when the model fails). Identity data goes
                               through the model seam's removal like every
                               other model call, so a draft may hold
                               placeholders, listed in `placeholders`.

GET  /autofill/ai               HelperAI: which model can write this
                               applicant's answers now (the Settings > AI
                               Models writer, the stack's model answering,
                               their Claude connected, drafts left today),
                               so the extension drafts written questions on
                               its own only when one can. Asks no model and
                               counts no use (services/models.large_ready).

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

from app.config import get_settings
from app.connector import oauth, personal
from app.db import get_session
from app.deps import get_current_account
from app.models.profiles import Applicant_Profile
from app.queries import cover_letters as letter_queries
from app.queries.autofill import posting_for_page, resume_rows, upload_text
from app.queries.autofill_answers import fetch_bank
from app.routers.cover_letters import generated, letter_file
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.autofill import (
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
from app.services import autofill as helper
from app.services import letter_writer, local_models, tailor_run
from app.services.ai_messages import AIMessages
from app.services.bank import bank_response, load_bank
from app.services.built_resumes import file_name as built_file_name
from app.services.built_resumes import load_choices
from app.services.identity import load_identity
from app.services.models import get_large_llm, large_ready
from app.services.resume_contact import Contact, read_contact
from app.services.resume_contact import bank_for_resume as helper_bank
from app.services.usage import Feature, count_use, uses_left

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/autofill", tags=["autofill"])

AI = AIMessages(
    spent="You've used today's drafted answers. They reset at midnight UTC.",
    offline="The AI can't be reached right now. Try again in a minute.",
    lost="The AI's answer came back in the wrong shape. Try again.",
)

WRONG_PASSWORD = "Wrong email or password."
failed_sign_ins = helper.FailedSignIns()  # per email: 5 failures / 15 minutes
# Per client address, so one machine can't walk through many emails. Behind a
# reverse proxy every caller shares the proxy's address, so the cap is wide.
failed_sign_ins_by_ip = helper.FailedSignIns(limit=30)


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
    return HelperConfig(web_url=get_settings().web_url)


@router.post("/session", response_model=HelperSession)
async def sign_in(body: PasswordSignIn, request: Request) -> HelperSession:
    key = body.email.lower()
    ip = request.client.host if request.client else ""
    failed_sign_ins.check(key)
    failed_sign_ins_by_ip.check(ip)
    try:
        code, data = await request_tokens("password", {"email": body.email, "password": body.password})
    except AuthUnavailable:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Sign-in is unavailable right now. Try again.")
    if code != 200:
        failed_sign_ins.failed(key)
        failed_sign_ins_by_ip.failed(ip)
        said = str(data.get("error_code") or data.get("error") or "")
        if "not_confirmed" in said:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Confirm your email first, then sign in.")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, WRONG_PASSWORD)
    failed_sign_ins.succeeded(key)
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
    rows = await resume_rows(session, applicant_id)
    picked = next((r for r in rows if r.kind == resume_kind and r.id == resume_id), None)
    if picked is None:
        job = await posting_for_page(session, applicant_id, page_url) if page_url else None
        picked = helper.pick_resume(rows, job.id if job is not None else None)
    view = ApplicantProfileResponse.model_validate(profile)
    bank = await load_bank(session, applicant_id, local_to=[picked.id] if picked and picked.kind == "built" else ())
    resume, taken, from_resume = None, [], False
    if picked is not None:
        filename = picked.name if picked.kind == "uploaded" else built_file_name(picked.name, "pdf")
        resume = HelperResume(id=picked.id, kind=picked.kind, filename=filename, is_default=picked.starred)
        if picked.kind == "uploaded":
            # A built resume's header prints the profile's own details, so only
            # an upload's header can differ from the profile.
            view, taken = _with_contact(view, read_contact(await upload_text(session, applicant_id, picked.id)))
            shown = helper_bank(bank, "uploaded", picked.id)
        else:
            choices = await load_choices(session, picked.id)
            shown = helper_bank(
                bank, "built", picked.id,
                {i: c.position for i, c in choices.entries.items() if c.shown},
                {i: c.position for i, c in choices.skills.items() if c.shown},
            )
        from_resume = shown is not bank
        bank = shown
    return HelperData(
        applicant_id=applicant_id,
        profile=view,
        answers=answers_from_bank(await fetch_bank(session, applicant_id)),
        bank=bank_response(bank),
        resume=resume,
        web_url=get_settings().web_url,
        from_resume=taken,
        bank_from_resume=from_resume,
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
    return view.model_copy(update=update), taken


@router.post("/draft", response_model=DraftReply)
async def draft(
    body: DraftRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    session: AsyncSession = Depends(get_session),
) -> DraftReply:
    applicant_id = _applicant(account)
    left = await uses_left(session, applicant_id, Feature.AUTOFILL)
    if left <= 0:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, AI.spent)
    profile = await session.get(Applicant_Profile, applicant_id)
    facts = helper.facts_text(bank_response(await load_bank(session, applicant_id)), profile.headline if profile else None)
    messages = helper.draft_prompt(
        body.question, facts, body.page_text, company=body.company, title=body.title, max_words=body.max_words
    )
    identity = await load_identity(session, account)
    try:
        reading = await llm.complete_json(messages, DraftReading, identity=identity, max_tokens=4000)
    except ScoutUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, AI.failure(exc)) from exc
    await count_use(session, applicant_id, Feature.AUTOFILL)
    await session.commit()
    answer = helper.trimmed(reading.answer, body.max_words)
    return DraftReply(
        answer=answer,
        missing=[m.strip() for m in reading.missing if m.strip()],
        placeholders=placeholders_in(answer),
        uses_left=left - 1,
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
    return HelperAI(
        writer=await tailor_run.writer(session, applicant_id),
        local=await large_ready(),
        claude=claude,
        drafts_left=max(0, await uses_left(session, applicant_id, Feature.AUTOFILL)),
    )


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
