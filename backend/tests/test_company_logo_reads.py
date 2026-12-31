"""How app/services/company_logos.py reads a company website's icon: a site
it could not reach just now is `Unreachable` (asked again soon), a site that
answered with no icon is a miss (asked again in a week), and every request
goes to the address that was checked. httpx's MockTransport and a stand-in
DNS: no network, no database."""

import io
import socket
import struct

import httpx
import pytest
from PIL import Image

from app.services import company_logos


def _png(side: int) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (side, side), "navy").save(out, "PNG")
    return out.getvalue()


PNG = _png(180)
PUBLIC = "93.184.216.34"
DNS = {"acme.example": [PUBLIC], "www.acme.example": [PUBLIC]}


@pytest.fixture(autouse=True)
def _dns(monkeypatch):
    def getaddrinfo(host, port, *args, **kwargs):
        if host not in DNS:
            raise socket.gaierror(f"no such name: {host}")
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (a, port)) for a in DNS[host]]

    monkeypatch.setattr(company_logos.socket, "getaddrinfo", getaddrinfo)


class _AllowAll:
    def __init__(self, *args, **kwargs) -> None:
        pass

    def allows(self, url: str) -> bool:
        return True


def _serve(monkeypatch, handler, *, robots: bool = False) -> list[httpx.Request]:
    """Route fetch_icon's client through `handler`; returns what it asked.
    `robots=True` keeps the real robots.txt check, read through `handler` too."""
    seen: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return handler(request)

    real = httpx.Client
    monkeypatch.setattr(company_logos.httpx, "Client", lambda **kw: real(transport=httpx.MockTransport(record), **kw))
    if not robots:
        monkeypatch.setattr(company_logos, "Robots", _AllowAll)
    return seen


def test_a_site_that_times_out_is_unreachable_not_a_miss(monkeypatch):
    def handler(request):
        raise httpx.ConnectTimeout("too slow", request=request)

    _serve(monkeypatch, handler)
    with pytest.raises(company_logos.Unreachable):
        company_logos.fetch_icon("acme.example")


def test_a_site_that_answers_5xx_is_unreachable(monkeypatch):
    _serve(monkeypatch, lambda request: httpx.Response(503))
    with pytest.raises(company_logos.Unreachable):
        company_logos.fetch_icon("acme.example")


def test_a_site_that_answers_with_no_icon_is_a_miss(monkeypatch):
    def handler(request):
        if request.url.path == "/":
            return httpx.Response(200, text="<html><head></head></html>")
        return httpx.Response(404)

    _serve(monkeypatch, handler)
    assert company_logos.fetch_icon("acme.example") is None


def test_a_site_that_refuses_us_is_a_miss(monkeypatch):
    _serve(monkeypatch, lambda request: httpx.Response(403))
    assert company_logos.fetch_icon("acme.example") is None


def test_an_unreadable_robots_txt_is_unreachable(monkeypatch):
    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(503)
        return httpx.Response(200, content=PNG)

    seen = _serve(monkeypatch, handler, robots=True)
    with pytest.raises(company_logos.Unreachable):
        company_logos.fetch_icon("acme.example")
    # Disallowed for the run: only robots.txt was asked for.
    assert {r.url.path for r in seen} == {"/robots.txt"}


def test_a_robots_txt_that_asks_us_to_wait_is_tried_again_later(monkeypatch):
    def handler(request):
        return httpx.Response(429 if request.url.path == "/robots.txt" else 200, content=PNG)

    seen = _serve(monkeypatch, handler, robots=True)
    with pytest.raises(company_logos.Unreachable):
        company_logos.fetch_icon("acme.example")
    assert {r.url.path for r in seen} == {"/robots.txt"}


def test_a_robots_txt_that_disallows_us_is_a_miss(monkeypatch):
    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /\n")
        return httpx.Response(200, content=PNG)

    seen = _serve(monkeypatch, handler, robots=True)
    assert company_logos.fetch_icon("acme.example") is None
    assert {r.url.path for r in seen} == {"/robots.txt"}


def test_a_missing_robots_txt_means_no_rules(monkeypatch):
    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(200, content=PNG)

    _serve(monkeypatch, handler, robots=True)
    assert company_logos.fetch_icon("acme.example") == (PNG, "image/png")


def test_an_icon_is_found_and_its_bytes_checked(monkeypatch):
    def handler(request):
        if request.url.path == "/":
            return httpx.Response(200, text='<link rel="icon" href="/fake.png"><link rel="apple-touch-icon" href="/t.png">')
        if request.url.path == "/t.png":
            return httpx.Response(200, text="<html>not an image</html>", headers={"content-type": "image/png"})
        if request.url.path == "/fake.png":
            return httpx.Response(200, content=PNG)
        return httpx.Response(404)

    _serve(monkeypatch, handler)
    # The HTML served as image/png is skipped; the real PNG is kept.
    assert company_logos.fetch_icon("acme.example") == (PNG, "image/png")


def test_the_request_goes_to_the_address_that_was_checked(monkeypatch):
    seen = _serve(monkeypatch, lambda request: httpx.Response(200, content=PNG))
    company_logos.fetch_icon("acme.example")

    assert seen
    for request in seen:
        assert request.url.host == PUBLIC
        assert request.headers["host"] == "acme.example"
        assert request.extensions["sni_hostname"] == "acme.example"


def test_a_redirect_is_followed_by_name_and_pinned_again(monkeypatch):
    DNS["cdn.acme.example"] = ["93.184.216.35"]

    def handler(request):
        if request.headers["host"] == "acme.example" and request.url.path == "/":
            return httpx.Response(200, text='<link rel="apple-touch-icon" href="https://cdn.acme.example/t.png">')
        if request.headers["host"] == "cdn.acme.example":
            return httpx.Response(200, content=PNG)
        return httpx.Response(404)

    try:
        seen = _serve(monkeypatch, handler)
        assert company_logos.fetch_icon("acme.example") == (PNG, "image/png")
        assert any(r.url.host == "93.184.216.35" and r.headers["host"] == "cdn.acme.example" for r in seen)
    finally:
        DNS.pop("cdn.acme.example")


@pytest.mark.parametrize("address", ["127.0.0.1", "10.0.0.5", "93.184.216.34", "::1"])
def test_a_bare_address_is_never_read(address):
    with pytest.raises(company_logos.Refused):
        company_logos._check_host(address)


def test_a_name_with_any_private_address_is_refused(monkeypatch):
    DNS["split.example"] = [PUBLIC, "192.168.1.10"]
    try:
        with pytest.raises(company_logos.Refused):
            company_logos._check_host("split.example")
    finally:
        DNS.pop("split.example")


def test_a_site_whose_home_pages_refuse_us_still_gives_its_www_favicon(monkeypatch):
    def handler(request):
        if request.url.path == "/favicon.ico" and request.headers["host"] == "www.acme.example":
            return httpx.Response(200, content=PNG)
        return httpx.Response(403)

    seen = _serve(monkeypatch, handler)
    assert company_logos.fetch_icon("acme.example") == (PNG, "image/png")
    assert [r.headers["host"] for r in seen if r.url.path == "/favicon.ico"] == ["acme.example", "www.acme.example"]


def test_the_www_favicon_obeys_that_hosts_robots_txt(monkeypatch):
    def handler(request):
        if request.url.path == "/robots.txt":
            if request.headers["host"] == "www.acme.example":
                return httpx.Response(200, text="User-agent: *\nDisallow: /favicon.ico\n")
            return httpx.Response(404)
        if request.url.path == "/favicon.ico" and request.headers["host"] == "www.acme.example":
            return httpx.Response(200, content=PNG)
        return httpx.Response(403)

    seen = _serve(monkeypatch, handler, robots=True)
    assert company_logos.fetch_icon("acme.example") is None
    assert not [r for r in seen if r.url.path == "/favicon.ico" and r.headers["host"] == "www.acme.example"]


def test_a_site_that_refuses_its_icon_too_stays_a_miss(monkeypatch):
    seen = _serve(monkeypatch, lambda request: httpx.Response(403))
    assert company_logos.fetch_icon("acme.example") is None
    assert len(seen) <= 6


def _ico(*sides: int) -> bytes:
    frames = [_png(side) for side in sides]
    at, entries = 6 + 16 * len(frames), b""
    for side, data in zip(sides, frames, strict=True):
        entries += struct.pack("<BBBBHHII", side % 256, side % 256, 0, 0, 1, 32, len(data), at)
        at += len(data)
    return b"\x00\x00\x01\x00" + struct.pack("<H", len(frames)) + entries + b"".join(frames)


def test_an_ico_is_served_at_its_largest_size():
    assert company_logos.drawable(_ico(16, 256, 48), "image/x-icon") == (_png(256), "image/png", 256)


def test_a_bitmap_ico_keeps_only_its_largest_size():
    out = io.BytesIO()
    Image.new("RGBA", (64, 64), "navy").save(out, "ICO", sizes=[(16, 16), (64, 64)], bitmap_format="bmp")
    content, kind, side = company_logos.drawable(out.getvalue(), "image/x-icon")
    assert (kind, side) == ("image/x-icon", 64)
    assert struct.unpack_from("<H", content, 4) == (1,)
    with Image.open(io.BytesIO(content)) as image:
        assert image.size == (64, 64)
        assert image.convert("RGB").getpixel((30, 30)) == (0, 0, 128)


@pytest.mark.parametrize("broken", [b"\x00\x00\x01\x00", b"\x00\x00\x01\x00\x02\x00", _ico(64)[:-5]])
def test_a_broken_ico_is_no_icon(broken):
    assert company_logos.drawable(broken, "image/x-icon") is None


def _shaded(side: int, drawn_at: int) -> bytes:
    image = Image.new("RGB", (drawn_at, drawn_at))
    image.putdata([(i % 256, i // 256, 90) for i in range(drawn_at * drawn_at)])
    out = io.BytesIO()
    image.resize((side, side), Image.Resampling.NEAREST).save(out, "PNG")
    return out.getvalue()


def test_a_tiny_icon_blown_up_counts_as_tiny():
    assert company_logos.drawable(_shaded(256, 16), "image/png") is None
    assert company_logos.drawable(_shaded(128, 32), "image/png") is None
    assert company_logos.drawable(_shaded(256, 256), "image/png")[2] == 256
    assert company_logos.drawable(_png(256), "image/png")[2] == 256


def test_a_blown_up_icon_gives_way_to_a_real_one(monkeypatch):
    icons = {"/big.png": _shaded(256, 16), "/favicon.ico": _ico(96)}

    def handler(request):
        if request.url.path == "/":
            return httpx.Response(200, text='<link rel="icon" href="/big.png">')
        icon = icons.get(request.url.path)
        return httpx.Response(200, content=icon) if icon else httpx.Response(404)

    _serve(monkeypatch, handler)
    assert company_logos.fetch_icon("acme.example") == (_png(96), "image/png")


def _two_frames(big: bytes, good: bytes) -> bytes:
    head = struct.pack("<HHH", 0, 1, 2)
    first = struct.pack("<BBBBHHII", 0, 0, 0, 0, 1, 32, len(big), 38)
    second = struct.pack("<BBBBHHII", 64, 64, 0, 0, 1, 32, len(good), 38 + len(big))
    return head + first + second + big + good


@pytest.mark.parametrize("junk", [b"\x07" * 90, b"\x89PNG\r\n\x1a\n" + b"\x00" * 24])
def test_a_broken_frame_gives_way_to_the_next_largest(junk):
    icon = company_logos.drawable(_two_frames(junk, _png(64)), "image/x-icon")
    assert icon == (_png(64), "image/png", 64)


def test_an_ico_is_never_opened_by_pillow(monkeypatch):
    out = io.BytesIO()
    Image.new("RGBA", (64, 64), "navy").save(out, "ICO", sizes=[(64, 64)], bitmap_format="bmp")
    monkeypatch.setattr(company_logos.Image, "open", lambda *a, **k: pytest.fail("decoded"))
    assert company_logos.drawable(out.getvalue(), "image/x-icon")[2] == 64


def test_a_corrupt_icon_never_beats_a_real_one(monkeypatch):
    corrupt = b"\x89PNG\r\n\x1a\n" + b"\x00" * 24
    icons = {"/bad.png": corrupt, "/favicon.ico": _ico(96)}

    def handler(request):
        if request.url.path == "/":
            return httpx.Response(200, text='<link rel="apple-touch-icon" href="/bad.png">')
        icon = icons.get(request.url.path)
        return httpx.Response(200, content=icon) if icon else httpx.Response(404)

    _serve(monkeypatch, handler)
    assert company_logos.fetch_icon("acme.example") == (_png(96), "image/png")


def test_a_tiny_icon_is_not_drawn():
    assert company_logos.drawable(_png(32), "image/png") is None
    assert company_logos.drawable(_png(48), "image/png") == (_png(48), "image/png", 48)


def test_the_largest_real_icon_wins_over_the_first(monkeypatch):
    page = '<link rel="apple-touch-icon" href="/small.png"><link rel="icon" href="/big.png">'
    icons = {"/small.png": _png(48), "/big.png": _png(96), "/favicon.ico": _ico(16, 64)}

    def handler(request):
        if request.url.path == "/":
            return httpx.Response(200, text=page)
        icon = icons.get(request.url.path)
        return httpx.Response(200, content=icon) if icon else httpx.Response(404)

    _serve(monkeypatch, handler)
    assert company_logos.fetch_icon("acme.example") == (_png(96), "image/png")
