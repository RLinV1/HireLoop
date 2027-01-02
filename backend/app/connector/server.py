"""
The connector (KAN-377): HireLoop's remote MCP server, which a student adds to
their own Claude. It runs inside this API on the official MCP Python SDK
(MCPServer, Streamable HTTP), at <api>/mcp, with HireLoop as its own OAuth
authorization server (app/connector/oauth.py). backend/CLAUDE.md, "The
connector", has the design.

Stateless, JSON answers: each call is one HTTP request with no session kept
in memory, so it works on a serverless function and across containers.

The SDK serves its OAuth endpoints at the issuer's root (/authorize,
/token, /register, /revoke, /.well-known/...), so `ROUTES` adds each of
its paths to the API's router by name, never a catch-all mount, which
would answer 404 for a FastAPI route called with the wrong method.
"""

import contextlib
from collections.abc import AsyncIterator

from mcp.server.auth.settings import (
    AuthSettings,
    ClientRegistrationOptions,
    RevocationOptions,
)
from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route
from starlette.types import Receive, Scope, Send

from app.client_address import client_address
from app.config import get_settings
from app.connector import briefs, hireloop, style, tools
from app.connector.oauth import SCOPE, Provider
from app.services.rate_limit import FailedAttempts as Brake

NAME = "HireLoop"

# /register and /authorize need no sign-in, and each call keeps a row
# (a client, a sign-in), so one address gets only so many. Setting up Claude
# or ChatGPT takes one of each. /authorize comes from the student's browser;
# /register comes from Claude's or ChatGPT's own servers, which many students
# share, so its limit is the higher one (the client cap, oauth.MAX_CLIENTS,
# bounds the rows anyway). Per process, like the other brakes.
registrations = Brake(limit=60, window_seconds=3600)
sign_in_starts = Brake(limit=30, window_seconds=600)


def build_server() -> MCPServer:
    api = get_settings().connector_api_url.rstrip("/")
    return MCPServer(
        NAME,
        title="HireLoop",
        description="Your self-hosted HireLoop: your profile and experience, the application questions you send "
        "from the browser extension, and the answers and cover letters you save for them.",
        instructions=hireloop.SERVER_INSTRUCTIONS,
        website_url=get_settings().connector_web_url,
        auth_server_provider=Provider(),
        auth=AuthSettings(
            issuer_url=api,
            resource_server_url=f"{api}/mcp",
            # Tokens are HireLoop's own and reach /mcp only; nothing else
            # accepts them, so there is no other resource to keep them from.
            validate_token_resource=False,
            required_scopes=[SCOPE],
            client_registration_options=ClientRegistrationOptions(
                enabled=True, valid_scopes=[SCOPE], default_scopes=[SCOPE]
            ),
            revocation_options=RevocationOptions(enabled=True),
        ),
    )


server = build_server()
hireloop.register(server)
if get_settings().connector_legacy_tools:
    tools.register(server)
    briefs.register(server)
    style.register(server)


def _app():
    return server.streamable_http_app(
        streamable_http_path="/mcp",
        stateless_http=True,
        json_response=True,
        # Every call carries a token, and the self-hosted API is reached by
        # many names (localhost, the compose name, a LAN address), so the
        # Host check would refuse legitimate ones.
        transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
    )


class _Connector:
    """The SDK's ASGI app, made again each time the API starts: its session
    manager runs once per instance, and tests start the API once per test."""

    def __init__(self) -> None:
        self.app = None

    @contextlib.asynccontextmanager
    async def running(self) -> AsyncIterator[None]:
        self.app = _app()
        # A restart forgets, as every in-process brake does.
        registrations.reset()
        sign_in_starts.reset()
        async with server.session_manager.run():
            yield
        self.app = None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if self.app is None:
            raise RuntimeError("The connector runs only inside the API's lifespan (app/main.py).")
        brake = _brake_for(scope)
        if brake is not None:
            address = client_address(Request(scope))
            # Checked and counted with no await between, so calls sent at
            # once can't all pass the check before any is counted.
            wait = brake.retry_after(address)
            if wait:
                await JSONResponse(
                    {"error": "slow_down", "error_description": "Too many tries from this address. Wait and try again."},
                    status_code=429, headers={"Retry-After": str(wait)},
                )(scope, receive, send)
                return
            brake.failed(address)
        await self.app(scope, receive, send)


def _brake_for(scope: Scope) -> Brake | None:
    if scope["type"] != "http" or scope["method"] == "OPTIONS":
        return None
    return {"/register": registrations, "/authorize": sign_in_starts}.get(scope["path"])


connector = _Connector()
# Every path the SDK's app answers, sent to it whole (Route keeps the path).
ROUTES = [Route(route.path, endpoint=connector) for route in _app().routes]
