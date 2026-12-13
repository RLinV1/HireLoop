"""
Token checks that must refuse (docs/security-audit.md, "Authentication").
app/security.py's `decode_access_token` and app/deps.py's guards, with real
ES256 tokens signed by a key made here and only the JWKS lookup stood in, as
tests/test_token_clock.py does. No database: every refusal here happens
before the account's row is read.
"""

import base64
import hashlib
import hmac
import json
import time
import uuid
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from app import deps, security

pytestmark = pytest.mark.anyio

ISSUER = "https://example.supabase.co/auth/v1"
KEY = ec.generate_private_key(ec.SECP256R1())
APPLICANT = "00000000-0000-0000-0000-000000000001"


@pytest.fixture(autouse=True)
def _keys(monkeypatch):
    client = SimpleNamespace(get_signing_key_from_jwt=lambda token: SimpleNamespace(key=KEY.public_key()))
    monkeypatch.setattr(security, "_jwks_client", lambda: client)
    monkeypatch.setattr(security, "get_settings", lambda: SimpleNamespace(supabase_auth_url=ISSUER))


def _claims(**changes) -> dict:
    now = int(time.time())
    claims = {
        "sub": APPLICANT,
        "aud": "authenticated",
        "iss": ISSUER,
        "iat": now,
        "exp": now + 3600,
        "email": "student@example.com",
        "app_metadata": {"account_type": "applicant"},
    }
    claims.update(changes)
    return {k: v for k, v in claims.items() if v is not None}


def _token(key=KEY, algorithm="ES256", **changes) -> str:
    return jwt.encode(_claims(**changes), key, algorithm=algorithm)


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _hs256_with_the_public_key() -> str:
    """The "alg confusion" token: HS256, keyed with the server's public key
    as if it were a shared secret. Built by hand: PyJWT refuses to make one."""
    secret = KEY.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    head = _b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    body = _b64(json.dumps(_claims()).encode())
    signature = hmac.new(secret, f"{head}.{body}".encode(), hashlib.sha256).digest()
    return f"{head}.{body}.{_b64(signature)}"


def _tampered() -> str:
    """A real token with its payload changed to another account and type."""
    head, _, signature = _token().split(".")
    body = _b64(json.dumps(_claims(sub=str(uuid.uuid4()), app_metadata={"account_type": "company"})).encode())
    return f"{head}.{body}.{signature}"


async def test_a_good_token_passes():
    assert (await security.decode_access_token(_token()))["sub"] == APPLICANT


@pytest.mark.parametrize(
    "token",
    [
        pytest.param(_token(iss="https://evil.example/auth/v1"), id="wrong-issuer"),
        pytest.param(_token(aud="anon"), id="anon-audience"),
        pytest.param(_token(aud=None), id="no-audience"),
        pytest.param(_token(exp=None), id="no-expiry"),
        pytest.param(_token(sub=None), id="no-subject"),
        pytest.param(_token(iss=None), id="no-issuer"),
        pytest.param(_token(iat=int(time.time()) - 7200, exp=int(time.time()) - 3600), id="expired-an-hour-ago"),
        pytest.param(_token(key=ec.generate_private_key(ec.SECP256R1())), id="another-key"),
        pytest.param(jwt.encode(_claims(), None, algorithm="none"), id="alg-none"),
        pytest.param(_hs256_with_the_public_key(), id="hs256-alg-confusion"),
        pytest.param(_tampered(), id="tampered-payload"),
        pytest.param("not.a.token", id="garbage"),
    ],
)
async def test_a_bad_token_is_refused(token):
    with pytest.raises(jwt.InvalidTokenError):
        await security.decode_access_token(token)


async def test_an_unknown_key_id_is_an_invalid_token(monkeypatch):
    def unknown(token):
        raise jwt.PyJWKClientError("Unable to find a signing key that matches")

    monkeypatch.setattr(security, "_jwks_client", lambda: SimpleNamespace(get_signing_key_from_jwt=unknown))
    with pytest.raises(jwt.InvalidTokenError):
        await security.decode_access_token(_token())


def test_the_shared_secret_scheme_is_never_accepted():
    """backend/CLAUDE.md, Auth: only ES256 and RS256. HS256 would let anyone
    holding the legacy secret mint a token."""
    assert set(security._ALGORITHMS) == {"ES256", "RS256"}


def _bearer(token: str) -> HTTPAuthorizationCredentials:
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)


async def _refused(call) -> int:
    with pytest.raises(HTTPException) as caught:
        await call
    return caught.value.status_code


async def test_get_current_account_answers_401_with_no_header():
    assert await _refused(deps.get_current_account(credentials=None, db=None)) == 401


@pytest.mark.parametrize(
    "token",
    [
        pytest.param(_token(app_metadata=None), id="no-account-type"),
        # user_metadata is the user's to edit: it never names the account type.
        pytest.param(_token(app_metadata=None, user_metadata={"account_type": "applicant"}), id="type-in-user-metadata"),
        pytest.param(_token(app_metadata={"account_type": "admin"}), id="unknown-type"),
        pytest.param(_token(sub="not-a-uuid"), id="subject-not-a-uuid"),
        pytest.param(_token(iss="https://evil.example/auth/v1"), id="wrong-issuer"),
        pytest.param(_hs256_with_the_public_key(), id="hs256-alg-confusion"),
    ],
)
async def test_get_current_account_answers_401_for_a_token_it_cannot_trust(token):
    # db=None: a refusal must come before the account's row is read.
    assert await _refused(deps.get_current_account(credentials=_bearer(token), db=None)) == 401


async def test_the_render_route_guard_refuses_another_applicants_path():
    other = uuid.uuid4()
    assert await _refused(deps.token_applicant(applicant_id=other, credentials=_bearer(_token()))) == 403
    assert await deps.token_applicant(applicant_id=uuid.UUID(APPLICANT), credentials=_bearer(_token())) == uuid.UUID(APPLICANT)


async def test_the_render_route_guard_refuses_a_company_token():
    company = _token(app_metadata={"account_type": "company"})
    assert await _refused(deps.token_applicant(applicant_id=uuid.UUID(APPLICANT), credentials=_bearer(company))) == 403


@pytest.mark.parametrize(
    "token",
    [
        pytest.param(None, id="no-token"),
        pytest.param(_token(app_metadata={"account_type": "company"}), id="company"),
        pytest.param(_token(iss="https://evil.example/auth/v1"), id="wrong-issuer"),
        pytest.param(_token(app_metadata=None, user_metadata={"account_type": "applicant"}), id="type-in-user-metadata"),
    ],
)
async def test_a_public_page_sees_no_applicant_for_a_token_it_cannot_trust(token):
    credentials = _bearer(token) if token else None
    assert await deps.get_signed_in_applicant_id(credentials=credentials) is None


async def test_a_public_page_sees_the_applicant_of_a_good_token():
    assert await deps.get_signed_in_applicant_id(credentials=_bearer(_token())) == uuid.UUID(APPLICANT)


async def test_oauth_status_needs_an_email_in_the_token():
    assert await _refused(deps.get_verified_identity(credentials=_bearer(_token(email=None)))) == 401
