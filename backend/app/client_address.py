"""
Which address a request came from, for the per-address brakes
(`/autofill/session`, the uninstall survey's per-sender cap).

uvicorn rewrites `request.client` from X-Forwarded-For only when the
connection comes from an address in FORWARDED_ALLOW_IPS (`Settings.
forwarded_allow_ips`; uvicorn reads the same variable itself,
`selfhost/api.Dockerfile`), and then takes the rightmost address that no
trusted hop added. Every proxy in the stack (Caddy, nginx) sets or appends the
address it saw, so `request.client.host` is the browser's address behind a
trusted proxy and the peer's own otherwise: never a value the client picked.
Until 2026-12-13 the image trusted every peer (`*`), and uvicorn then took the
leftmost address, which a client sends itself.

A hop that names the browser in a header of its own (the web server's
`x-workit-client-ip`) is believed only when the request came straight from a
trusted hop: after uvicorn's rewrite `request.client` is then still that hop.
A request relayed by a proxy from a browser arrives as the browser's address,
so a browser that sets the header itself is not believed.
"""

from __future__ import annotations

import ipaddress
from functools import lru_cache

from fastapi import Request

from app.config import get_settings

Network = ipaddress.IPv4Network | ipaddress.IPv6Network


@lru_cache(maxsize=4)
def _trusted(spec: str) -> tuple[bool, tuple[Network, ...]]:
    """`(trusts every peer, networks)` from FORWARDED_ALLOW_IPS's text. An
    entry that is not an address or network (uvicorn also takes a socket
    path) trusts no IP peer."""
    entries = [entry.strip() for entry in spec.split(",") if entry.strip()]
    networks: list[Network] = []
    for entry in entries:
        try:
            networks.append(ipaddress.ip_network(entry, strict=False))
        except ValueError:
            continue
    return "*" in entries, tuple(networks)


def is_trusted_hop(host: str) -> bool:
    """Whether `host` is one of the proxy hops in FORWARDED_ALLOW_IPS."""
    every, networks = _trusted(get_settings().forwarded_allow_ips)
    if every:
        return True
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return False
    return any(address in network for network in networks)


def client_address(request: Request) -> str:
    """The client's address as uvicorn resolved it ("" when unknown)."""
    return request.client.host if request.client else ""


def relayed_address(request: Request, header: str) -> str:
    """The address a trusted hop names in `header`, else the client's own."""
    own = client_address(request)
    named = request.headers.get(header, "").strip()
    if named and own and is_trusted_hop(own):
        return named
    return own
