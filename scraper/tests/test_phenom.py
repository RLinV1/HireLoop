"""Phenom career sites: the widgets search and a posting's JSON-LD, trimmed from
BAE Systems' site."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from workit_scraper import providers
from workit_scraper.providers.urls import board_keys

FIXTURES = Path(__file__).parent / "fixtures" / "providers"
BOARD = "jobs.baesystems.com/global/en"


def search() -> dict:
    return json.loads((FIXTURES / "phenom-search.json").read_text(encoding="utf-8"))


def answer(monkeypatch, *payloads) -> list[dict]:
    asked: list[dict] = []
    waiting = iter(payloads)

    def post(url, payload, headers=None, opener=None):
        assert url == f"https://{BOARD}/widgets" and opener is not None
        asked.append(payload)
        found = next(waiting)
        if isinstance(found, Exception):
            raise found
        return found

    monkeypatch.setattr(providers.fetch, "_post_json", post)
    return asked


class TestPhenom:
    def test_the_search_lists_title_place_date_and_the_companys_own_link(self, monkeypatch) -> None:
        asked = answer(monkeypatch, search())
        jobs = providers.phenom(BOARD, "BAE Systems")
        assert [ask["from"] for ask in asked] == [0]
        first = jobs[0]
        assert first.title == "Contracts Intern, Summer 2027 (Cedar Rapids, IA)"
        assert first.apply_url == f"https://{BOARD}/job/{first.external_id}"
        assert first.location == "Cedar Rapids, Iowa, United States"
        assert first.posted_at == "2026-10-15T20:03:47.492000+00:00"
        assert len(jobs) == 2

    def test_a_long_board_is_paged_and_a_short_read_is_incomplete(self, monkeypatch) -> None:
        one, two = search()["refineSearch"]["data"]["jobs"]

        def page(*rows):
            return {"refineSearch": {"status": 200, "totalHits": 2, "data": {"jobs": list(rows)}}}

        asked = answer(monkeypatch, page(one), page(two))
        paced: list[str] = []
        assert len(providers.phenom(BOARD, "BAE Systems", pace=paced.append)) == 2
        assert [ask["from"] for ask in asked] == [0, 1]
        assert len(paced) == 1
        answer(monkeypatch, page(one), page())
        with pytest.raises(providers.Incomplete):
            providers.phenom(BOARD, "BAE Systems")
        answer(monkeypatch, page(one), providers.BoardNotFound("gone"))
        with pytest.raises(providers.Incomplete):
            providers.phenom(BOARD, "BAE Systems")
        answer(monkeypatch, page(one), page(one))
        with pytest.raises(providers.Incomplete):
            providers.phenom(BOARD, "BAE Systems")

    def test_a_huge_board_is_not_read(self, monkeypatch) -> None:
        answer(
            monkeypatch, {"refineSearch": {"status": 200, "totalHits": 6000, "data": {"jobs": []}}}
        )
        with pytest.raises(providers.TooLarge):
            providers.phenom(BOARD, "BAE Systems")

    def test_the_postings_page_gives_its_description(self, monkeypatch) -> None:
        answer(monkeypatch, search())
        job = providers.phenom(BOARD, "BAE Systems")[0]
        page = (FIXTURES / "phenom-job.html").read_text(encoding="utf-8")
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: page)
        read = providers.describe(job)
        assert read.description and "<" not in read.description
        assert read.posted_at == job.posted_at

    def test_an_error_answer_is_never_an_empty_board(self, monkeypatch) -> None:
        for found in ({"status": 500, "totalHits": 0, "data": {}}, {}):
            answer(monkeypatch, {"refineSearch": found})
            with pytest.raises(providers.Incomplete):
                providers.phenom(BOARD, "BAE Systems")

    def test_a_page_without_the_posting_is_read_again(self, monkeypatch) -> None:
        answer(monkeypatch, search())
        job = providers.phenom(BOARD, "BAE Systems")[0]
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: "<html></html>")
        with pytest.raises(providers.Incomplete):
            providers.describe(job)

    def test_a_posting_link_names_its_board(self) -> None:
        url = f"https://{BOARD}/job/129620BR/Task-Manager"
        assert board_keys(url) == [("phenom", BOARD)]
