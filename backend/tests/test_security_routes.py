"""
Every route's door (docs/security-audit.md, "Authorization"). The rules are
backend/app/routers/CLAUDE.md's: a protected route depends on
`get_current_account` (or a guard built on it), a path with an
`applicant_id` is checked against the token's account, and a public route is
public on purpose. These read app.main's routes and their dependencies, as
tests/test_model_sizes.py does, and call each protected route once with no
token. No database and no model: every refusal here happens before a query.

A new route that is public on purpose goes in PUBLIC with its reason. A new
route under /applicants/{applicant_id} uses `owned_applicant` or calls
`assert_applicant_owns` first.
"""

import inspect
import re
import uuid

import httpx
import pytest
from fastapi.routing import APIRoute
from starlette.middleware.cors import CORSMiddleware

from app import deps
from app.connector.server import ROUTES as CONNECTOR_ROUTES
from app.main import app

pytestmark = pytest.mark.anyio

# Each of these verifies the Bearer token itself (app/deps.py). The guards
# built on get_current_account (owned_applicant, get_admin,
# get_company_member, apply_app's _student) are found through it.
SIGNED_IN = {deps.get_current_account, deps.get_verified_identity, deps.token_applicant}
# Read a token when one is sent, never 401 (routers/CLAUDE.md).
OPTIONAL = {deps.get_signed_in_applicant, deps.get_signed_in_applicant_id}

# Public on purpose: (method, path) and why.
PUBLIC = {
    ("GET", "/health"): "liveness and the server clock (KAN-1027)",
    ("GET", "/health/db"): "database reachability; numbers only on ?timing=true",
    ("POST", "/auth/signup"): "makes the account; Turnstile and Auth's own limits",
    ("GET", "/autofill/config"): "the extension checks an address is a HireLoop API",
    ("POST", "/autofill/session"): "password sign-in, rate limited (services/shared_limit.py)",
    ("POST", "/autofill/session/refresh"): "trades a refresh token at Auth",
    ("POST", "/autofill/session/logout"): "revokes the Bearer token it is sent at Auth",
    ("POST", "/apply-app/session"): "trades a one-time code and PKCE verifier",
    ("POST", "/apply-app/web-view-session"): "trades a one-time code",
    ("GET", "/app-contract"): "the Jobs page's filter names and choices; nothing about a user",
    ("GET", "/company-logos/{domain}"): "an <img> sends no token; only domains a posting names",
    ("GET", "/extension/config"): "the extension's remote off switch",
    ("GET", "/gmail/oauth/callback"): "Google's redirect; the state names the applicant",
    ("GET", "/waitlist"): "whether sign-up is invite-only; nothing about a user",
    ("POST", "/waitlist"): "a request to join, capped per sender and network, same answer for a known email",
    ("POST", "/waitlist/confirm"): "needs the random token mailed to the address it confirms",
    ("POST", "/uninstall-answers"): "anonymous survey, capped per sender and per day",
    ("GET", "/jobs/count"): "the public Jobs page",
    ("GET", "/jobs/search-facts"): "the public Jobs page",
    ("GET", "/jobs/roles"): "the public Jobs page",
    ("GET", "/jobs/locations"): "the public Jobs page",
    ("GET", "/jobs/facets"): "the public Jobs page",
    ("GET", "/jobs/{job_id}/requirements"): "a listed posting only (services/postings.py)",
    ("GET", "/jobs/{job_id}/company"): "a listed posting only (services/postings.py)",
    ("GET", "/jobs/{job_id}"): "a listed posting only (queries/jobs/listings.py)",
    ("GET", "/companies"): "companies of listed postings only, as the Jobs page",
    ("GET", "/companies/{key}"): "a company with a listed posting only (queries/companies.py)",
}

# Under /applicants/{applicant_id} but readable by any signed-in account, on
# purpose: (method, path) and why.
ANY_APPLICANT = {
    ("GET", "/applicants/{applicant_id}/avatar"): "any signed-in account may see a profile photo",
}


@pytest.fixture(autouse=True)
def _no_stand_in_account():
    """The real token checks, even if another test left an override behind.
    Only the account dependencies: conftest's stand-in model stays."""
    guards = SIGNED_IN | OPTIONAL | {deps.owned_applicant, deps.get_admin, deps.get_company_member}
    kept = {dep: app.dependency_overrides.pop(dep) for dep in list(app.dependency_overrides) if dep in guards}
    yield
    app.dependency_overrides.update(kept)


def _calls(route: APIRoute) -> set:
    """Every dependency callable under `route`, however deep."""
    found, stack = set(), [route.dependant]
    while stack:
        dependant = stack.pop()
        if dependant.call is not None:
            found.add(dependant.call)
        stack.extend(dependant.dependencies)
    return found


def _flat() -> list:
    """Every route the app serves, with included routers opened up. Since
    FastAPI 0.141 an included router stays one entry in `app.routes`; its
    routes, with the prefix and the router's dependencies applied, come from
    `effective_route_contexts()`."""
    flat = []
    for route in app.routes:
        contexts = getattr(route, "effective_route_contexts", None)
        flat.extend(contexts() if contexts else [route])
    return flat


def _is_api(route) -> bool:
    """An APIRoute, or an included router's route built from one."""
    return isinstance(route, APIRoute) or isinstance(getattr(route, "original_route", None), APIRoute)


def _routes() -> list[tuple[str, str, APIRoute]]:
    return sorted(
        ((method, route.path, route) for route in _flat() if _is_api(route) for method in route.methods),
        key=lambda r: (r[1], r[0]),
    )


ROUTES = _routes()


def test_the_route_list_is_not_empty():
    """If FastAPI changes how it keeps routes again, every check below would
    pass on an empty list."""
    assert len(ROUTES) > 100
def _optional_only(route) -> bool:
    """Reads a token when one is sent, and never requires one."""
    calls = _calls(route)
    return bool(calls & OPTIONAL) and not calls & SIGNED_IN


PROTECTED = [(m, p, r) for m, p, r in ROUTES if (m, p) not in PUBLIC and not _optional_only(r)]


def test_every_route_needs_an_account_unless_it_is_public_on_purpose():
    open_doors = [
        f"{method} {path}"
        for method, path, route in ROUTES
        if (method, path) not in PUBLIC and not (_calls(route) & (SIGNED_IN | OPTIONAL))
    ]
    assert open_doors == [], "Routes with no account check; add one, or list the route in PUBLIC with a reason"


def test_every_public_route_still_exists():
    """A stale PUBLIC entry would let a new route take its path unchecked."""
    present = {(method, path) for method, path, _ in ROUTES}
    assert set(PUBLIC) <= present, set(PUBLIC) - present


def test_a_token_read_when_sent_never_authorizes_a_write():
    writes = [
        f"{method} {path}"
        for method, path, route in ROUTES
        if _optional_only(route) and method != "GET"
    ]
    assert writes == []


def test_every_applicant_path_is_checked_against_the_token():
    """routers/CLAUDE.md: a path with an applicant_id is checked against the
    token's account before anything else runs. Either the route depends on
    owned_applicant / token_applicant, or its body calls
    assert_applicant_owns."""
    unchecked = []
    for method, path, route in ROUTES:
        if "{applicant_id}" not in path or (method, path) in ANY_APPLICANT:
            continue
        if _calls(route) & {deps.owned_applicant, deps.token_applicant}:
            continue
        if "assert_applicant_owns(" in inspect.getsource(route.endpoint):
            continue
        unchecked.append(f"{method} {path}")
    assert unchecked == []


def test_admin_and_company_routes_use_their_guards():
    wrong = []
    for method, path, route in ROUTES:
        calls = _calls(route)
        if path.startswith("/admin/") and deps.get_admin not in calls:
            wrong.append(f"{method} {path} lacks get_admin")
        if path.startswith("/company/") and deps.get_company_member not in calls:
            wrong.append(f"{method} {path} lacks get_company_member")
    assert wrong == []


def test_only_the_connector_and_the_docs_are_served_outside_fastapi_routes():
    """The MCP SDK's routes (/mcp and its OAuth endpoints) check their own
    tokens (tests/test_connector.py). Anything else outside an APIRoute would
    skip every check above."""
    others = {route.path for route in _flat() if not _is_api(route)}
    connector = {route.path for route in CONNECTOR_ROUTES}
    docs = {app.openapi_url, app.docs_url, app.redoc_url, app.swagger_ui_oauth2_redirect_url}
    assert others - connector - docs == set()


def test_no_cors_policy_opens_the_api_to_every_origin():
    """The API sends no CORS headers today, so a web page on another origin
    can't read its answers (the extension's host permission and the Next
    server don't need them). A CORS middleware added later must name its
    origins, never "*", above all with credentials."""
    for middleware in app.user_middleware:
        if middleware.cls is CORSMiddleware:
            options = middleware.kwargs
            assert "*" not in options.get("allow_origins", ()), options
            assert not options.get("allow_origin_regex"), options


def _concrete(path: str) -> str:
    return re.sub(r"\{[^}]+\}", str(uuid.uuid4()), path)


@pytest.mark.parametrize(
    ("method", "path"), [(m, p) for m, p, _ in PROTECTED], ids=[f"{m} {p}" for m, p, _ in PROTECTED]
)
async def test_a_protected_route_answers_401_with_no_token(method, path):
    """The dependency runs before the body, the path's ids and any query, so
    a missing token is a 401 whatever else the request lacks."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        body = {} if method in {"POST", "PUT", "PATCH"} else None
        res = await client.request(method, _concrete(path), json=body)
    assert res.status_code == 401, res.text
