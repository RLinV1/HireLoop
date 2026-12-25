from __future__ import annotations

import time

import pytest

from workit_scraper import polite

SIMPLE = """User-Agent: *
Disallow: *.gif$
Disallow: /example/
Allow: /publications/

User-Agent: foobot
Disallow:/
Allow:/example/page.html
Allow:/example/allowed.gif

User-Agent: barbot
User-Agent: bazbot
Disallow: /example/page.html

User-Agent: quxbot

EOF
"""


def allowed(text: str, path: str, agent: str = "hireloop-scraper/0.1 (+x)") -> bool:
    parser = polite._Rules()
    parser.parse(text.splitlines())
    return parser.can_fetch(agent, f"https://example.test{path}")


@pytest.mark.parametrize(
    ("agent", "path", "expected"),
    [
        ("otherbot", "/publications/a.html", True),
        ("otherbot", "/example/page.html", False),
        ("otherbot", "/a/b.gif", False),
        ("otherbot", "/a/b.gif?x=1", True),
        ("otherbot", "/publications/a.gif", True),
        ("foobot", "/example/page.html", True),
        ("foobot", "/example/allowed.gif", True),
        ("foobot", "/example/other", False),
        ("foobot", "/", False),
        ("barbot", "/example/page.html", False),
        ("bazbot", "/example/page.html", False),
        ("bazbot", "/a/b.gif", True),
        ("quxbot", "/example/page.html", True),
    ],
)
def test_the_rfc_simple_example(agent: str, path: str, expected: bool) -> None:
    assert allowed(SIMPLE, path, agent) is expected


def test_the_rfc_longest_match_example() -> None:
    text = "User-Agent: foobot\nAllow: /example/page/\nDisallow: /example/page/disallowed.gif\n"
    assert not allowed(text, "/example/page/disallowed.gif", "foobot")
    assert allowed(text, "/example/page/x", "foobot")


@pytest.mark.parametrize(
    ("rule", "path"),
    [
        ("/foo/bar?baz=quz", "/foo/bar?baz=quz"),
        ("/foo/bar?baz=https%3A%2F%2Ffoo.bar", "/foo/bar?baz=https%3A%2F%2Ffoo.bar"),
        ("/foo/bar?baz=https%3A%2F%2Ffoo.bar", "/foo/bar?baz=https://foo.bar"),
        ("/foo/bar/\u30c4", "/foo/bar/%E3%83%84"),
        ("/foo/bar/%E3%83%84", "/foo/bar/\u30c4"),
        ("/foo/bar/%e3%83%84", "/foo/bar/%E3%83%84"),
        ("/foo/bar/%62%61%7A", "/foo/bar/baz"),
        ("/foo/bar/baz", "/foo/bar/%62%61%7A"),
        ("/path/file-with-a-%2A.html", "/path/file-with-a-*.html"),
        ("/path/foo-%24", "/path/foo-$"),
        ("/a$b", "/a$b"),
    ],
)
def test_percent_encoding_is_compared_consistently(rule: str, path: str) -> None:
    assert not allowed(f"User-agent: *\nDisallow: {rule}\n", path)


@pytest.mark.parametrize(
    ("rule", "path"),
    [
        ("/a,b", "/a%2Cb"),
        ("/jobs(x)", "/jobs%28x%29"),
        ("/jobs?q=a%40b", "/jobs?q=a@b"),
        ("/*redirect=%2F", "/login?redirect=%2F"),
        ("/jobs?", "/jobs?"),
    ],
)
def test_a_reserved_character_is_refused_in_either_form(rule: str, path: str) -> None:
    assert not allowed(f"User-agent: *\nDisallow: {rule}\n", path)


def test_an_encoded_slash_counts_as_a_slash() -> None:
    assert not allowed("User-agent: *\nDisallow: /a/b\n", "/a%2Fb")


@pytest.mark.parametrize(
    ("rules", "path", "expected"),
    [
        ("Disallow: /\nAllow: /jobs", "/jobs/1", True),
        ("Disallow: /\nAllow: /jobs", "/other", False),
        ("Disallow: /x\nAllow: /x", "/x", True),
        ("Disallow: /*/jobs", "/acme/jobs", False),
        ("Disallow: /*?page=", "/jobs?page=2", False),
        ("Disallow: /jobs$", "/jobs", False),
        ("Disallow: /jobs$", "/jobs/1", True),
        ("Disallow: /a*b*c$", "/a-b-c-c", False),
        ("Disallow: /a*ab$", "/ab", True),
        ("Disallow:", "/jobs", True),
        ("Disallow: /", "/robots.txt", True),
        ("Disallow: /Jobs", "/jobs", True),
        ("Disallow: /\nSitemap: https://example.test/s.xml", "/jobs", False),
    ],
)
def test_rules(rules: str, path: str, expected: bool) -> None:
    assert allowed(f"User-agent: *\n{rules}\n", path) is expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("User-agent: HireLoop-Scraper\nDisallow: /", False),
        ("User-agent: hireloop-scraper/2.0\nDisallow: /", False),
        ("User-agent: HireLoop\nDisallow: /", False),
        ("User-agent: scraper\nDisallow: /\n\nUser-agent: *\nDisallow:", True),
        ("User-agent: *\nDisallow: /\n\nUser-agent: hireloop-scraper\nDisallow:", True),
        (
            "User-agent: hireloop-scraper\nDisallow: /a\n\nUser-agent: x\nDisallow: /b\n\n"
            "User-agent: hireloop-scraper\nDisallow: /jobs",
            False,
        ),
        ("User-agent: *\nCrawl-delay: 1\nUser-agent: x\nDisallow: /", False),
        ("User-agent: *\n\nDisallow: /", False),
        ("\ufeffUser-agent: *\nDisallow: /", False),
        ("Disallow: /", True),
    ],
)
def test_groups(text: str, expected: bool) -> None:
    assert allowed(text, "/jobs") is expected


def test_a_hostile_file_finishes_fast() -> None:
    text = "User-agent: *\n" + ("Disallow: /" + "*a" * 5000 + "*b$\n") * 20
    text += "User-agent: a\n" * 5000 + "Disallow: /z\n" * 5000
    parser = polite._Rules()
    began = time.monotonic()
    parser.parse(text.splitlines())
    assert parser.can_fetch("hireloop-scraper", "https://example.test/" + "a" * 10_000)
    assert time.monotonic() - began < 5
