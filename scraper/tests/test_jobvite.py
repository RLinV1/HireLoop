"""Jobvite reader and page reader: real response shapes, empty boards, JSON-LD
detail parsing and the apply_link pattern.

Each fixture in ``fixtures/providers/`` is a trimmed Jobvite response.
"""

from __future__ import annotations

import time
import urllib.error
from pathlib import Path

import pytest

from workit_scraper import providers
from workit_scraper.providers.model import BoardNotFound, Incomplete, TooLarge

FIXTURES = Path(__file__).parent / "fixtures" / "providers"


def fixture_text(name: str) -> str:
    return (FIXTURES / name).read_text(encoding="utf-8")


class TestJobvite:
    def test_the_list_reads_postings_with_all_fields(self, monkeypatch) -> None:
        asked: list[str] = []
        html = fixture_text("jobvite-list.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: asked.append(url) or html)
        jobs = providers.jobvite("examplecorp", "Example Corp")
        assert len(asked) == 1
        assert "jobs.jobvite.com/examplecorp" in asked[0]
        assert len(jobs) == 3

        first = jobs[0]
        assert first.title == "Software Engineering Intern (Summer 2027)"
        assert first.external_id == "oABC1234"
        assert first.apply_url == "https://jobs.jobvite.com/examplecorp/job/oABC1234"
        assert first.location == "Chicago, Illinois"
        assert first.page is None

    def test_multi_location_is_none(self, monkeypatch) -> None:
        html = fixture_text("jobvite-list.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: html)
        jobs = providers.jobvite("examplecorp", "Example Corp")
        second = jobs[1]
        assert second.location is None

    def test_remote_location(self, monkeypatch) -> None:
        html = fixture_text("jobvite-list.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: html)
        jobs = providers.jobvite("examplecorp", "Example Corp")
        third = jobs[2]
        assert third.location == "Remote"

    def test_empty_board_returns_no_jobs(self, monkeypatch) -> None:
        monkeypatch.setattr(
            providers.fetch,
            "_get_text",
            lambda url: "<html><body><table class='jv-job-list'></table></body></html>",
        )
        jobs = providers.jobvite("empty", "Empty Corp")
        assert jobs == []

    def test_missing_board_raises_board_not_found(self, monkeypatch) -> None:
        def raise_redirect(url):
            raise urllib.error.HTTPError(
                "https://search.jobvite.com?invalid=1",
                302,
                "refused cross-origin redirect",
                {},
                None,
            )

        monkeypatch.setattr(providers.fetch, "_get_text", raise_redirect)
        with pytest.raises(BoardNotFound):
            providers.jobvite("nosuch", "No Such Corp")

    def test_deduplicates_by_id(self, monkeypatch) -> None:
        """A job ID appearing twice in the HTML is kept once."""
        html = fixture_text("jobvite-list.html")
        doubled = html + html
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: doubled)
        jobs = providers.jobvite("examplecorp", "Example Corp")
        assert len(jobs) == 3

    def test_markup_inside_a_link_stays_out_of_the_title(self, monkeypatch) -> None:
        html = fixture_text("jobvite-list-blocks.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: html)
        first, second = providers.jobvite("examplecorp", "Example Corp")
        assert first.title == "Geospatial Analytics & Mapping Intern"
        assert first.location == "Africa - Various Locations, Kenya & Uganda"
        assert second.title == "Junior Developer | Req#4505"
        assert second.location is None

    def test_show_more_is_followed_to_every_page(self, monkeypatch) -> None:
        asked: list[str] = []
        paced: list[str] = []

        def get(url: str) -> str:
            asked.append(url)
            if "/search" not in url:
                return fixture_text("jobvite-list-more.html")
            return fixture_text(f"jobvite-search-{url[-1]}.html")

        monkeypatch.setattr(providers.fetch, "_get_text", get)
        jobs = providers.jobvite("examplecorp", "Example Corp", pace=paced.append)
        search = "https://jobs.jobvite.com/examplecorp/search?c=Research+%26+Design&p="
        assert asked[1:] == [search + "0", search + "1"]
        assert paced == asked[1:]
        assert [j.external_id for j in jobs] == ["oAAA0001", "oAAA0002", "oAAA0003"]
        assert jobs[1].location == "Zürich & Bern, Switzerland"

    @pytest.mark.parametrize("label", ["View all 3 jobs", "<span>Show More</span>"])
    def test_a_search_link_is_followed_whatever_its_text(self, monkeypatch, label) -> None:
        listed = fixture_text("jobvite-list-more.html").replace("<strong>Show More</strong>", label)

        def get(url: str) -> str:
            if "/search" not in url:
                return listed
            return fixture_text(f"jobvite-search-{url[-1]}.html")

        monkeypatch.setattr(providers.fetch, "_get_text", get)
        assert len(providers.jobvite("examplecorp", "Example Corp")) == 3

    def test_an_unclosed_job_link_over_blank_space_returns_quickly(self, monkeypatch) -> None:
        page = '<a href="/examplecorp/job/oAAA0001">' + " " * 2000
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: page)
        started = time.monotonic()
        assert providers.jobvite("examplecorp", "Example Corp") == []
        assert time.monotonic() - started < 2

    @pytest.mark.parametrize("second", ["", "<p>moved</p>", None])
    def test_a_short_read_is_incomplete(self, monkeypatch, second) -> None:
        def get(url: str) -> str:
            if "/search" not in url:
                return fixture_text("jobvite-list-more.html")
            if url.endswith("p=0"):
                return fixture_text("jobvite-search-0.html")
            if second is None:
                raise BoardNotFound(url)
            return second

        monkeypatch.setattr(providers.fetch, "_get_text", get)
        with pytest.raises(Incomplete):
            providers.jobvite("examplecorp", "Example Corp")

    def test_a_count_over_the_cap_is_too_large(self, monkeypatch) -> None:
        page = fixture_text("jobvite-search-0.html").replace("of 3", "of 9000")
        monkeypatch.setattr(
            providers.fetch,
            "_get_text",
            lambda url: page if "/search" in url else fixture_text("jobvite-list-more.html"),
        )
        with pytest.raises(TooLarge):
            providers.jobvite("examplecorp", "Example Corp")

    def test_robots_must_allow_the_search_path(self) -> None:
        assert providers.robots_urls("jobvite", "examplecorp") == [
            "https://jobs.jobvite.com/examplecorp",
            "https://jobs.jobvite.com/examplecorp/search",
        ]


class TestDescribeJobvite:
    def test_a_page_without_json_ld_is_read_from_its_html(self, monkeypatch) -> None:
        html = fixture_text("jobvite-detail-no-ld.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: html)
        job = providers.Job(
            "jobvite", "examplecorp", "Example Corp", "oAAA0001", "Software Intern", "u"
        )
        read = providers.describe_jobvite(job)
        assert "pursuing a degree" in read.description
        assert "Apply" not in read.description
        assert read.places == ("Overland Park, Kansas", "Troy, Michigan")
        assert read.posted_at is None

    def test_description_and_facts_from_detail(self, monkeypatch, swap_provider) -> None:
        html = fixture_text("jobvite-detail.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: html)
        job = providers.Job(
            ats="jobvite",
            token="examplecorp",
            company="Example Corp",
            external_id="oABC1234",
            title="Software Engineering Intern (Summer 2027)",
            apply_url="https://jobs.jobvite.com/examplecorp/job/oABC1234",
            location="Chicago, Illinois",
        )
        result = providers.describe_jobvite(job)
        assert result.page is not None
        assert "12-week paid summer internship" in (result.description or "")
        assert "Currently pursuing" in (result.description or "")
        assert result.posted_at is not None and result.posted_at.startswith("2026-10-15")
        # Pay from baseSalary.
        assert result.facts.pay is not None
        assert result.facts.pay.currency == "USD"
        assert result.facts.pay.low == 25.0
        assert result.facts.pay.high == 40.0
        assert result.facts.pay.period == "hour"

    def test_no_json_ld_gives_empty_page(self, monkeypatch, swap_provider) -> None:
        monkeypatch.setattr(
            providers.fetch, "_get_text", lambda url: "<html><body>No schema</body></html>"
        )
        job = providers.Job(
            ats="jobvite",
            token="examplecorp",
            company="Example Corp",
            external_id="oABC1234",
            title="Software Engineering Intern (Summer 2027)",
            apply_url="https://jobs.jobvite.com/examplecorp/job/oABC1234",
        )
        result = providers.describe_jobvite(job)
        assert result.page is not None
        assert result.description is None

    def test_place_from_json_ld(self, monkeypatch, swap_provider) -> None:
        html = fixture_text("jobvite-detail.html")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: html)
        job = providers.Job(
            ats="jobvite",
            token="examplecorp",
            company="Example Corp",
            external_id="oABC1234",
            title="Software Engineering Intern (Summer 2027)",
            apply_url="https://jobs.jobvite.com/examplecorp/job/oABC1234",
        )
        result = providers.describe_jobvite(job)
        assert result.page is not None
        assert result.page.offices == ("Chicago, Illinois",)


class TestProviderRecord:
    def test_apply_link_matches(self) -> None:
        pattern = providers.PROVIDERS["jobvite"].apply_link
        m = pattern.search("https://jobs.jobvite.com/tylertech/job/oAVOAfwD?nl=1&fr=false")
        assert m and m.group(1) == "tylertech"

    def test_apply_link_rejects_non_job_path(self) -> None:
        pattern = providers.PROVIDERS["jobvite"].apply_link
        assert pattern.search("https://jobs.jobvite.com/tylertech") is None

    def test_paged(self) -> None:
        assert providers.PROVIDERS["jobvite"].paged is True

    def test_has_describe(self) -> None:
        assert providers.PROVIDERS["jobvite"].describe is not None
