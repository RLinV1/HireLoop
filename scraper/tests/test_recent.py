"""The Jobs page reaches back two weeks (Raymond, 2026-12-15): the 2026-12-15
snapshot held 19,160 postings, 81% of them posted more than two weeks before,
some by over a year. A posting is dated by the employer's `posted_at`, else by
our own `first_seen_at`, and one with neither was just found."""

from __future__ import annotations

from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from workit_scraper import __main__ as run
from workit_scraper import feed, providers, store
from workit_scraper.providers import Job
from workit_scraper.shortlist import RECENT_DAYS, pick, recent, when
from workit_scraper.store import RunStats

NOW = datetime(2026, 12, 15, 12, tzinfo=UTC)


def job(eid: str = "1", **changes: object) -> Job:
    base = {
        "ats": "greenhouse",
        "token": "acme",
        "company": "Acme",
        "external_id": eid,
        "title": "Software Engineer Intern",
        "apply_url": f"https://example.test/acme/{eid}",
    }
    return Job(**{**base, **changes})


class TestRecent:
    def test_the_window_is_two_weeks(self) -> None:
        assert RECENT_DAYS == 14

    @pytest.mark.parametrize(
        ("posted_at", "kept"),
        [
            ("2026-12-15T09:00:00+00:00", True),
            ("2026-12-02T09:00:00Z", True),
            ("2026-12-01T12:00:00+00:00", True),  # exactly 14 days
            ("2026-12-01T11:59:59+00:00", False),
            ("2026-11-01T00:00:00+00:00", False),
            ("2025-06-30T00:00:00+00:00", False),
        ],
    )
    def test_by_the_employers_date(self, posted_at: str, kept: bool) -> None:
        assert recent(job(posted_at=posted_at), NOW) is kept

    def test_a_date_with_no_time_or_zone_is_utc_midnight(self) -> None:
        assert recent(job(posted_at="2026-12-02"), NOW)
        assert not recent(job(posted_at="2026-11-30"), NOW)
        assert recent(job(posted_at="2026-12-10T08:00:00"), NOW)

    def test_the_employers_date_wins_over_our_first_sighting(self) -> None:
        # An old posting found on a board's first read is still old.
        old = job(posted_at="2026-10-01T00:00:00+00:00", first_seen_at="2026-12-15T00:00:00+00:00")
        assert not recent(old, NOW)

    def test_with_no_date_our_first_sighting_dates_it(self) -> None:
        # TikTok's search and Rippling's list give no date.
        assert recent(job(first_seen_at="2026-12-10T00:00:00+00:00"), NOW)
        assert not recent(job(first_seen_at="2026-11-20T00:00:00+00:00"), NOW)

    def test_with_neither_it_was_just_found(self) -> None:
        assert recent(job(), NOW)

    def test_a_date_that_does_not_parse_is_no_date(self) -> None:
        assert recent(job(posted_at="Posted 30+ Days Ago"), NOW)
        assert not recent(job(posted_at="soon", first_seen_at="2026-10-01T00:00:00+00:00"), NOW)

    def test_when_reads_a_zone(self) -> None:
        assert when("2026-12-01T00:00:00-05:00") == datetime(2026, 12, 1, 5, tzinfo=UTC)
        assert when(None) is None
        assert when("") is None


class TestFeedAndClosings:
    """Only recent postings reach the feed; the rest stay in the store and are
    `filtered_out`, so the import closes them."""

    MON = "2026-12-14T09:00:00+00:00"

    def found(self, jobs: list[Job]) -> tuple[list[str], dict[str, str]]:
        boards = sorted({j.board_key for j in jobs})
        current = store.update(None, jobs, boards, RunStats(), self.MON)
        scraped = when(current.scraped_at)
        roles = pick(
            [j for j in current.jobs if current.is_listed(j) and recent(j, scraped)],
            is_new=lambda j: False,
        )
        return [r.apply_url for r in roles], feed.closings(current, roles)

    def test_an_old_posting_is_left_out_and_filtered_out(self) -> None:
        fresh = job("1", posted_at="2026-12-10T00:00:00+00:00")
        old = job("2", posted_at="2026-09-01T00:00:00+00:00")
        shown, closings = self.found([fresh, old])
        assert shown == [fresh.apply_url]
        assert closings == {old.apply_url: "filtered_out"}

    def test_an_undated_posting_seen_today_is_shown(self) -> None:
        shown, closings = self.found([job("1")])
        assert shown == [job("1").apply_url]
        assert closings == {}

    def test_the_window_counts_from_the_scrape_not_the_clock(self) -> None:
        # --offline re-renders an old store as of its own scrape.
        posted = job("1", posted_at="2026-12-01T09:00:00+00:00")
        assert self.found([posted])[0] == [posted.apply_url]


class TestPageReads:
    """A posting already older than the window gets no page read: its page would
    describe a card no one is shown."""

    def test_an_old_posting_needs_no_page(self) -> None:
        old = job("1", posted_at="2025-01-01T00:00:00+00:00")
        assert providers.PROVIDERS["greenhouse"].job_url
        assert not run.needs_page(old)

    def test_a_recent_or_undated_posting_still_needs_its_page(self) -> None:
        today = datetime.now(UTC).isoformat()
        assert run.needs_page(job("1", posted_at=today))
        assert run.needs_page(job("2"))

    def test_the_lane_skips_old_pages(self, monkeypatch, swap_provider) -> None:
        board = providers.Board("greenhouse", "acme", "Acme")
        today = datetime.now(UTC).isoformat()
        listed = [
            job("1", posted_at=today),
            job("2", posted_at="2025-01-01T00:00:00+00:00"),
        ]
        monkeypatch.setattr(run, "_scrape_one", lambda b, robots: (run.Outcome.OK, listed, None))
        fetched: list[str] = []
        swap_provider("greenhouse", describe=lambda j: fetched.append(j.external_id) or j)
        robots = SimpleNamespace(allows=lambda url: True, pace=lambda url: None)
        run.scrape([board], robots, {})
        assert fetched == ["1"]
