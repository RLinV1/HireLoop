"""BrassRing talent gateways: the search page's session and the list it pages,
trimmed from General Atomics' site."""

from __future__ import annotations

import json
from dataclasses import replace
from pathlib import Path

import pytest

from workit_scraper import providers, store
from workit_scraper.providers.urls import board_keys

FIXTURES = Path(__file__).parent / "fixtures" / "providers"
BOARD = "partnerid=25539&siteid=5313"


def jobs_payload() -> dict:
    return json.loads((FIXTURES / "brassring-jobs.json").read_text(encoding="utf-8"))


def answer(monkeypatch, *payloads, home: str | None = None) -> list[tuple[dict, dict]]:
    asked: list[tuple[dict, dict]] = []
    waiting = iter(payloads)
    page = home or (FIXTURES / "brassring-home.html").read_text(encoding="utf-8")

    def get(url, opener=None):
        assert url.endswith(f"/Home/Home?{BOARD}") and opener is not None
        return page

    def post(url, payload, headers=None, opener=None):
        assert url.endswith("/Ajax/ProcessSortAndShowMoreJobs") and opener is not None
        asked.append((payload, headers))
        return next(waiting)

    monkeypatch.setattr(providers.fetch, "_get_text", get)
    monkeypatch.setattr(providers.fetch, "_post_json", post)
    return asked


class TestBrassRing:
    def test_the_list_reads_the_sites_own_title_and_place_fields(self, monkeypatch) -> None:
        asked = answer(monkeypatch, jobs_payload())
        jobs = providers.brassring(BOARD, "General Atomics")
        sent, headers = asked[0]
        assert (sent["partnerId"], sent["siteId"], sent["pageNumber"]) == ("25539", "5313", 1)
        assert sent["SortType"] == "AutoReq"
        assert sent["encryptedSessionValue"] == "^session-value="
        assert headers == {"RFT": "rft-token"}
        first = jobs[0]
        assert first.external_id == "5240641"
        assert first.title == "PC Board Designer"
        assert first.location == "Poway, California"
        assert first.department == "General Atomics Aeronautical Systems"
        assert first.posted_at == "2026-12-22T00:00:00+00:00"
        assert first.apply_url == (
            "https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad"
            f"?{BOARD}&PageType=JobDetails&jobid=5240641"
        )
        assert len(jobs) == 2

    def test_pages_until_the_count_and_a_short_read_is_incomplete(self, monkeypatch) -> None:
        one, two = jobs_payload()["Jobs"]["Job"]

        def page(*rows):
            return {"JobsCount": 2, "Jobs": {"Job": list(rows)}}

        asked = answer(monkeypatch, page(one), page(two))
        paced: list[str] = []
        assert len(providers.brassring(BOARD, "GA", pace=paced.append)) == 2
        assert [sent["pageNumber"] for sent, _ in asked] == [1, 2]
        assert len(paced) == 2
        answer(monkeypatch, page(one), page())
        with pytest.raises(providers.Incomplete):
            providers.brassring(BOARD, "GA")

    def test_a_page_without_a_search_session_is_unread_not_missing(self, monkeypatch) -> None:
        answer(monkeypatch, home="<html>Sorry</html>")
        with pytest.raises(providers.Incomplete):
            providers.brassring(BOARD, "GA")

    def test_an_empty_site_is_a_real_board(self, monkeypatch) -> None:
        answer(monkeypatch, {"JobsCount": 0, "Jobs": None})
        assert providers.brassring(BOARD, "GA") == []

    def test_an_edited_posting_keeps_the_earliest_date_seen(self, monkeypatch) -> None:
        answer(monkeypatch, jobs_payload())
        fresh = providers.brassring(BOARD, "GA")[0]
        old = replace(fresh, posted_at="2026-10-01T00:00:00+00:00")
        assert store.carry(fresh, {old.key: old}).posted_at == old.posted_at
        assert store.carry(old, {fresh.key: fresh}).posted_at == old.posted_at
        undated = replace(fresh, posted_at=None)
        assert store.carry(undated, {old.key: old}).posted_at == old.posted_at

    def test_a_posting_link_names_its_board(self) -> None:
        url = (
            "https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad"
            f"?{BOARD}&PageType=JobDetails&jobid=1"
        )
        assert board_keys(url) == [("brassring", BOARD)]
