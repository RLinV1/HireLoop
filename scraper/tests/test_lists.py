"""Simplify's and Jobright's public lists (workit_scraper.lists), from real
rows, trimmed (tests/fixtures/lists/)."""

import datetime as dt
import json
import urllib.error
from pathlib import Path

from workit_scraper import lists

FIXTURES = Path(__file__).parent / "fixtures" / "lists"
NOW = dt.datetime(2026, 12, 11, 20, 0, tzinfo=dt.UTC)


def _simplify():
    data = json.loads((FIXTURES / "simplify-new-grad.json").read_text())
    return lists.parse_simplify(data, student=False, now=NOW)


def _jobright():
    text = (FIXTURES / "jobright-new-grad.md").read_text()
    return lists.parse_jobright(text, student=False, today=NOW.date())


class TestSimplify:
    def test_keeps_active_recent_software_only(self):
        urls = [job.apply_url for job in _simplify()]
        # Not AI/ML/Data, not an inactive one, not one older than MAX_AGE_DAYS.
        assert urls == [
            "https://apply.workable.com/neurohire-dot-a-i/j/631557F101/apply",
            "https://apply.workable.com/nology/j/9CD3F3714E/apply",
        ]

    def test_reads_the_row(self):
        job = _simplify()[1]
        assert (job.source, job.company, job.student) == ("simplify", "_nology", False)
        assert job.locations[0] == "London, UK" and len(job.locations) == 4
        assert job.posted_at.startswith("2026-12-")

    def test_an_internship_keeps_its_first_term(self):
        row = {"active": True, "category": "Software", "date_posted": NOW.timestamp(),
               "url": "https://acme.com/jobs/1", "title": "SWE Intern", "company_name": "Acme",
               "terms": ["Summer 2027", "Fall 2027"]}
        [job] = lists.parse_simplify([row], student=True, now=NOW)
        assert job.start_term == "Summer 2027"


class TestJobright:
    def test_reads_each_row_and_carries_the_company_down(self):
        jobs = _jobright()
        assert len(jobs) == 6
        assert jobs[-1].company == "Cognizant" and jobs[-1].company_domain == "cognizant.com"
        assert jobs[0].company == "Wyetech, LLC" and jobs[0].company_domain == "wyetechllc.com"
        assert jobs[1].work_style == "hybrid" and jobs[0].work_style == "onsite"

    def test_link_loses_its_tracking(self):
        assert _jobright()[0].apply_url == "https://jobright.ai/jobs/info/6af73a058242286400642e24"

    def test_a_day_with_no_year_is_never_in_the_future(self):
        assert lists._posted("Dec 11", NOW.date()).startswith("2026-12-11")
        assert lists._posted("Dec 12", NOW.date()).startswith("2025-12-12")
        assert lists._posted("yesterday", NOW.date()) is None


def test_clean_url_keeps_what_names_the_job():
    url = "https://boards.greenhouse.io/acme/jobs/1?gh_jid=1&utm_source=Simplify&ref=Simplify"
    assert lists.clean_url(url) == "https://boards.greenhouse.io/acme/jobs/1?gh_jid=1"


class TestRead:
    class _Robots:
        def allows(self, url):
            return True

        def pace(self, url):
            pass

    def test_a_failed_list_is_not_complete(self, monkeypatch):
        simplify = (FIXTURES / "simplify-new-grad.json").read_bytes()
        jobright = (FIXTURES / "jobright-new-grad.md").read_bytes()

        def get(url, *, timeout):
            if "Summer2027" in url:
                raise urllib.error.HTTPError(url, 500, "down", {}, None)
            return simplify if url.endswith(".json") else jobright

        monkeypatch.setattr(lists.web, "get", get)
        found = lists.read(now=NOW, robots=self._Robots())
        assert found.complete == {"jobright"}
        assert list(found.failed) == [lists.SIMPLIFY[0][0]]
        assert {job.source for job in found.jobs} == {"simplify", "jobright"}

    def test_an_empty_list_proves_nothing(self, monkeypatch):
        def get(url, *, timeout):
            return b"[]" if url.endswith(".json") else b""

        monkeypatch.setattr(lists.web, "get", get)
        found = lists.read(now=NOW, robots=self._Robots())
        assert found.complete == set() and found.jobs == []
