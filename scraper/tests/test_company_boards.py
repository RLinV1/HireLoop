"""Amazon's own search, TalentBrew career sites, Njoyn, and ByteDance on TikTok's
reader. The fixtures in `fixtures/providers/` are real responses from 2026-12-24,
trimmed to a few postings and the fields the readers use."""

from __future__ import annotations

import json
from dataclasses import replace
from pathlib import Path

import pytest

from workit_scraper import providers
from workit_scraper.providers import Incomplete, TooLarge
from workit_scraper.providers.systems import amazon as amazon_system
from workit_scraper.providers.systems import njoyn as njoyn_system
from workit_scraper.providers.urls import board_keys

FIXTURES = Path(__file__).parent / "fixtures" / "providers"


def fixture(name: str) -> str:
    return (FIXTURES / name).read_text(encoding="utf-8")


class TestByteDance:
    def test_it_is_read_from_bytedances_own_search(self, monkeypatch) -> None:
        asked = []
        payload = json.loads(fixture("bytedance-list.json"))
        monkeypatch.setattr(
            providers.fetch,
            "_post_json",
            lambda url, body, headers=None: asked.append((url, headers)) or payload,
        )
        jobs = providers.tiktok("joinbytedance", "ByteDance")
        assert asked == [
            (
                "https://jobs.bytedance.com/api/v1/public/supplier/search/job/posts",
                {"website-path": "en"},
            )
        ]
        assert len(jobs) == 3
        assert jobs[0].apply_url == f"https://joinbytedance.com/search/{jobs[0].external_id}"
        assert jobs[0].key == f"tiktok/joinbytedance#{jobs[0].external_id}"

    def test_its_link_names_the_board(self) -> None:
        assert board_keys("https://joinbytedance.com/search/7714584826079480117") == [
            ("tiktok", "joinbytedance")
        ]


class TestAmazon:
    def serve(self, monkeypatch, *pages: dict) -> list[str]:
        asked: list[str] = []
        answers = iter(pages)
        monkeypatch.setattr(
            providers.fetch, "_get_json", lambda url: asked.append(url) or next(answers)
        )
        return asked

    def test_student_programs_read_newest_first_with_their_descriptions(self, monkeypatch) -> None:
        asked = self.serve(monkeypatch, json.loads(fixture("amazon-list.json")))
        jobs = providers.amazon("amazon", "Amazon")
        assert asked == [
            "https://www.amazon.jobs/en/search.json?business_category%5B%5D=studentprograms"
            "&sort=recent&result_limit=100&offset=0"
        ]
        first = jobs[0]
        assert first.title == "Product Manager Technical (PMT) Intern - Summer 2027"
        assert first.apply_url == (
            "https://www.amazon.jobs/en/jobs/10637588/product-manager-technical-pmt-intern-summer-2027"
        )
        assert first.external_id == "10637588"
        assert first.location == "Vancouver, British Columbia, CAN"
        assert first.posted_at == "2026-12-24T00:00:00+00:00"
        assert "MBA program" in (first.description or "")
        assert len(jobs) == 3

    def test_pages_by_offset_and_a_short_read_is_not_whole(self, monkeypatch) -> None:
        payload = json.loads(fixture("amazon-list.json"))
        monkeypatch.setattr(amazon_system, "AMAZON_PAGE", 3)
        asked = self.serve(monkeypatch, {**payload, "hits": 9}, {"hits": 9, "jobs": []})
        paced: list[str] = []
        with pytest.raises(Incomplete):
            providers.amazon("amazon", "Amazon", pace=paced.append)
        assert asked[1].endswith("offset=3") and len(paced) == 1

    def test_a_category_far_bigger_than_expected_is_not_paged(self, monkeypatch) -> None:
        self.serve(monkeypatch, {"hits": amazon_system.AMAZON_MAX + 1, "jobs": []})
        with pytest.raises(TooLarge):
            providers.amazon("amazon", "Amazon")

    def test_its_link_names_the_board(self) -> None:
        assert board_keys("https://www.amazon.jobs/en/jobs/10637588/x") == [("amazon", "amazon")]


class TestTalentBrew:
    TOKEN = "jobs.intuit.com"

    def test_a_board_is_its_sitemaps_jobs(self, monkeypatch) -> None:
        asked: list[str] = []
        text = fixture("talentbrew-sitemap.xml")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: asked.append(url) or text)
        jobs = providers.talentbrew(self.TOKEN, "Intuit")
        assert asked == ["https://jobs.intuit.com/sitemap.xml"]
        assert len(jobs) == 6  # category pages are not postings
        first = jobs[0]
        assert first.title == "staff gtm planning and operations manager"
        assert first.location == "Mountain View"
        assert first.apply_url == (
            "https://jobs.intuit.com/job/mountain-view/"
            "staff-gtm-planning-and-operations-manager/27595/104987740960"
        )
        assert first.apply_url.endswith(first.external_id)
        assert board_keys(first.apply_url) == [("talentbrew", self.TOKEN)]

    def test_a_page_that_is_no_sitemap_is_not_an_empty_board(self, monkeypatch) -> None:
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: "<html>")
        with pytest.raises(Incomplete):
            providers.talentbrew(self.TOKEN, "Intuit")

    def test_its_page_gives_title_date_places_and_text(self, monkeypatch) -> None:
        sitemap, page = fixture("talentbrew-sitemap.xml"), fixture("talentbrew-job.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: sitemap)
        job = providers.talentbrew(self.TOKEN, "Intuit")[0]
        asked: list[str] = []
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: asked.append(url) or page)
        read = providers.describe(job)
        assert asked == [job.apply_url]
        assert read.title == "Staff GTM Planning and Operations Manager"
        assert read.posted_at == "2026-12-23T00:00:00+00:00"
        assert read.page is not None
        assert read.page.offices[0].startswith("Mountain View, California")
        assert "Responsibilities" in (read.description or "")
        assert replace(read, page=None).location == "Mountain View"


class TestNjoyn:
    TOKEN = "cgi/21001"

    def serve(self, monkeypatch, *pages: str) -> list[str]:
        asked: list[str] = []
        answers = iter(pages)
        monkeypatch.setattr(
            providers.fetch, "_get_text", lambda url: asked.append(url) or next(answers)
        )
        return asked

    def test_a_listing_row_is_a_posting(self, monkeypatch) -> None:
        asked = self.serve(monkeypatch, fixture("njoyn-list.html"))
        jobs = providers.njoyn(self.TOKEN, "CGI")
        assert asked == ["https://cgi.njoyn.com/corp/xweb/xweb.asp?clid=21001&page=joblisting"]
        first = jobs[0]
        assert first.title == "ServiceNow Application Developer **"
        assert first.external_id == "J1226-1626"
        assert first.location == "Knoxville, United States"
        assert first.department == "Software Development / Engineering"
        assert first.apply_url == (
            "https://cgi.njoyn.com/corp/xweb/xweb.asp?clid=21001&page=JobDetails&jobid=J1226-1626"
        )
        assert len(jobs) == 3
        assert board_keys(first.apply_url) == [("njoyn", self.TOKEN)]

    def test_later_pages_are_asked_by_number(self, monkeypatch) -> None:
        one = fixture("njoyn-list.html").replace("Page 1 of 1", "Page 1 of 2")
        one = one.replace("Results (3)", "Results (4)")
        two = one.replace("J1226-1626", "J1226-9999")
        asked = self.serve(monkeypatch, one, two)
        paced: list[str] = []
        assert len(providers.njoyn(self.TOKEN, "CGI", pace=paced.append)) == 4
        assert asked[1].endswith("&page=joblisting&pn=2") and len(paced) == 1

    def test_fewer_than_counted_is_not_whole(self, monkeypatch) -> None:
        self.serve(monkeypatch, fixture("njoyn-list.html").replace("Results (3)", "Results (9)"))
        with pytest.raises(Incomplete):
            providers.njoyn(self.TOKEN, "CGI")

    def test_too_many_pages_are_not_read(self, monkeypatch) -> None:
        big = f"Page 1 of {njoyn_system.NJOYN_MAX_PAGES + 1}"
        self.serve(monkeypatch, fixture("njoyn-list.html").replace("Page 1 of 1", big))
        with pytest.raises(TooLarge):
            providers.njoyn(self.TOKEN, "CGI")

    def test_a_page_with_no_count_is_not_an_empty_board(self, monkeypatch) -> None:
        self.serve(monkeypatch, "<html>Sorry</html>")
        with pytest.raises(Incomplete):
            providers.njoyn(self.TOKEN, "CGI")

    def test_its_page_gives_the_description(self, monkeypatch) -> None:
        self.serve(monkeypatch, fixture("njoyn-list.html"))
        job = providers.njoyn(self.TOKEN, "CGI")[1]
        asked = self.serve(monkeypatch, fixture("njoyn-job.html"))
        read = providers.describe(job)
        assert asked == [job.apply_url]
        assert "root cause and trend analysis" in (read.description or "")
        assert "I'm Interested" not in (read.description or "")
