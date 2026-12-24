"""
Server-side request forgery in the one read a stranger can start
(docs/security-audit.md, "SSRF"): GET /company-logos/{domain} is public, and
any signed-in applicant can make a domain "known" by adding a job by link
(services/added_logos.py, own_site), so the website read in
services/company_logos.py must never reach inside the stack. These drive
`_Reader` and `fetch_icon` with httpx's MockTransport and a stand-in DNS:
no network, no database.

services/page_fetch.py, the other read of a URL from outside, has its own
tests (tests/test_page_fetch.py).
"""

import io
import socket

import httpx
import pytest
from PIL import Image

from app.services import company_logos

_OUT = io.BytesIO()
Image.new("RGB", (180, 180), "navy").save(_OUT, "PNG")
PNG = _OUT.getvalue()
PUBLIC = "93.184.216.34"

# What each name resolves to in these tests.
DNS = {
    "acme.example": [PUBLIC],
    "www.acme.example": [PUBLIC],
    "cdn.acme.example": [PUBLIC],
    "internal.example": ["10.0.0.5"],
    "metadata.example": ["169.254.169.254"],
    "loop.example": ["127.0.0.1"],
    "mapped.example": ["::ffff:127.0.0.1"],
    "v6loop.example": ["::1"],
    "split.example": [PUBLIC, "192.168.1.10"],
    # getaddrinfo answers a literal address with itself.
    "127.0.0.1": ["127.0.0.1"],
}


@pytest.fixture(autouse=True)
def _dns(monkeypatch):
    def getaddrinfo(host, port, *args, **kwargs):
        if host not in DNS:
            raise socket.gaierror(f"no such name: {host}")
        return [
            (socket.AF_INET6 if ":" in a else socket.AF_INET, socket.SOCK_STREAM, 6, "", (a, port))
            for a in DNS[host]
        ]

    monkeypatch.setattr(company_logos.socket, "getaddrinfo", getaddrinfo)


class _AllowAll:
    def __init__(self, *args, **kwargs) -> None:
        pass

    def allows(self, url: str) -> bool:
        return True


def _reader(handler) -> company_logos._Reader:
    client = httpx.Client(transport=httpx.MockTransport(handler), follow_redirects=False)
    return company_logos._Reader(client, _AllowAll())


def _redirect(to: str):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.headers["host"] == "acme.example":
            return httpx.Response(302, headers={"location": to})
        raise AssertionError(f"the reader reached {request.url}")

    return handler


@pytest.mark.parametrize(
    "host", ["internal.example", "metadata.example", "loop.example", "mapped.example", "v6loop.example", "split.example"]
)
def test_a_name_that_resolves_inside_the_network_is_refused(host):
    with pytest.raises(company_logos.Refused):
        company_logos._check_host(host)


def test_a_public_name_passes():
    company_logos._check_host("acme.example")


@pytest.mark.parametrize(
    "to",
    [
        "https://internal.example/logo.png",
        "https://metadata.example/latest/meta-data/",
        "http://loop.example/admin",
        "https://mapped.example/",
        "https://acme.example:8443/logo.png",
        "http://acme.example:5432/",
        "file:///etc/passwd",
        "ftp://acme.example/logo.png",
        "gopher://acme.example:70/",
    ],
)
def test_a_redirect_is_checked_like_the_first_address(to):
    assert _reader(_redirect(to)).get("https://acme.example/", company_logos.MAX_BYTES) is None


def test_redirects_stop_after_the_limit():
    hops = []

    def handler(request):
        hops.append(str(request.url))
        return httpx.Response(302, headers={"location": f"/hop{len(hops)}"})

    assert _reader(handler).get("https://acme.example/", company_logos.MAX_BYTES) is None
    assert len(hops) == company_logos.MAX_REDIRECTS + 1


def test_a_body_over_the_limit_is_dropped():
    def handler(request):
        return httpx.Response(200, content=PNG + b"\x00" * company_logos.MAX_BYTES)

    assert _reader(handler).get("https://acme.example/favicon.ico", company_logos.MAX_BYTES) is None


def test_an_icon_link_into_the_network_is_never_read(monkeypatch):
    """The home page names the icons, so it names the hosts read next."""
    seen = []
    page = (
        '<link rel="apple-touch-icon" href="https://internal.example/secret.png">'
        '<link rel="icon" sizes="96x96" href="http://metadata.example/latest/">'
        '<link rel="icon" sizes="64x64" href="https://cdn.acme.example/icon.png">'
    )

    def handler(request):
        seen.append(request.headers["host"])
        if request.headers["host"] == "acme.example" and request.url.path == "/":
            return httpx.Response(200, text=page)
        if request.headers["host"] == "cdn.acme.example":
            return httpx.Response(200, content=PNG)
        return httpx.Response(404)

    real = httpx.Client
    monkeypatch.setattr(company_logos.httpx, "Client", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    monkeypatch.setattr(company_logos, "Robots", _AllowAll)

    assert company_logos.fetch_icon("acme.example") == (PNG, "image/png")
    assert "internal.example" not in seen and "metadata.example" not in seen


@pytest.mark.parametrize("domain", ["localhost", "acme.example/../x", "acme.example:8080", "user@acme.example", "127.0.0.1"])
def test_only_a_plain_public_domain_is_read(domain, monkeypatch):
    def handler(request):
        raise AssertionError(f"the reader reached {request.url}")

    real = httpx.Client
    monkeypatch.setattr(company_logos.httpx, "Client", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    monkeypatch.setattr(company_logos, "Robots", _AllowAll)
    assert company_logos.fetch_icon(domain) is None


def test_the_request_goes_to_the_address_that_was_checked():
    """The connection goes to the address `_check_host` checked, with the
    name kept for TLS and Host, so a domain whose DNS answers a public address
    for the check and 127.0.0.1 a moment later still reaches only the checked
    address (DNS rebinding). The mock sees the pinned address in the URL and
    the name in Host."""
    hosts = []

    def handler(request):
        hosts.append(request.url.host)
        return httpx.Response(200, content=PNG)

    assert _reader(handler).get("https://acme.example/favicon.ico", company_logos.MAX_BYTES) is not None
    assert hosts == [PUBLIC]


def test_robots_txt_is_read_from_the_address_that_was_checked(monkeypatch):
    """robots.txt goes through the same checked, pinned connection as the
    icon: the scraper's urllib fetch resolved the name again, so a domain
    that answered a public address for the check and a private one a moment
    later had its robots.txt read from inside the network."""
    from workit_scraper import web

    monkeypatch.setattr(web, "get", lambda *a, **kw: pytest.fail("robots.txt read without pinning"))
    seen = []

    def handler(request):
        seen.append((request.url.host, request.headers["host"], request.url.path))
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nAllow: /\n")
        return httpx.Response(200, content=PNG)

    reader = company_logos._Reader(httpx.Client(transport=httpx.MockTransport(handler), follow_redirects=False))
    assert reader.get("https://acme.example/favicon.ico", company_logos.MAX_BYTES) is not None
    assert seen == [(PUBLIC, "acme.example", "/robots.txt"), (PUBLIC, "acme.example", "/favicon.ico")]


@pytest.mark.parametrize(
    "to",
    ["https://internal.example/robots.txt", "http://metadata.example/latest/meta-data/", "https://www.acme.example/robots.txt"],
)
def test_a_robots_txt_redirect_leaves_neither_the_origin_nor_the_checks(to, monkeypatch):
    """Like the scraper's own fetch, a robots.txt redirect to another origin
    is refused (read as an unreachable robots.txt), so it never reaches a
    host inside the network either."""
    seen = []

    def handler(request):
        seen.append(request.headers["host"])
        if request.headers["host"] == "acme.example" and request.url.path == "/robots.txt":
            return httpx.Response(302, headers={"location": to})
        return httpx.Response(200, content=PNG)

    reader = company_logos._Reader(httpx.Client(transport=httpx.MockTransport(handler), follow_redirects=False))
    assert reader.get("https://acme.example/favicon.ico", company_logos.MAX_BYTES) is None
    assert seen == ["acme.example"]
    assert reader.trouble == "robots.txt unreachable for acme.example"


def test_a_robots_txt_on_a_name_inside_the_network_is_never_read():
    def handler(request):
        raise AssertionError(f"the reader reached {request.url}")

    reader = company_logos._Reader(httpx.Client(transport=httpx.MockTransport(handler), follow_redirects=False))
    with pytest.raises(OSError):
        reader.robots_txt("https://internal.example/robots.txt")
