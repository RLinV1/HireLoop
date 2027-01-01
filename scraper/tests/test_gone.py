import urllib.error

import pytest

from workit_scraper import gone, web

ID = "73903e9a-8eb3-4215-98b0-4a27c92f192{}"


class _Robots:
    def __init__(self, allowed=True):
        self.allowed = allowed

    def allows(self, url):
        return self.allowed

    def pace(self, url):
        pass


def _pages(pages):
    def landed(url, *, timeout):
        answer = pages[url]
        if isinstance(answer, int):
            raise urllib.error.HTTPError(url, answer, "", None, None)
        return answer

    return landed


@pytest.mark.parametrize(("url", "answer", "said"), [
    ("https://jobs.lever.co/acme/1", 404, {"https://jobs.lever.co/acme/1": True}),
    ("https://jobs.ashbyhq.com/acme/1", 410, {"https://jobs.ashbyhq.com/acme/1": True}),
    ("https://job-boards.greenhouse.io/acme/jobs/1", "https://job-boards.greenhouse.io/acme?error=true",
     {"https://job-boards.greenhouse.io/acme/jobs/1": True}),
    ("https://apply.workable.com/acme/j/1/", "https://apply.workable.com/acme/?not_found=true",
     {"https://apply.workable.com/acme/j/1/": True}),
    ("https://jobs.lever.co/acme/1", "https://jobs.lever.co/acme/1",
     {"https://jobs.lever.co/acme/1": False}),
    ("https://acme.com/jobs/1", "https://acme.com/jobs/1?error=true",
     {"https://acme.com/jobs/1": False}),
    ("https://jobs.lever.co/acme/1", 403, {}),
    ("https://jobs.lever.co/acme/1", 429, {}),
    ("https://jobs.lever.co/acme/1", 503, {}),
    ("https://jobs.lever.co/acme/1", 302, {}),
])
def test_only_a_clear_answer_counts(url, answer, said):
    assert gone.check([url], _Robots(), _pages({url: answer})) == said


def test_some_sites_are_never_asked():
    others = [
        "http://jobs.lever.co/a/1",
        "https://jobright.ai/jobs/info/1",
        "https://acme.wd5.myworkdayjobs.com/x/job/1",
    ]
    assert gone.check(others, _Robots(), _pages({})) == {}
    assert gone.check(["https://jobs.lever.co/a/1"], _Robots(allowed=False), _pages({})) == {}


def test_a_site_that_calls_most_jobs_closed_is_not_believed():
    down = [f"https://jobs.lever.co/acme/{n}" for n in range(5)]
    fine = "https://careers.acme.com/jobs/1"
    pages = _pages(dict.fromkeys(down, 404) | {fine: 404})
    assert gone.check([*down, fine], _Robots(), pages) == {fine: True}


def test_a_long_check_stops(monkeypatch):
    monkeypatch.setattr(gone, "UNTIL_S", -1)
    url = "https://jobs.lever.co/acme/1"
    assert gone.check([url], _Robots(), _pages({url: 404})) == {}


def test_dover_jobs_are_looked_up_in_its_list_of_open_jobs(monkeypatch):
    read = []

    def get(url, *, timeout):
        read.append(url)
        return f"<loc>x/{ID.format('a')}</loc>".encode()

    monkeypatch.setattr(web, "get", get)
    still, shut = (f"https://app.dover.io/apply/job/{ID.format(end)}/" for end in "ab")
    assert gone.check([still, shut], _Robots()) == {still: False, shut: True}
    assert read == [gone.DOVER_OPEN]


def test_an_empty_dover_list_closes_nothing(monkeypatch):
    monkeypatch.setattr(web, "get", lambda url, *, timeout: b"<urlset></urlset>")
    assert gone.check([f"https://app.dover.io/apply/job/{ID.format('a')}/"], _Robots()) == {}
