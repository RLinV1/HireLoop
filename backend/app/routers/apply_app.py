"""
Signing the apps and the extension in through the website (docs/auth.md), and
what an application form's own answers fill (Application Info). The rest of
WorkIt's desktop app routes went on 2026-12-27: nothing in HireLoop called them.

POST /apply-app/sign-in  SignInStart {challenge} -> 201 SignInCode {code, expires_in, paste}
     The website's /app-sign-in page, signed in as the student: a one-time
     code bound to the app's PKCE challenge, for 5 minutes. `paste` is true
     only for HireLoop's admins, whose page may show the code to copy.
       403  not a student's account, or a token of the app's web view (a
            stolen web view session must not become an app session).
       429  with Retry-After: 10 sign-ins this hour already.
POST /apply-app/session  SessionTrade {code, verifier} -> AppSession
     The app, with no session yet: a new Supabase session for the code's
     account, once, kept as the app's (app_sessions). The code goes at the
     first try, whatever its verifier.
       400  no code to trade: traded already, expired, or the verifier is
            not the challenge's. The app starts again.
       503  Supabase did not make the session.

The app's web view (D36; docs/auth.md):
POST /apply-app/web-view-code  -> 201 WebViewCode {code, expires_in}
     The app, with its own session: a one-time code, for 60 seconds, that
     signs its web view in to the website (/app-session#code=...).
       401  the token's session is not one HireLoop made for the app (a web
            view's, a browser's, or an app's from before app_sessions):
            the app asks the student to sign in again.
       403  not a student's account.
       429  with Retry-After: 30 this hour already.
POST /apply-app/web-view-session  WebViewTrade {code} -> AppSession
     The website's /app-session route, on its server: a new Supabase
     session for the code's account, once, kept as a web view's, which it
     writes into the web view's cookies. Never the app's own session.
       400  no code to trade: traded already, or past its 60 seconds.
       503  Supabase did not make the session.
"""

import datetime
import json
import math
import re

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import get_current_account, is_owner
from app.models.profiles import Applicant_Profile
from app.queries.autofill_answers import merge_answers
from app.queries.engine_student import engine_student
from app.schemas.apply_app import (
    FACT_KEY,
    AnsweredChange,
    AppSession,
    SavedAnswer,
    SavedAnswers,
    SavedFact,
    SessionTrade,
    SignInCode,
    SignInStart,
    WebViewCode,
    WebViewTrade,
)
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.security import decode_access_token
from app.services import app_sign_in
from app.services.engine_profile import workit_profile
from app.services.workit_fields import workit_field

router = APIRouter(prefix="/apply-app", tags=["apply-app"])


def _student(account: AuthenticatedAccount = Depends(get_current_account)) -> AuthenticatedAccount:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "HireLoop Auto Apply is for job seekers.")
    return account


def _now() -> datetime.datetime:
    return datetime.datetime.now(datetime.UTC)


def _refused(code: int, message: str, wait: float) -> HTTPException:
    return HTTPException(code, message, headers={"Retry-After": str(max(1, math.ceil(wait)))})


# How many Needs you answers a student keeps (fill_profile's answered_questions): far past any real student's.
ANSWERED_MAX = 2_000


@router.patch("/profile", status_code=status.HTTP_204_NO_CONTENT)
async def save_answered(
    body: AnsweredChange,
    account: AuthenticatedAccount = Depends(_student),
    db: AsyncSession = Depends(get_session),
) -> None:
    """What the student answered in Needs you, kept in the engine profile the student brought (fill_profile), under
    HireLoop's own fields, which the extension's fills read too: answers by question (`answered_questions`) and facts
    by dotted key."""
    row = await db.get(Applicant_Profile, account.id)
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profile not found")
    # shortcut: read, change, write the whole column; one student's answers come one at a time from one window.
    facts = json.loads(json.dumps(row.fill_profile or {}))  # a copy, so the column's change is seen
    answered = {**(facts.get("answered_questions") or {}), **body.answered}
    for question in body.remove_answered:
        answered.pop(question, None)
    # Counted after the removals: a profile imported over the cap can still take its Remove.
    if len(answered) > ANSWERED_MAX:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Too many answers kept: remove some first.")
    facts["answered_questions"] = answered
    # A fact one of the website's own fields holds goes into that field (services/workit_fields.py), saved as the
    # website saves it: Application answers through merge_answers, My Profile's phone and links set on the row.
    student = await engine_student(db, account.id, account.email, account.full_name or "") if body.facts else None
    today, to_answers = _now().date().isoformat(), {}
    for key, value in body.facts.items():
        found = workit_field(student, today, key, value)
        if found is None:
            _put(facts, tuple(key.split(".")), value, over=True)
            continue
        where, field, saved = found
        if where == "answers":
            to_answers[field] = saved
            student["answers"] = {**(student.get("answers") or {}), field: saved}
        else:
            setattr(row, field, saved)
            student[field] = saved
        _drop(facts, key.split("."))  # an older copy under the field, which the field wins over
    for key in body.remove_facts:
        _drop(facts, key.split("."))
    if to_answers:
        await merge_answers(db, account.id, to_answers, [])
    row.fill_profile = facts
    await db.commit()


# Never listed as a fact: a file's path is the Mac's, the Needs you answers are listed by question, and sample_data is
# the Test Person's mark. A key the PATCH can't take back (FACT_KEY) is left out too, so every fact shown can be edited.
NOT_FACTS = ("files", "answered_questions", "sample_data")


@router.get("/answered", response_model=SavedAnswers)
async def answered(
    account: AuthenticatedAccount = Depends(_student),
    db: AsyncSession = Depends(get_session),
) -> SavedAnswers:
    """What HireLoop fills from the student's own Fill engine profile and from no field of HireLoop's, for the website's
    Application Info to show and edit through PATCH /apply-app/profile: the Needs you answers, and each fact no HireLoop
    field holds. A fact a HireLoop field holds is left out: that field wins on every form."""
    student = await engine_student(db, account.id, account.email, account.full_name or "")
    if student is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profile not found")
    fill = (student.get("fill") or {}).get("profile") or {}
    held = workit_profile(student, _now().date().isoformat())
    asked = fill.get("answered_questions") if isinstance(fill.get("answered_questions"), dict) else {}
    # Sorted here: JSONB keeps no key order.
    return SavedAnswers(
        answered=[SavedAnswer(question=q, answer=a) for q, a in sorted(asked.items()) if _editable(a, facts=False)],
        facts=sorted((SavedFact(key=".".join(path), value=value) for path, value in _leaves(fill)
                      if path[0] not in NOT_FACTS and re.fullmatch(FACT_KEY, ".".join(path)) and _editable(value)
                      and _lacks(held, path)), key=lambda fact: fact.key),
    )


def _editable(value: object, facts: bool = True) -> bool:
    """Whether the PATCH takes `value` back as it is: text or a list of texts, and for a fact a yes or no or a
    number. An imported Apply profile can hold more (a list of schools), which no form here edits."""
    if isinstance(value, list):
        return all(isinstance(v, str) for v in value)
    return isinstance(value, str) or (facts and isinstance(value, bool | int | float))


def _drop(tree: dict, path: list[str]) -> None:
    """The value at `path` taken out, and each section that leaves empty."""
    head, *rest = path
    if not rest:
        tree.pop(head, None)
    elif isinstance(tree.get(head), dict):
        _drop(tree[head], rest)
        if not tree[head]:
            del tree[head]


def _leaves(tree: dict, at: tuple = ()) -> list[tuple[tuple, object]]:
    """Each value in `tree` by its path of keys: a list is one value."""
    out = []
    for key, value in tree.items():
        if isinstance(value, dict):
            out += _leaves(value, (*at, str(key)))
        elif value not in (None, "", []):
            out.append(((*at, str(key)), value))
    return out


def _lacks(tree: dict, path: tuple) -> bool:
    for key in path:
        if tree in (None, "", [], {}):
            return True
        if not isinstance(tree, dict):
            return False  # a value sits where the path's section would: HireLoop holds something there
        tree = tree.get(key)
    return tree in (None, "", [], {})


def _put(tree: dict, path: tuple, value: object, over: bool = False) -> bool:
    """`value` at `path`; a value where a section belongs blocks it, unless `over` lets the section take its place."""
    for key in path[:-1]:
        if over and not isinstance(tree.get(key), dict):
            tree[key] = {}
        if not isinstance(tree.setdefault(key, {}), dict):
            return False
        tree = tree[key]
    tree[path[-1]] = value
    return True


_bearer = HTTPBearer(auto_error=False)


async def _token_session(credentials: HTTPAuthorizationCredentials | None) -> str | None:
    """The Supabase session the bearer token belongs to (its `session_id`), or None. get_current_account has
    already checked the token; this reads one more claim from it."""
    try:
        session = (await decode_access_token(credentials.credentials)).get("session_id") if credentials else None
    except jwt.InvalidTokenError:
        return None
    return session if isinstance(session, str) and session else None


async def _session_id(credentials: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> str:
    """The Supabase session the token belongs to."""
    session = await _token_session(credentials)
    if session is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sign in from HireLoop Auto Apply.")
    return session


async def _app_session(
    account: AuthenticatedAccount = Depends(_student),
    session_id: str = Depends(_session_id),
    db: AsyncSession = Depends(get_session),
) -> str:
    """The token's session, when HireLoop made it for the app itself (D28, app_sessions). The web view's session and
    every browser's are refused: their traffic is not pinned. A 401, not a 403: the cure is a new sign-in from the
    app (an app signed in before app_sessions existed is on no row), and the app reads a 401 as a login to redo."""
    if await app_sign_in.kind(db, session_id, account.id) != app_sign_in.APP:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in again from HireLoop Auto Apply.",
                            headers={"WWW-Authenticate": "Bearer"})
    return session_id


@router.post("/sign-in", status_code=status.HTTP_201_CREATED)
async def sign_in(
    body: SignInStart,
    account: AuthenticatedAccount = Depends(_student),
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: AsyncSession = Depends(get_session),
) -> SignInCode:
    # The web view never shows /app-sign-in (the app signs in in the default browser, D12), and a web view session
    # read off its unpinned traffic must not become an app session, which downloads the engine.
    session = await _token_session(credentials)
    if session is not None and await app_sign_in.kind(db, session, account.id) == app_sign_in.WEB_VIEW:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Connect HireLoop Auto Apply from your web browser.")
    try:
        code = await app_sign_in.start(db, account.id, body.challenge, _now())
    except app_sign_in.TooMany as e:
        raise _refused(status.HTTP_429_TOO_MANY_REQUESTS, "Too many sign-ins this hour. Try again later.",
                       e.wait) from None
    return SignInCode(code=code, expires_in=int(app_sign_in.CODE_TTL.total_seconds()), paste=is_owner(account))


@router.post("/session")
async def app_session(body: SessionTrade, db: AsyncSession = Depends(get_session)) -> AppSession:
    try:
        return AppSession(**await app_sign_in.trade(db, body.code, body.verifier, _now()))
    except app_sign_in.Over:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "That sign-in is over. Start it again.") from None
    except app_sign_in.NoSession:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "HireLoop could not sign the app in. Try again.") from None


@router.post("/web-view-code", status_code=status.HTTP_201_CREATED)
async def web_view_code(
    account: AuthenticatedAccount = Depends(_student),
    _app: str = Depends(_app_session),
    db: AsyncSession = Depends(get_session),
) -> WebViewCode:
    try:
        code = await app_sign_in.start_web_view(db, account.id, _now())
    except app_sign_in.TooMany as e:
        raise _refused(status.HTTP_429_TOO_MANY_REQUESTS, "HireLoop Auto Apply opened HireLoop too many times this hour. "
                       "Try again later.", e.wait) from None
    return WebViewCode(code=code, expires_in=int(app_sign_in.WEB_VIEW_CODE_TTL.total_seconds()))


@router.post("/web-view-session")
async def web_view_session(body: WebViewTrade, db: AsyncSession = Depends(get_session)) -> AppSession:
    try:
        return AppSession(**await app_sign_in.trade_web_view(db, body.code, _now()))
    except app_sign_in.Over:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "That link to HireLoop is over. Open HireLoop again from HireLoop Auto Apply.") from None
    except app_sign_in.NoSession:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "HireLoop could not sign you in. Try again.") from None
