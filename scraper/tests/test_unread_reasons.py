import urllib.error

import pytest

from workit_scraper import polite
from workit_scraper.board_read import ReadStatus, read_board
from workit_scraper.providers import Board, Refused, fetch

ICIMS = Board("icims", "careers-acme", "Acme")
WORKDAY = Board("workday", "acme.wd5/private", "Acme")


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch):
    monkeypatch.setattr(polite.time, "sleep", lambda seconds: None)
    monkeypatch.setattr(fetch, "_wait_out", lambda host, delay=None: None)
    fetch.reset_refusals()
    yield
    fetch.reset_refusals()


def http_error(code: int) -> urllib.error.HTTPError:
    return urllib.error.HTTPError("https://x.test/robots.txt", code, "no", None, None)


def answers(monkeypatch, *given: object) -> list[str]:
    left, asked = list(given), []

    def get(url: str, timeout: float) -> bytes:
        asked.append(url)
        answer = left.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(polite.web, "get", get)
    monkeypatch.setattr(polite.web, "post", lambda *a, **k: pytest.fail("read the board"))
    return asked


def test_a_site_with_no_address_is_unreachable_not_forbidden(monkeypatch) -> None:
    answers(monkeypatch, urllib.error.URLError("Name or service not known"))
    result = read_board(ICIMS, polite.Robots())
    assert (result.status, result.reason) == (ReadStatus.FAILED, "unreachable")
    assert "Name or service not known" in str(result.error)


def test_a_site_whose_rules_forbid_us_is_named_as_such(monkeypatch) -> None:
    answers(monkeypatch, b"User-agent: *\nDisallow: /sitemap.xml\n")
    result = read_board(ICIMS, polite.Robots())
    assert (result.status, result.reason) == (ReadStatus.SKIPPED, "robots.txt")


def test_a_refused_robots_txt_is_asked_again_and_its_rules_kept(monkeypatch) -> None:
    rules = b"User-agent: *\nDisallow: /Private/\n"
    asked = answers(monkeypatch, http_error(429), http_error(429), rules)
    result = read_board(WORKDAY, polite.Robots())
    assert (result.status, result.reason) == (ReadStatus.SKIPPED, "robots.txt")
    assert len(asked) == 3


def test_a_robots_txt_refused_every_time_leaves_the_board_for_later(monkeypatch) -> None:
    rules = b"User-agent: *\nDisallow: /private/\n"
    answers(monkeypatch, *[http_error(429)] * 6, rules)
    robots = polite.Robots()
    result = read_board(WORKDAY, robots)
    assert (result.status, result.reason) == (ReadStatus.FAILED, "refused")
    assert isinstance(result.error, Refused)
    assert read_board(WORKDAY, robots).reason == "robots.txt"


@pytest.mark.parametrize(
    ("code", "allowed"), [(404, True), (403, True), (429, False), (503, False)]
)
def test_only_a_missing_robots_txt_means_no_rules(monkeypatch, code: int, allowed: bool) -> None:
    answers(monkeypatch, http_error(code))
    robots = polite.Robots()
    assert robots.allows("https://example.test/jobs") is allowed
    assert (robots.unread("https://example.test/jobs") is None) is allowed


def test_a_workday_site_with_no_robots_txt_has_no_rules(monkeypatch) -> None:
    answers(monkeypatch, http_error(404))
    assert polite.Robots().allows("https://acme.wd5.myworkdayjobs.com/private/")
