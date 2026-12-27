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
    text = (FIXTURES / "jobright-new-grad.md").read_text(encoding="utf-8")
    return lists.parse_jobright(text, student=False, today=NOW.date())


class TestSimplify:
    def test_keeps_active_recent_jobs_of_every_category(self):
        urls = [job.apply_url for job in _simplify()]
        # Not an inactive one, not one older than MAX_AGE_DAYS.
        assert urls == [
            "https://apply.workable.com/neurohire-dot-a-i/j/631557F101/apply",
            "https://apply.workable.com/nology/j/9CD3F3714E/apply",
            "https://argonne.wd1.myworkdayjobs.com/Argonne_Careers/job/Lemont-IL-USA/"
            "Predoctoral-Appointee---SI-Analytics-Services_423826",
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

    def test_a_relisted_job_keeps_the_day_jobright_first_added_it(self):
        def posted(job_id, listed="Dec 11"):
            link = f"https://jobright.ai/jobs/info/{job_id}"
            row = f"| Acme | [SWE]({link}) | Austin, TX | Hybrid | {listed} |"
            [job] = lists.parse_jobright(row, student=False, today=NOW.date())
            return job.posted_at

        def job_id(day):
            noon = dt.datetime.fromisoformat(day + "T12:00:00+00:00")
            return f"{int(noon.timestamp()):08x}" + "0" * 16

        assert posted(job_id("2025-06-02")) == "2025-06-02T12:00:00+00:00"
        assert posted(job_id("2026-12-10")) == "2026-12-10T12:00:00+00:00"
        assert posted(job_id("2026-12-11")).startswith("2026-12-11T00:00")
        assert posted(job_id("2026-12-14")).startswith("2026-12-11")
        assert posted("0000002a" + "0" * 16).startswith("2026-12-11")
        assert posted("not-an-id").startswith("2026-12-11")
        assert posted(job_id("2026-12-09"), listed="soon") == "2026-12-09T12:00:00+00:00"
        assert posted(job_id("2026-12-14"), listed="soon") is None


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


class TestEveryMajor:
    def test_every_simplify_category_is_kept(self) -> None:
        rows = [
            {"active": True, "category": category, "date_posted": NOW.timestamp(),
             "url": f"https://acme.wd5.myworkdayjobs.com/jobs/job/x_{n}", "title": "Intern",
             "company_name": "Acme"}
            for n, category in enumerate(("Software", "AI/ML/Data", "Hardware", "Product", "Quant"))
        ]
        assert len(lists.parse_simplify(rows, student=True, now=NOW)) == 5

    def test_jobright_is_read_for_fields_beyond_software(self) -> None:
        read = {(url.split("/")[4], student) for url, student in lists.JOBRIGHT}
        for field in ("Account", "Marketing", "Legal", "HR", "Education", "Design", "Public-Sector",
                      "Sales", "Support", "Management"):
            assert (f"2026-{field}-Internship", True) in read
            assert (f"2026-{field}-New-Grad", False) in read

    def test_a_job_not_in_english_is_left_out(self) -> None:
        def titles(*names: str) -> list[str]:
            rows = "\n".join(
                f"| Acme | [{name}](https://jobright.ai/jobs/info/{n}) | Remote | Remote | Dec 11 |"
                for n, name in enumerate(names)
            )
            return [j.title for j in lists.parse_jobright(rows, student=False, today=NOW.date())]

        assert titles(
            "(CAN) Associ\u00e9 de nuit",
            "Pr\u00e9pos\u00e9(e) au service \u00e0 la client\u00e8le",
            "Commis du bar \u00e0 caf\u00e9", "Jefe de almac\u00e9n",
            "ASSISTANT(E)-G\u00c9RANT(E) -ACT",
            "Associe\u0301, viande",
        ) == []
        english = [
            "Restaurant Host - Marketplace Caf\u00e9", "Administrative Assistant in La Jolla",
            "Consultant, M\u00e9tis Candidates", "Bilingual French/English Help Desk Analyst",
            "Teller - Chicago, IL", "Entry Level Account Executive - Chapel-en-le-Frith",
        ]
        assert titles(*english) == english
