import urllib.error
import urllib.request

import pytest

from workit_scraper import web


class _Response:
    def __init__(self, data: bytes = b"abc"):
        self._data = data
        self._pos = 0

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass

    def read(self, size: int = -1):
        if size < 0:
            chunk = self._data[self._pos :]
            self._pos = len(self._data)
            return chunk
        chunk = self._data[self._pos : self._pos + size]
        self._pos += len(chunk)
        return chunk


def test_stats_count_failed_requests_but_not_their_bytes(monkeypatch):
    def refuse(request, *, timeout):
        raise urllib.error.HTTPError(request.full_url, 429, "Too Many Requests", {}, None)

    before = web.stats()
    monkeypatch.setattr(web._OPENER, "open", refuse)
    with pytest.raises(urllib.error.HTTPError):
        web.get("https://boards.example.com/a", timeout=3)
    with pytest.raises(urllib.error.HTTPError):
        web.post("https://boards.example.com/b", {}, timeout=3)
    monkeypatch.setattr(web._OPENER, "open", lambda request, *, timeout: _Response())
    web.get("https://boards.example.com/c", timeout=3)

    after = web.stats()
    assert after["requests"] - before["requests"] == 3
    assert after["received_bytes"] - before["received_bytes"] == 3


def test_requests_carry_our_user_agent_unless_an_api_asks_for_another(monkeypatch):
    sent = []

    def keep(request, *, timeout):
        sent.append(request.get_header("User-agent"))
        return _Response()

    monkeypatch.setattr(web._OPENER, "open", keep)
    web.get("https://boards.example.com/a", timeout=3, headers={"User-Agent": "someone else"})
    web.get("https://data.example.gov/api", timeout=3, user_agent="me@example.com")
    assert sent == [web.USER_AGENT, "me@example.com"]


def test_body_over_max_raises(monkeypatch):
    monkeypatch.setattr(web, "MAX_BODY", 100)
    monkeypatch.setattr(web._OPENER, "open", lambda req, *, timeout: _Response(b"x" * 101))
    with pytest.raises(ValueError, match="exceeds"):
        web.get("https://boards.example.com/huge", timeout=3)


def test_a_cookie_opener_keeps_cookies_and_still_refuses_another_origin() -> None:
    handlers = web.cookie_opener().handlers
    assert any(isinstance(h, urllib.request.HTTPCookieProcessor) for h in handlers)
    assert any(isinstance(h, web._SameOriginRedirects) for h in handlers)


class TestTrustedRoots:
    """Windows keeps expired roots, and OpenSSL failed every Workday board on one
    (2026-12-27: "certificate has expired" for a certificate good until 2027)."""

    def test_expired_roots_are_left_out(self, monkeypatch) -> None:
        good, expired = b"good", b"expired"

        class Store:
            def get_ca_certs(self, binary_form: bool = False):
                if binary_form:
                    return [good, expired]
                return [
                    {"notAfter": "Jan  1 00:00:00 2999 GMT"},
                    {"notAfter": "Jan  1 00:00:00 2020 GMT"},
                ]

        made: list[dict] = []

        def create(**kwargs):
            made.append(kwargs)
            return Store()

        monkeypatch.setattr(web.ssl, "create_default_context", create)
        monkeypatch.setattr(web.sys, "platform", "win32")
        web._context()
        assert made == [{}, {"cadata": good}]

    def test_the_certificate_and_its_name_are_still_checked(self) -> None:
        context = web._context()
        assert context.verify_mode is web.ssl.CERT_REQUIRED
        assert context.check_hostname
