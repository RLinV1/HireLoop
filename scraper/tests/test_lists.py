"""Simplify's and Jobright's public lists (workit_scraper.lists), from real
rows, trimmed (tests/fixtures/lists/)."""

import datetime as dt
import json
import urllib.error
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest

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


class TestSpeedyApply:
    def _rows(self, student=True):
        text = (FIXTURES / "speedyapply.md").read_text(encoding="utf-8")
        return lists.parse_speedyapply(text, student=student, today=NOW.date())

    def test_reads_real_rows_with_and_without_a_salary_column(self):
        with_pay, without_pay, yearly = self._rows()
        assert (with_pay.source, with_pay.company) == ("speedyapply", "NVIDIA")
        assert with_pay.student
        assert with_pay.apply_url.startswith("https://nvidia.wd5.myworkdayjobs.com/")
        assert with_pay.company_domain == "nvidia.com"
        assert with_pay.pay.period == "hour" and with_pay.pay.low == with_pay.pay.high
        assert without_pay.pay is None and without_pay.locations
        assert yearly.pay.period == "year" and yearly.pay.low > 50_000

    def _one(self, title="SWE Intern", age="3d", pay="$50/hr"):
        company = '<a href="https://www.acme.com"><strong>A &amp; B</strong></a>'
        link = '<a href="https://acme.com/jobs/1?utm_source=x&amp;id=7"><img src="a.png"></a>'
        row = f"| {company} | {title} | Austin, TX | {pay} | {link} | {age} |"
        return lists.parse_speedyapply(row, student=True, today=NOW.date())

    def test_a_row_becomes_plain_text(self):
        [job] = self._one(title=r"SWE Intern \| Backend")
        assert (job.company, job.title) == ("A & B", "SWE Intern | Backend")
        assert job.apply_url == "https://acme.com/jobs/1?id=7"
        assert job.posted_at == "2026-12-08T00:00:00+00:00"

    def test_a_row_with_no_age_or_too_old_is_left_out(self):
        assert self._one(age="") == [] and self._one(age="121d") == []

    def test_pay_it_cannot_read_is_left_out(self):
        assert self._one(pay="Competitive")[0].pay is None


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


class TestCareerKernel:
    TODAY = dt.datetime(2026, 12, 28, 9, 0, tzinfo=dt.UTC)

    def _rows(self, student=False):
        text = (FIXTURES / "careerkernel.md").read_text(encoding="utf-8")
        return lists.parse_careerkernel(text, student=student, now=self.TODAY)

    def _one(self, title="Analyst", place="Austin, TX", age="2d", student=False,
             url="https://acme.wd5.myworkdayjobs.com/careers/job/Fort-Myers-FL/Analyst_R12345"):
        rows = (
            "Last rebuilt 27 December 2026, 13:00 UTC.\n"
            f"| **Acme** | {title} | {place} | {age} |  | [![Apply](https://x.io/a-b)]({url}) |"
        )
        return lists.parse_careerkernel(rows, student=student, now=self.TODAY)

    def test_reads_real_rows_and_drops_a_title_not_in_english(self):
        one, two, three = self._rows()
        assert (one.source, one.company) == ("careerkernel", "GD Information Technology")
        assert one.apply_url.startswith("https://gdit.wd5.myworkdayjobs.com/")
        assert one.locations == ("USA VA Falls Church",)
        assert two.locations == (
            "Sysco Chicago, Sysco Syracuse-Buffalo Sales, Sysco Oklahoma - Norman",
        )
        assert "|" in three.locations[0] and "\\" not in three.locations[0]

    def test_an_age_counts_from_the_rebuild(self):
        assert self._one(age="2d")[0].posted_at == "2026-12-25T13:00:00+00:00"
        assert self._one(age="30h")[0].posted_at == "2026-12-26T07:00:00+00:00"

    def test_a_file_with_no_rebuild_time_is_refused(self):
        with pytest.raises(ValueError):
            lists.parse_careerkernel("| **Acme** | Analyst |", student=False, now=self.TODAY)

    @pytest.mark.parametrize("place", ["2 Locations", "\u2014", ""])
    def test_a_row_naming_no_place_takes_the_workday_links(self, place):
        assert self._one(place=place)[0].locations == ("Fort Myers FL",)

    def test_a_row_naming_no_place_anywhere_has_none(self):
        [job] = self._one(place="2 Locations", url="https://acme.com/jobs/12345")
        assert job.locations == ()

    def test_a_full_time_row_says_the_level_its_title_states(self):
        level = {title: self._one(title=title)[0].level for title in
                 ("Graduate Analyst", "Senior Analyst", "Analyst")}
        assert level == {
            "Graduate Analyst": "new_grad", "Senior Analyst": "experienced", "Analyst": None}

    def test_an_internship_in_the_full_time_list_is_an_internship(self):
        assert self._one(title="Analyst Intern")[0].student
        assert self._one(title="Analyst", student=True)[0].student


class TestCoawp:
    ROW = {"company": "Powell Industries", "title": "Strategic Sourcing, Intern",
           "type": "internship", "terms": ["Summer 2027"],
           "locations": ["Houston, TX", "Austin, TX"], "work_mode": "hybrid",
           "posted": "2026-12-10", "apply_url": "https://powell.com/job/8276?utm_source=x"}

    def _parse(self, **changes):
        return lists.parse_coawp([{**self.ROW, **changes}], now=NOW)

    def test_reads_a_row(self):
        [job] = self._parse()
        assert (job.source, job.company, job.student) == ("coawp", "Powell Industries", True)
        assert job.apply_url == "https://powell.com/job/8276"
        assert job.locations == ("Houston, TX", "Austin, TX")
        assert (job.start_term, job.work_style) == ("Summer 2027", "hybrid")
        assert job.posted_at == "2026-12-10T00:00:00+00:00"

    def test_an_unknown_work_mode_states_nothing(self):
        assert self._parse(work_mode="unknown", terms=[])[0].work_style is None

    @pytest.mark.parametrize("changes", [
        {"posted": "2026-06-01"}, {"posted": None}, {"posted": "soon"},
        {"apply_url": None}, {"title": ""},
    ])
    def test_an_old_or_broken_row_is_left_out(self, changes):
        assert self._parse(**changes) == []

    def test_anything_but_a_list_is_refused(self):
        with pytest.raises(ValueError):
            lists.parse_coawp({"error": "x"}, now=NOW)


def test_clean_url_keeps_what_names_the_job():
    url = "https://boards.greenhouse.io/acme/jobs/1?gh_jid=1&utm_source=Simplify&ref=Simplify"
    assert lists.clean_url(url) == "https://boards.greenhouse.io/acme/jobs/1?gh_jid=1"


class TestRead:
    class _Robots:
        def allows(self, url):
            return True

        def pace(self, url):
            pass

    def test_reads_every_source_and_a_failed_one_is_not_complete(self, monkeypatch):
        speedy = (FIXTURES / "speedyapply.md").read_bytes()

        def get(url, *, timeout):
            if "speedyapply" in url:
                return speedy
            raise urllib.error.HTTPError(url, 500, "down", {}, None)

        monkeypatch.setattr(lists.web, "get", get)
        found = lists.read(now=NOW, robots=self._Robots())
        assert found.complete == {"speedyapply"}
        assert {job.student for job in found.jobs} == {True, False}

    def test_a_failed_list_is_not_complete(self, monkeypatch):
        simplify = (FIXTURES / "simplify-new-grad.json").read_bytes()
        jobright = (FIXTURES / "jobright-new-grad.md").read_bytes()

        def get(url, *, timeout):
            if "Summer2027" in url:
                raise urllib.error.HTTPError(url, 500, "down", {}, None)
            if any(name in url for name in ("speedyapply", "coawp", "Careerkernel")):
                return b""
            return simplify if url.endswith(".json") else jobright

        monkeypatch.setattr(lists.web, "get", get)
        found = lists.read(now=NOW, robots=self._Robots())
        assert found.complete == {"jobright"}
        assert list(found.failed) == [lists.SIMPLIFY[0][0],
                                      *(url for url, _ in lists.SPEEDYAPPLY), lists.COAWP,
                                      *(url + "README.md" for url, _ in lists.CAREERKERNEL)]
        assert {job.source for job in found.jobs} == {"simplify", "jobright"}

    def test_careerkernels_files_come_from_its_readme(self, monkeypatch):
        listing = (FIXTURES / "careerkernel.md").read_bytes()

        def get(url, *, timeout):
            if "Careerkernel" not in url:
                return b""
            if "README" in url:
                return b"[a](listings/a.md) [a](listings/a.md) [b](listings/b-c.md)"
            return listing

        monkeypatch.setattr(lists.web, "get", get)
        found = lists.read(now=NOW, robots=self._Robots())
        assert found.complete == {"careerkernel"}
        assert len(found.jobs) == 2 * 2 * 3

    def test_one_missing_careerkernel_file_leaves_it_incomplete(self, monkeypatch):
        listing = (FIXTURES / "careerkernel.md").read_bytes()

        def get(url, *, timeout):
            if "README" in url and "Careerkernel" in url:
                return b"listings/a.md listings/b.md"
            if url.endswith("listings/a.md"):
                return listing
            raise urllib.error.HTTPError(url, 404, "gone", {}, None)

        monkeypatch.setattr(lists.web, "get", get)
        found = lists.read(now=NOW, robots=self._Robots())
        assert found.complete == set()
        assert {job.source for job in found.jobs} == {"careerkernel"}

    def test_an_empty_list_proves_nothing(self, monkeypatch):
        def get(url, *, timeout):
            return b"[]" if url.endswith(".json") else b""

        monkeypatch.setattr(lists.web, "get", get)
        found = lists.read(now=NOW, robots=self._Robots())
        assert found.complete == set() and found.jobs == []


class TestPastVersions:
    HOUR = dt.timedelta(hours=1)

    def _read(self, monkeypatch, since, *, versions=5, broken=()):
        asked = []

        def row(n):
            link = f"https://jobright.ai/jobs/info/{n}"
            return f"| Acme | [Intern {n}]({link}) | Remote | Remote | Dec 11 |"

        def get(url, *, timeout):
            asked.append(url)
            if "2026-Engineer-Internship" not in url:
                return b""
            if url.startswith("https://api.github.com/"):
                page = int(parse_qs(urlsplit(url).query)["page"][0])
                mine = range(versions)[(page - 1) * 100:page * 100]
                return json.dumps([{"sha": f"v{n}"} for n in mine]).encode()
            name = url.split("/")[-2]
            if name in broken:
                raise urllib.error.HTTPError(url, 429, "slow down", {}, None)
            return (row(0) if name == "master" else f"{row(name[1:])}\n{row(0)}").encode()

        monkeypatch.setattr(lists.web, "get", get)
        found = lists.read(now=NOW, robots=TestRead._Robots(), since=since)
        return [job.title for job in found.jobs], asked, found

    def test_jobs_pushed_off_an_internship_list_are_read(self, monkeypatch):
        titles, asked, found = self._read(monkeypatch, NOW - 5 * self.HOUR)
        assert titles == ["Intern 0", "Intern 1", "Intern 2", "Intern 3", "Intern 4"]
        listing = next(url for url in asked if url.startswith("https://api.github.com/"))
        assert parse_qs(urlsplit(listing).query)["since"] == ["2026-12-11T15:00:00Z"]
        assert all(job.student for job in found.jobs)

    def test_only_internship_lists_have_their_past_read(self, monkeypatch):
        _, asked, _ = self._read(monkeypatch, NOW - 5 * self.HOUR)
        repos = [url.split("/")[5] for url in asked if url.startswith("https://api.github.com/")]
        assert len(repos) == 17 and all(name.endswith("-Internship") for name in repos)

    def test_nothing_older_is_read_unless_asked(self, monkeypatch):
        titles, asked, _ = self._read(monkeypatch, None)
        assert titles == ["Intern 0"]
        assert not any("api.github.com" in url for url in asked)

    def test_a_first_fill_reads_every_third_version_of_three_pages(self, monkeypatch):
        _, asked, _ = self._read(monkeypatch, NOW - dt.timedelta(days=13), versions=400)
        read = [url.split("/")[-2] for url in asked if "/2026-Engineer-Internship/v" in url]
        assert sorted(read) == sorted(f"v{n}" for n in range(0, 300, 3))

    def test_a_version_that_fails_keeps_the_rest_and_the_list_whole(self, monkeypatch):
        titles, _, found = self._read(monkeypatch, NOW - 5 * self.HOUR, broken=("v2",))
        assert titles == ["Intern 0", "Intern 1", "Intern 3", "Intern 4"]
        assert any("1 of 5" in why for why in found.failed.values())


class TestEveryMajor:
    def test_every_simplify_category_is_kept(self) -> None:
        rows = [
            {"active": True, "category": category, "date_posted": NOW.timestamp(),
             "url": f"https://acme.wd5.myworkdayjobs.com/jobs/job/x_{n}", "title": "Intern",
             "company_name": "Acme"}
            for n, category in enumerate(("Software", "AI/ML/Data", "Hardware", "Product", "Quant"))
        ]
        assert len(lists.parse_simplify(rows, student=True, now=NOW)) == 5

    def test_jobright_company_cells_with_a_space_or_brackets(self) -> None:
        def company(cell: str) -> tuple[str, str | None]:
            link = "https://jobright.ai/jobs/info/1"
            row = f"| **{cell}** | [SWE]({link}) | Austin, TX | Hybrid | Dec 11 |"
            [job] = lists.parse_jobright(row, student=False, today=NOW.date())
            return job.company, job.company_domain

        assert company("[Concurrent](https://concurrent.com )") == ("Concurrent", "concurrent.com")
        assert company("[[solidcore]](https://www.solidcore.co)") == ("[solidcore]", "solidcore.co")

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


class TestUsajobs:
    """USAJOBS' search API. The fixture follows the shape its API reference
    documents (developer.usajobs.gov, GET /api/Search), not a recorded answer:
    reading one needs a key, which the cloud workspace does not hold."""

    def _page(self, student=True):
        data = json.loads((FIXTURES / "usajobs.json").read_text())
        return lists.parse_usajobs(data, student=student, now=NOW)

    def test_reads_each_federal_job_with_its_own_page(self):
        jobs, pages = self._page()
        assert pages == 1
        assert [job.apply_url for job in jobs] == [
            "https://www.usajobs.gov/job/812345600", "https://www.usajobs.gov/job/812345601"]
        first = jobs[0]
        assert (first.source, first.company, first.student) == (
            "usajobs", "Naval Sea Systems Command", True)
        assert first.locations == ("Norfolk, Virginia", "Bremerton, Washington")
        assert first.posted_at == "2026-12-08T00:00:00+00:00"
        assert (first.pay.period, first.pay.low, first.pay.high) == ("year", 41966.0, 67890.0)

    def test_a_remote_job_and_its_department(self):
        remote = self._page()[0][1]
        assert remote.company == "Department of Veterans Affairs"
        assert remote.locations == () and remote.work_style == "remote"
        assert remote.pay.period == "hour"

    def test_a_recent_graduates_job_is_new_grad(self):
        job = self._page(student=False)[0][0]
        assert not job.student and job.level == "new_grad"

    def test_fields_of_another_type_are_read_as_missing(self):
        data = json.loads((FIXTURES / "usajobs.json").read_text())
        job = data["SearchResult"]["SearchResultItems"][0]["MatchedObjectDescriptor"]
        job["PositionLocation"], job["PositionRemuneration"] = 5, "PA"
        data["SearchResult"]["UserArea"] = ["1"]
        jobs, pages = lists.parse_usajobs(data, student=True, now=NOW)
        assert pages == 0 and jobs[0].locations == () and jobs[0].pay is None

    def test_no_search_result_is_an_error(self):
        with pytest.raises(ValueError):
            lists.parse_usajobs({"SearchResult": None}, student=True, now=NOW)

    @pytest.mark.parametrize("url", [
        "http://www.usajobs.gov/job/1", "https://usajobs.gov.example.com/job/1",
        "https://www.usajobs.gov:8443/job/1", "https://user@www.usajobs.gov/job/1",
        "https://www.usajobs.gov:x/job/1", None,
    ])
    def test_a_link_off_usajobs_is_left_out(self, url):
        assert lists._usajobs_link(url) is None

    @pytest.mark.parametrize(("key", "email"), [
        ("", "me@example.com"), ("abc", ""), ("abc", "not-an-email"),
        ("abc\r\nX-Evil: 1", "me@example.com"), ("abc", "me@example.com\r\nX: 1"),
    ])
    def test_a_key_or_email_that_could_break_a_header_is_refused(self, key, email):
        with pytest.raises(ValueError):
            lists.usajobs_headers(key, email)


class TestReadUsajobs:
    class _Robots:
        def __init__(self, allowed=True):
            self.allowed = allowed

        def allows(self, url):
            return self.allowed or "usajobs" not in url

        def pace(self, url):
            pass

    @staticmethod
    def _get(calls, page=None):
        page = page or (FIXTURES / "usajobs.json").read_bytes()

        def get(url, *, timeout, headers=None, user_agent=None):
            if "usajobs" in url:
                calls.append((url, headers, user_agent))
                return page
            return b""

        return get

    def test_not_read_without_a_key(self, monkeypatch):
        calls = []
        monkeypatch.setattr(lists.web, "get", self._get(calls))
        found = lists.read(now=NOW, robots=self._Robots())
        assert calls == [] and "usajobs" not in found.complete
        assert not any(job.source == "usajobs" for job in found.jobs)

    def test_reads_both_pathways_with_the_stacks_own_key(self, monkeypatch):
        calls = []
        monkeypatch.setattr(lists.web, "get", self._get(calls))
        found = lists.read(now=NOW, robots=self._Robots(), usajobs=("k3y", "me@example.com"))
        assert "usajobs" in found.complete
        assert [url.split("?")[1].split("&")[0] for url, _, _ in calls] == [
            "HiringPath=student", "HiringPath=graduates"]
        url, headers, agent = calls[0]
        assert url.startswith("https://data.usajobs.gov/api/Search?")
        assert headers["Authorization-Key"] == "k3y" and agent == "me@example.com"
        usajobs = [job for job in found.jobs if job.source == "usajobs"]
        assert {job.student for job in usajobs} == {True, False} and len(usajobs) == 4

    def test_reads_every_page(self, monkeypatch):
        data = json.loads((FIXTURES / "usajobs.json").read_text())
        data["SearchResult"]["UserArea"]["NumberOfPages"] = "3"
        calls = []
        monkeypatch.setattr(lists.web, "get", self._get(calls, json.dumps(data).encode()))
        lists.read(now=NOW, robots=self._Robots(), usajobs=("k3y", "me@example.com"))
        assert [url.rsplit("Page=", 1)[1] for url, _, _ in calls] == ["1", "2", "3"] * 2

    def test_too_many_pages_is_not_complete(self, monkeypatch):
        data = json.loads((FIXTURES / "usajobs.json").read_text())
        data["SearchResult"]["UserArea"]["NumberOfPages"] = str(lists.USAJOBS_MAX_PAGES + 1)
        calls = []
        monkeypatch.setattr(lists.web, "get", self._get(calls, json.dumps(data).encode()))
        found = lists.read(now=NOW, robots=self._Robots(), usajobs=("k3y", "me@example.com"))
        assert "usajobs" not in found.complete
        assert not any(job.source == "usajobs" for job in found.jobs)

    def test_robots_txt_decides(self, monkeypatch):
        calls = []
        monkeypatch.setattr(lists.web, "get", self._get(calls))
        found = lists.read(now=NOW, robots=self._Robots(allowed=False),
                           usajobs=("k3y", "me@example.com"))
        assert calls == [] and "usajobs" not in found.complete
        assert all("robots.txt" in why for url, why in found.failed.items() if "usajobs" in url)

    def test_a_bad_key_is_a_failed_read_not_a_crash(self, monkeypatch):
        calls = []
        monkeypatch.setattr(lists.web, "get", self._get(calls))
        found = lists.read(now=NOW, robots=self._Robots(), usajobs=("k\ney", "me@example.com"))
        assert calls == [] and "usajobs" not in found.complete
        assert lists.USAJOBS in found.failed

    def test_an_empty_path_proves_nothing(self, monkeypatch):
        data = json.loads((FIXTURES / "usajobs.json").read_text())
        data["SearchResult"]["SearchResultItems"] = []
        calls = []
        monkeypatch.setattr(lists.web, "get", self._get(calls, json.dumps(data).encode()))
        found = lists.read(now=NOW, robots=self._Robots(), usajobs=("k3y", "me@example.com"))
        assert "usajobs" not in found.complete
