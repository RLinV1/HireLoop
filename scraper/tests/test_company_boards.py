"""Amazon's own search, TalentBrew career sites, and ByteDance on TikTok's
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
from workit_scraper.providers.urls import board_keys
from workit_scraper.store import carry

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

    @pytest.mark.parametrize("token", ["lifeattiktok", "joinbytedance"])
    def test_a_posting_is_dated_by_its_id(self, monkeypatch, token) -> None:
        def row(posting_id: int) -> dict:
            return {"id": str(posting_id), "title": "Software Engineer Intern"}

        in_2090 = 3_786_912_000 << 32
        rows = [row(7714584826079480117), row(1_000 << 32), row(in_2090), row(12)]
        answer = {"code": 0, "data": {"count": len(rows), "job_post_list": rows}}
        monkeypatch.setattr(providers.fetch, "_post_json", lambda *a, **k: answer)
        dates = [job.posted_at for job in providers.tiktok(token, "x")]
        assert dates == ["2026-12-02T06:09:10+00:00", None, None, None]

    def test_a_stored_undated_posting_takes_the_date_on_the_next_read(self, monkeypatch) -> None:
        payload = json.loads(fixture("bytedance-list.json"))
        monkeypatch.setattr(providers.fetch, "_post_json", lambda *a, **k: payload)
        fresh = providers.tiktok("joinbytedance", "ByteDance")[0]
        stored = replace(fresh, posted_at=None, first_seen_at="2026-12-01T00:00:00+00:00")
        assert fresh.posted_at
        assert carry(fresh, {stored.key: stored}).posted_at == fresh.posted_at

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

    @pytest.mark.parametrize("answer", [{"error": None, "hits": 0, "jobs": []}, {"jobs": []}])
    def test_an_empty_answer_is_not_an_empty_board(self, monkeypatch, answer) -> None:
        self.serve(monkeypatch, answer)
        with pytest.raises(Incomplete):
            providers.amazon("amazon", "Amazon")

    def test_every_location_of_a_posting_is_named(self, monkeypatch) -> None:
        payload = json.loads(fixture("amazon-list.json"))
        cities = ["Sunnyvale, California, USA", "Seattle, Washington, USA"]
        payload["jobs"][0]["locations"] = [
            json.dumps({"normalizedLocation": city}) for city in [*cities, cities[0]]
        ]
        payload["jobs"][1]["locations"] = ["not json"]
        self.serve(monkeypatch, payload)
        jobs = providers.amazon("amazon", "Amazon")
        assert jobs[0].location == "Sunnyvale, California, USA; Seattle, Washington, USA"
        assert jobs[1].location == payload["jobs"][1]["normalized_location"]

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

    def test_a_sitemap_naming_no_job_is_not_an_empty_board(self, monkeypatch) -> None:
        sitemap = "<urlset><url><loc>https://jobs.intuit.com/category/data/1/2/3</loc></url></urlset>"
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: sitemap)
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


class TestDirectApply:
    TOKEN = "echostar.directapply.one"

    def test_a_board_is_its_sitemaps_jobs(self, monkeypatch) -> None:
        asked: list[str] = []
        text = fixture("directapply-sitemap.xml")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: asked.append(url) or text)
        jobs = providers.directapply(self.TOKEN, "EchoStar")
        assert asked == ["https://echostar.directapply.one/sitemap.xml"]
        assert [(job.title, job.location) for job in jobs] == [
            ("Inventory Specialist", "Mokena, IL, US"),
            ("Wireless Call Center Representative Paid Training", "Bluefield, WV, US"),
            ("Remote Customer Retention Senior Account Executive", "Saint Louis, MO, US"),
            ("Field Service Manager", "Fort Worth, US"),
            ("Lead Engineer AWS Cloud", "Hyderabad, IN"),
        ]
        first = jobs[0]
        assert first.apply_url == (
            "https://echostar.directapply.one/jobs/view/Inventory-Specialist/Mokena-IL-US/"
            "0cd687a92a24f14e2dd11234fc94c41d34c9988a741d5d8a78b43b50/"
        )
        assert board_keys(first.apply_url) == [("directapply", self.TOKEN)]

    @pytest.mark.parametrize("answer", ["<html>", "<urlset><url><loc>https://x.co/</loc></url></urlset>"])
    def test_an_answer_naming_no_job_is_not_an_empty_board(self, monkeypatch, answer) -> None:
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: answer)
        with pytest.raises(Incomplete):
            providers.directapply(self.TOKEN, "EchoStar")

    def test_its_page_gives_date_place_and_text(self, monkeypatch) -> None:
        sitemap, page = fixture("directapply-sitemap.xml"), fixture("directapply-job.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: sitemap)
        job = providers.directapply(self.TOKEN, "EchoStar")[0]
        asked: list[str] = []
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: asked.append(url) or page)
        read = providers.describe(job)
        assert asked == [job.apply_url]
        assert read.title == "Inventory Specialist"
        assert read.posted_at == "2026-12-16T00:00:00+00:00"
        assert read.page is not None
        assert read.page.offices == ("Mokena, Illinois, US",)
        assert read.page.facts.job_type == "full_time"
        assert "satellite dishes" in (read.description or "")
