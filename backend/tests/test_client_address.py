"""
Which address a request came from (app/client_address.py,
docs/security-audit.md): the per-address brakes on `/autofill/session` and
the uninstall survey must never see an address the client picked.

uvicorn rewrites the client from X-Forwarded-For only for a peer in
FORWARDED_ALLOW_IPS, taking the rightmost address no trusted hop added; the
image used to trust every peer ("*"), and uvicorn then took the leftmost,
which the client writes itself. No network, no database.
"""

import pytest
from starlette.requests import Request
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app import client_address
from app.config import get_settings

STACK = "172.30.0.0/16"
EDGE = "172.30.0.5"


@pytest.fixture
def trusted(monkeypatch):
    def set_to(spec: str) -> None:
        monkeypatch.setenv("FORWARDED_ALLOW_IPS", spec)
        get_settings.cache_clear()

    yield set_to
    get_settings.cache_clear()


def _request(peer: str, **headers: str) -> Request:
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/",
            "headers": [(k.replace("_", "-").encode(), v.encode()) for k, v in headers.items()],
            "client": (peer, 40000),
        }
    )


def test_the_default_trusts_only_this_machine(trusted, monkeypatch):
    monkeypatch.delenv("FORWARDED_ALLOW_IPS", raising=False)
    get_settings.cache_clear()
    assert client_address.is_trusted_hop("127.0.0.1")
    assert not client_address.is_trusted_hop(EDGE)
    assert not client_address.is_trusted_hop("203.0.113.7")


def test_addresses_and_networks_are_trusted(trusted):
    trusted(f"127.0.0.1, {STACK}")
    assert client_address.is_trusted_hop(EDGE)
    assert client_address.is_trusted_hop("127.0.0.1")
    assert not client_address.is_trusted_hop("172.31.0.1")
    assert not client_address.is_trusted_hop("not-an-address")


def test_a_hop_may_name_the_browser_and_a_browser_may_not(trusted):
    trusted(STACK)
    # The web server, straight from the stack's network.
    assert client_address.relayed_address(_request(EDGE, x_workit_client_ip="198.51.100.4"), "x-workit-client-ip") == "198.51.100.4"
    # A browser (as uvicorn resolved it) that set the header itself.
    assert client_address.relayed_address(_request("203.0.113.7", x_workit_client_ip="198.51.100.4"), "x-workit-client-ip") == "203.0.113.7"
    # No header: the request's own address.
    assert client_address.relayed_address(_request(EDGE), "x-workit-client-ip") == EDGE


async def _resolved(trusted_hosts: str, peer: str, forwarded_for: str) -> str:
    seen = {}

    async def app(scope, receive, send):
        seen["client"] = scope["client"][0]

    middleware = ProxyHeadersMiddleware(app, trusted_hosts=trusted_hosts)
    scope = {
        "type": "http",
        "scheme": "http",
        "headers": [(b"x-forwarded-for", forwarded_for.encode())],
        "client": (peer, 40000),
    }
    await middleware(scope, None, None)
    return seen["client"]


@pytest.mark.anyio
async def test_behind_a_trusted_proxy_the_address_it_added_wins():
    """Caddy sets X-Forwarded-For; a proxy that appends (nginx) keeps what the
    client sent on the left. Either way the client's own guess is not used."""
    assert await _resolved(STACK, EDGE, "1.2.3.4") == "1.2.3.4"
    assert await _resolved(STACK, EDGE, "9.9.9.9, 1.2.3.4") == "1.2.3.4"


@pytest.mark.anyio
async def test_an_untrusted_peer_cannot_name_itself():
    assert await _resolved(STACK, "203.0.113.7", "9.9.9.9") == "203.0.113.7"


@pytest.mark.anyio
async def test_trusting_every_peer_lets_the_client_pick():
    """Why the image no longer passes `--forwarded-allow-ips "*"`."""
    assert await _resolved("*", EDGE, "9.9.9.9, 1.2.3.4") == "9.9.9.9"
