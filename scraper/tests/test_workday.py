"""Workday (KAN-134): a board read whole, 20 postings a request, or not at all.

Every row and record below is a real response from 2026-10-10 (Axos, Bose,
General Motors, NVIDIA), trimmed to the fields the reader uses. Where a test needs
a board small enough to page by hand, the page size or the cap is shrunk instead
of the data; those are marked.
"""

from __future__ import annotations

import json
import threading
import urllib.error
from dataclasses import replace
from datetime import UTC, date, datetime, timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from types import SimpleNamespace

import pytest

from build_boards import tokens
from workit_scraper import __main__ as run
from workit_scraper import polite, providers, shortlist, store, web
from workit_scraper.board_read import ReadStatus, read_board
from workit_scraper.details import Facts, Pay
from workit_scraper.providers import BoardNotFound, Incomplete, Job, Page, TooLarge
from workit_scraper.store import BoardReads, RunStats, Store

AXOS = "axos.wd5/axos"
BOSE = "boseallaboutme.wd503/bose_careers"


def test_public_sitemap_keeps_verified_jobs_without_claiming_a_complete_read(monkeypatch):
    origin = "https://axos.wd5.myworkdayjobs.com"
    sitemap = f"{origin}/Axos/siteMap.xml"
    fresh = f"{origin}/en-US/Axos/job/Omaha-NE/Accounting-Intern_JR5618"
    stale = f"{origin}/Axos/job/Omaha-NE/Marketing-Intern_JR5619"
    forbidden = f"{origin}/Axos/job/Omaha-NE/Legal-Intern_JR5620"
    robots = f"User-agent: *\nDisallow: /Axos/job/Omaha-NE/Legal-Intern\nSitemap: {sitemap}"
    entries = [fresh, stale, forbidden, "https://example.com/Axos/job/Other/Intern_JR23"]
    xml = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(
        f"<url><loc>{url}</loc></url>" for url in entries
    ) + "</urlset>"
    requests = []

    def get(url, **kwargs):
        requests.append(url)
        if url == f"{origin}/robots.txt":
            return robots.encode()
        if url == sitemap:
            return xml.encode()
        assert url in (fresh, stale)
        days = 1 if url == fresh else 40
        payload = json.dumps({
            "@type": "JobPosting", "title": "Accounting Intern",
            "datePosted": (datetime.now(UTC) - timedelta(days=days)).date().isoformat(),
            "description": "<p>Prepare monthly financial reports.</p>",
            "jobLocation": {"address": {"addressLocality": "Omaha", "addressRegion": "NE"}},
        })
        return f'<script type="application/ld+json">{payload}</script>'.encode()

    monkeypatch.setenv("JOBS_WORKDAY_SITEMAPS", "1")
    monkeypatch.setattr(web, "get", get)
    board = providers.Board("workday", AXOS, "Axos")
    jobs, stats, complete, missing = run.scrape([board], polite.Robots(), {})
    assert stats.partial_boards == (board.key,)
    assert complete == missing == []
    assert requests == [f"{origin}/robots.txt", sitemap, fresh, stale]
    [job] = jobs
    assert job.title == "Accounting Intern"
    assert job.places == ("Omaha, NE",)
    assert job.apply_url == f"{origin}/axos/job/Omaha-NE/Accounting-Intern_JR5618"
    assert job.description == "Prepare monthly financial reports."


def test_workday_rejects_a_challenge_on_robots_before_any_listing_request(monkeypatch):
    requests = []

    def get(url, **kwargs):
        requests.append(url)
        raise urllib.error.HTTPError(url, 429, "challenge", {"cf-mitigated": "challenge"}, None)

    monkeypatch.setenv("JOBS_WORKDAY_SITEMAPS", "1")
    monkeypatch.setattr(web, "get", get)
    result = read_board(providers.Board("workday", AXOS, "Axos"), polite.Robots())
    assert result.status is ReadStatus.SKIPPED
    assert result.reason == "robots.txt unavailable"
    assert requests == ["https://axos.wd5.myworkdayjobs.com/robots.txt"]


def test_workday_uses_json_details_only_for_a_normal_public_page(monkeypatch):
    origin = "https://axos.wd5.myworkdayjobs.com"
    sitemap = f"{origin}/Axos/siteMap.xml"
    intern = f"{origin}/Axos/job/Tax-Intern_JR10"
    blocked = f"{origin}/Axos/job/Tax-Intern_JR11"
    xml = f"<urlset><url><loc>{intern}</loc></url><url><loc>{blocked}</loc></url></urlset>"
    pages = {sitemap: xml, blocked: '<div data-automation-id="cloudflare_error"></div>',
             intern: "<script>window.workday = {}</script>"}
    looked_up = []

    def detail(url):
        looked_up.append(url)
        return {"jobPostingInfo": {"title": "Tax Intern", "jobDescription": "Prepare taxes.",
                                   "startDate": datetime.now(UTC).date().isoformat()}}

    monkeypatch.setattr(providers.fetch, "_get_text", lambda url, **kwargs: pages[url])
    monkeypatch.setattr(providers.fetch, "_get_json", detail)
    [job] = providers.systems.workday.public_postings(
        AXOS, "Axos", [sitemap], allows=lambda url: True, pace=lambda url: None
    )
    assert (job.title, job.description) == ("Tax Intern", "Prepare taxes.")
    assert looked_up == [f"{origin}/wday/cxs/axos/axos/job/Tax-Intern_JR10"]


def test_workday_does_not_treat_a_missing_count_as_an_empty_board(monkeypatch):
    monkeypatch.setattr(providers.fetch, "_post_json", lambda *args: {"jobPostings": []})
    with pytest.raises(Incomplete, match="posting count"):
        providers.workday(AXOS, "Axos")


def test_a_sitemap_sample_can_publish_jobs_but_cannot_close_jobs(tmp_path):
    monday = "2026-12-21T09:00:00+00:00"
    tuesday = "2026-12-22T09:00:00+00:00"
    wednesday = "2026-12-23T09:00:00+00:00"
    key = f"workday/{AXOS}"
    original = Job("workday", AXOS, "Axos", "1", "Accounting Intern", "https://example.test/1")
    sample = replace(original, external_id="2", apply_url="https://example.test/2")
    previous = store.update(None, [original], [key], RunStats(), monday)
    run = store.update(previous, [sample], [], RunStats(partial_boards=(key,)), tuesday)
    assert run.sampled_at == {key: tuesday}
    assert run.boards[key].last_read_at == monday
    assert all(run.is_listed(job) for job in run.jobs)
    path = tmp_path / "jobs.json"
    store.save(run, path)
    restored = store.load(path)
    assert restored == replace(run, jobs=sorted(run.jobs, key=lambda job: job.key))
    partly_missing = store.update(restored, [], [key], RunStats(), wednesday)
    assert all(partly_missing.is_listed(job) for job in partly_missing.jobs)

# Axos's board, its first rows in the order Workday sent them (of 243).
AXOS_ROWS = [
    {
        "title": "Commercial Lending Operations Lead",
        "externalPath": "/job/Remote-USA/Commercial-Lending-Operations-Lead_JR5061",
        "locationsText": "Remote, USA",
        "postedOn": "Posted Yesterday",
        "remoteType": "Remote",
        "bulletFields": ["JR5061"],
    },
    {
        "title": "Accounting Intern",
        "externalPath": "/job/Omaha-NE/Accounting-Intern_JR5618",
        "locationsText": "Omaha, NE",
        "postedOn": "Posted 2 Days Ago",
        "remoteType": "Onsite",
        "bulletFields": ["JR5618"],
    },
    {
        "title": "Commercial Lending Intern",
        "externalPath": "/job/Menlo-Park-CA/Commercial-Lending-Intern_JR5695",
        "locationsText": "2 Locations",
        "postedOn": "Posted 2 Days Ago",
        "remoteType": "Onsite",
        "bulletFields": ["JR5695"],
    },
]

# Bose's Data Engineer co-op, from its own record: three places, an hourly range.
BOSE_RECORD = {
    "jobPostingInfo": {
        "title": "Data Engineer Co-Op",
        "jobDescription": (
            "<h1><b><u>Job Description</u></b></h1><p><b>ABOUT BOSE</b></p>"
            "<p>You know the moment.</p><br />"
            "At Bose, you're inspired to be and do your best and are rewarded for your "
            "unique talents! The hiring range for this position in the primary work "
            "location of Framingham, Massachusetts is: $21.15-$29.09 per hour.The hiring "
            "range for other Bose work locations may vary."
        ),
        "location": "US, MA - Framingham",
        "additionalLocations": ["US, MI - Bloomfield Hills", "US, GA - Atlanta"],
        "postedOn": "Posted 3 Days Ago",
        "startDate": "2026-10-07",
        "timeType": "Full time",
        "jobReqId": "R29270",
        "externalUrl": "https://boseallaboutme.wd503.myworkdayjobs.com/Bose_Careers/job/US-MA---Framingham/Data-Engineer-Co-Op_R29270",
    },
    "hiringOrganization": {"name": "Bose Corporation, U.S.A", "url": ""},
}

# General Motors' AI research internship: `remoteType` says Hybrid, and the text
# says both ("Hybrid: This internship is categorized as on-site ... 3 days a week").
GM_RECORD = {
    "jobPostingInfo": {
        "title": "2027 Summer Intern, AI Research, Embodied AI",
        "jobDescription": (
            "<p><b>Job Description</b></p><p><b>Work Arrangement:</b></p>"
            "<p>Hybrid: This internship is categorized as on-site. The selected intern "
            "is expected to report to the office 3 days a week.</p>"
        ),
        "location": "Sunnyvale, California, United States of America",
        "postedOn": "Posted Yesterday",
        "startDate": "2026-10-09",
        "timeType": "Full time",
        "remoteType": "Hybrid",
    }
}

# NVIDIA's first page's filters: it reports 2,000 postings and has 2,676. Three
# filters agree on that, and only the job family has no value at the cap.
NVIDIA_FACETS = [
    {
        "facetParameter": "jobFamilyGroup",
        "values": [
            {"descriptor": "Engineering", "id": "0c40f6bd1d8f10ae43ffaefd46dc7e78", "count": 1723},
            {"descriptor": "Sales", "id": "0c40f6bd1d8f10ae43ffcac5bbec7e90", "count": 329},
            {
                "descriptor": "Univ Employment",
                "id": "0c40f6bd1d8f10ae43ffda1e8d447e94",
                "count": 142,
            },
            {"descriptor": "Operations", "id": "0c40f6bd1d8f10ae43ffc3fc7d8c7e8a", "count": 118},
            {
                "descriptor": "Program Manager",
                "id": "0c40f6bd1d8f10ae43ffc668c6847e8c",
                "count": 103,
            },
            {"descriptor": "Marketing", "id": "0c40f6bd1d8f10ae43ffc19725ec7e88", "count": 91},
            {
                "descriptor": "IT - Information Technology",
                "id": "0c40f6bd1d8f10ae43ffbd1459047e84",
                "count": 45,
            },
            {"descriptor": "Research", "id": "0c40f6bd1d8f10ae43ffc8817cf47e8e", "count": 35},
            {"descriptor": "Finance", "id": "0c40f6bd1d8f10ae43ffb5dd06f47e7e", "count": 33},
            {
                "descriptor": "Professional Services",
                "id": "e8bdc341a93101bd5f4d2b0a1c005e36",
                "count": 32,
            },
            {"descriptor": "Human Resources", "id": "0c40f6bd1d8f10ae43ffbac3680c7e82", "count": 8},
            {
                "descriptor": "Business Development",
                "id": "0c40f6bd1d8f10ae43ffac5fdfac7e76",
                "count": 8,
            },
            {"descriptor": "Legal", "id": "0c40f6bd1d8f10ae43ffbf4412147e86", "count": 4},
            {"descriptor": "Facilities", "id": "0c40f6bd1d8f10ae43ffb3a6aaac7e7c", "count": 4},
            {"descriptor": "Administration", "id": "0c40f6bd1d8f10ae43ffaa1e1d6c7e74", "count": 1},
        ],
    },
    {
        "facetParameter": "workerSubType",
        "values": [
            {
                "descriptor": "Regular Employee",
                "id": "0c40f6bd1d8f10adf6dae161b1844a15",
                "count": 2267,
            },
            {"descriptor": "Management", "id": "0c40f6bd1d8f10adf6dae2cd57444a16", "count": 207},
            {
                "descriptor": "Intern (Fixed Term)",
                "id": "0c40f6bd1d8f10adf6dae42e46d44a17",
                "count": 140,
            },
            {
                "descriptor": "New College Graduate",
                "id": "ab40a98049581037a3ada55b087049b7",
                "count": 59,
            },
            {
                "descriptor": "Regular Employee (Fixed Term)",
                "id": "cc40d60d614c01809d56fe967144ce2c",
                "count": 2,
            },
            {
                "descriptor": "Academic (Fixed Term)",
                "id": "ec9560ee6dc71001d6f3cf17ea640000",
                "count": 1,
            },
        ],
    },
    {
        "facetParameter": "timeType",
        "values": [
            {"descriptor": "Full time", "id": "5509c0b5959810ac0029943377d47364", "count": 2674},
            {"descriptor": "Part time", "id": "5509c0b5959810ac00299430e7947363", "count": 2},
        ],
    },
]


def board_pages(monkeypatch, pages: dict) -> list:
    """Answer each list request by (facet key, offset); record what was asked.

    The facet key is a sorted tuple of ``(param, value_id)`` pairs, or ``()`` for
    an unfiltered request.
    """
    asked: list = []

    def post(url: str, payload: dict) -> dict:
        facets = payload["appliedFacets"]
        key = tuple(sorted((k, v[0]) for k, v in facets.items())) if facets else ()
        asked.append((key, payload["offset"]))
        assert (
            payload["limit"] == providers.systems.workday.WORKDAY_PAGE
            and payload["searchText"] == ""
        )
        return pages[(key, payload["offset"])]

    monkeypatch.setattr(providers.fetch, "_post_json", post)
    return asked


class TestTokens:
    def test_a_token_names_tenant_data_centre_and_site(self) -> None:
        assert providers.listing_url("workday", "nvidia.wd5/nvidiaexternalcareersite") == (
            "https://nvidia.wd5.myworkdayjobs.com/wday/cxs/nvidia/nvidiaexternalcareersite/jobs"
        )
        assert providers.job_url("workday", BOSE, "/job/US-MA---Framingham/X_R1") == (
            "https://boseallaboutme.wd503.myworkdayjobs.com"
            "/wday/cxs/boseallaboutme/bose_careers/job/US-MA---Framingham/X_R1"
        )

    def test_robots_must_allow_the_careers_site_too(self) -> None:
        assert providers.robots_urls("workday", "cat.wd5/caterpillarcareers") == [
            "https://cat.wd5.myworkdayjobs.com/wday/cxs/cat/caterpillarcareers/jobs",
            "https://cat.wd5.myworkdayjobs.com/caterpillarcareers/",
        ]
        assert providers.robots_urls("lever", "palantir") == [
            "https://api.lever.co/v0/postings/palantir?mode=json"
        ]


class TestList:
    def test_a_board_is_read_page_by_page_and_each_page_is_paced(self, monkeypatch) -> None:
        # Shrunk: two postings a page, so three postings take two requests.
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_PAGE", 2)
        asked = board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 3, "jobPostings": AXOS_ROWS[:2]},
                # Workday sends the count on the first page only.
                ((), 2): {"total": 0, "jobPostings": AXOS_ROWS[2:]},
            },
        )
        paced: list[str] = []
        jobs = providers.workday(AXOS, "Axos", pace=paced.append)
        assert asked == [((), 0), ((), 2)]
        # The first request is paced by the caller, like every board's.
        assert paced == ["https://axos.wd5.myworkdayjobs.com/wday/cxs/axos/axos/jobs"]
        assert [j.external_id for j in jobs] == [r["externalPath"] for r in AXOS_ROWS]
        lead, intern, two_places = jobs
        assert lead.apply_url == (
            "https://axos.wd5.myworkdayjobs.com/axos"
            "/job/Remote-USA/Commercial-Lending-Operations-Lead_JR5061"
        )
        assert (lead.location, intern.location) == ("Remote, USA", "Omaha, NE")
        # "2 Locations" is no place; the posting's own record names them.
        assert two_places.location is None
        assert lead.page is None and lead.key.startswith("workday/axos.wd5/axos#/job/")

    def test_an_empty_board_is_a_board(self, monkeypatch) -> None:
        board_pages(monkeypatch, {((), 0): {"total": 0, "jobPostings": []}})
        assert providers.workday(AXOS, "Axos") == []

    def test_a_row_with_no_path_counts_but_is_no_posting(self, monkeypatch) -> None:
        # AT&T's list, offset 640: a requisition number and nothing else. Workday
        # counts it in the total, so the read adds up only if we count it too.
        unlinked = {"bulletFields": ["R-123620"]}
        board_pages(monkeypatch, {((), 0): {"total": 3, "jobPostings": [*AXOS_ROWS[:2], unlinked]}})
        jobs = providers.workday("att.wd1/attgeneral", "AT&T")
        assert [j.title for j in jobs] == [
            "Commercial Lending Operations Lead",
            "Accounting Intern",
        ]

    def test_pages_that_do_not_add_up_are_no_read(self, monkeypatch) -> None:
        # Shrunk page. A posting added mid-read pushes one along: page two repeats
        # the last of page one, and one posting is never seen.
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_PAGE", 2)
        board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 4, "jobPostings": AXOS_ROWS[:2]},
                ((), 2): {"total": 0, "jobPostings": AXOS_ROWS[1:3]},
            },
        )
        with pytest.raises(Incomplete):
            providers.workday(AXOS, "Axos")

    def test_a_later_page_not_found_is_no_read(self, monkeypatch) -> None:
        # Only the first request can say the board is gone; a 404 on a later page
        # is a page we could not read, and closes nothing.
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_PAGE", 2)

        def post(url: str, payload: dict) -> dict:
            if payload["offset"]:
                raise BoardNotFound(url)
            return {"total": 3, "jobPostings": AXOS_ROWS[:2]}

        monkeypatch.setattr(providers.fetch, "_post_json", post)
        with pytest.raises(Incomplete):
            providers.workday(AXOS, "Axos")

    def test_a_board_past_the_limit_is_read_to_the_limit_then_skipped(self, monkeypatch) -> None:
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_PAGE", 2)
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_MAX", 4)
        asked = board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 25026, "jobPostings": AXOS_ROWS[:2]},
                ((), 2): {"total": 0, "jobPostings": AXOS_ROWS[1:]},
            },
        )
        with pytest.raises(TooLarge):
            providers.workday(AXOS, "Axos", pace=lambda url: None)
        assert asked == [((), 0), ((), 2)]

    def test_no_such_tenant_is_a_422(self, monkeypatch) -> None:
        def post(url: str, payload: dict) -> dict:
            raise urllib.error.HTTPError(url, 422, "Unprocessable Entity", None, None)

        monkeypatch.setattr(providers.fetch, "_post_json", post)
        with pytest.raises(BoardNotFound):
            providers.workday("nosuchtenant123.wd5/external", "Nobody")


def dated(number: int, posted: str | None) -> dict:
    return {"title": "Software Intern", "externalPath": f"/job/x/{number}", "postedOn": posted}


NEW = "Posted 3 Days Ago"
EDGE = "Posted 15 Days Ago"
OLD = "Posted 16 Days Ago"
OLDEST = "Posted 30+ Days Ago"


class TestWindow:
    def read(self, monkeypatch, *pages: list[dict], total: int = 100, **patches):
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_PAGE", 2)
        for name, value in patches.items():
            monkeypatch.setattr(providers.systems.workday, name, value)
        asked = board_pages(
            monkeypatch,
            {
                ((), 2 * i): {"total": total if i == 0 else 0, "jobPostings": page}
                for i, page in enumerate(pages)
            },
        )
        jobs = providers.workday(AXOS, "Axos", pace=lambda url: None)
        return [j.external_id.removeprefix("/job/x/") for j in jobs], len(asked)

    def test_a_read_stops_at_two_pages_in_a_row_older_than_the_window(self, monkeypatch) -> None:
        jobs = self.read(
            monkeypatch,
            [dated(1, NEW), dated(2, NEW)],
            [dated(3, EDGE), dated(4, OLD)],
            [dated(5, OLD), dated(6, OLDEST)],
            [dated(7, OLD), dated(8, OLDEST)],
            [dated(9, OLD), dated(10, OLDEST)],
        )
        assert jobs[1] == 4

    def test_one_old_page_stops_nothing_since_it_can_be_pinned(self, monkeypatch) -> None:
        jobs = self.read(
            monkeypatch,
            [dated(1, OLDEST), dated(2, OLDEST)],
            [dated(3, NEW), dated(4, NEW)],
            [dated(5, OLDEST), dated(6, OLDEST)],
            [dated(7, NEW), dated(8, NEW)],
            total=8,
        )
        assert jobs[1] == 4

    def test_a_row_with_no_readable_date_never_stops_a_read(self, monkeypatch) -> None:
        jobs = self.read(
            monkeypatch,
            [dated(1, NEW), dated(2, NEW)],
            [dated(3, None), dated(4, OLD)],
            [dated(5, "Posted recently"), dated(6, OLD)],
            [dated(7, OLD), dated(8, OLD)],
            [dated(9, OLD), dated(10, OLD)],
        )
        assert jobs[1] == 5

    @pytest.mark.parametrize("patches", [{"WORKDAY_MAX": 6}, {"WORKDAY_CAP": 100}])
    def test_a_board_too_large_or_capped_is_read_through_its_window(
        self, monkeypatch, patches
    ) -> None:
        jobs = self.read(
            monkeypatch, [dated(1, NEW)] * 2, [dated(3, OLD)] * 2, [dated(5, OLD)] * 2, **patches
        )
        assert jobs == (["1", "3", "5"], 3)

    def test_a_window_past_the_cap_is_split_by_facets(self, monkeypatch) -> None:
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 3)
        facets = [
            {"facetParameter": "jobFamilyGroup", "values": [
                {"id": "eng", "count": 1}, {"id": "univ", "count": 2}]},
            {"facetParameter": "timeType", "values": [{"id": "full", "count": 3}]},
        ]  # fmt: skip
        asked = board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 3, "jobPostings": [dated(1, NEW)], "facets": facets},
                ((("jobFamilyGroup", "eng"),), 0): {"total": 1, "jobPostings": [dated(1, NEW)]},
                ((("jobFamilyGroup", "univ"),), 0): {
                    "total": 2,
                    "jobPostings": [dated(2, NEW), dated(3, NEW)],
                },
            },
        )
        assert len(providers.workday(AXOS, "Axos", pace=lambda url: None)) == 3
        assert len(asked) == 3


class TestRefusals:
    URL = "https://a.wd1.myworkdayjobs.com/wday/cxs/a/s/jobs"

    @pytest.fixture(autouse=True)
    def clock(self, monkeypatch):
        clock = SimpleNamespace(now=1000.0, slept=[])
        clock.monotonic = lambda: clock.now

        def sleep(seconds: float) -> None:
            clock.slept.append(seconds)
            clock.now += seconds

        clock.sleep = sleep
        monkeypatch.setattr(providers.fetch, "time", clock)
        monkeypatch.setattr(providers.fetch, "_holds", {})
        monkeypatch.setattr(providers.fetch, "_slots", {})
        providers.fetch.reset_refusals()
        yield clock
        providers.fetch.reset_refusals()

    def answers(self, *replies):
        left, asked = list(replies), []

        def fetch() -> bytes:
            asked.append(1)
            reply = left.pop(0) if len(left) > 1 else left[0]
            if isinstance(reply, Exception):
                raise reply
            return reply

        return fetch, asked

    def refusal(self, retry_after: str | None = None) -> urllib.error.HTTPError:
        headers = {"Retry-After": retry_after} if retry_after else {}
        return urllib.error.HTTPError(self.URL, 429, "Too Many Requests", headers, None)

    def test_a_refusal_waits_briefly_and_is_asked_five_more_times(self, clock) -> None:
        fetch, asked = self.answers(self.refusal())
        for _ in range(2):
            clock.slept.clear()
            asked.clear()
            with pytest.raises(providers.Refused):
                providers.fetch._fetched(self.URL, fetch)
            assert len(asked) == 6
            assert clock.slept[-5:] == [1.0, 2.0, 4.0, 4.0, 4.0]

    def test_a_retry_after_holds_a_request_already_waiting(self, clock) -> None:
        sleep = clock.sleep

        def held_meanwhile(seconds: float) -> None:
            if not clock.slept:
                providers.fetch._holds["myworkdayjobs.com"] = (clock.now + 30, 30.0)
            sleep(seconds)

        clock.sleep = held_meanwhile
        providers.fetch._holds["myworkdayjobs.com"] = (clock.now + 5, 5.0)
        fetch, _ = self.answers(b"{}")
        providers.fetch._fetched(self.URL, fetch)
        assert clock.now == 1030.0

    def test_a_refusal_with_no_retry_after_holds_no_other_board(self, clock) -> None:
        fetch, _ = self.answers(self.refusal(), b"{}")
        providers.fetch._fetched(self.URL, fetch)
        assert providers.fetch._holds == {}

    def test_every_request_is_half_a_second_after_the_last(self, clock) -> None:
        fetch, _ = self.answers(b"{}")
        providers.fetch._fetched(self.URL, fetch)
        providers.fetch._fetched(self.URL.replace("a.wd1", "b.wd5"), fetch)
        assert clock.slept == [0.5]

    def test_retry_after_is_the_wait_when_given(self, clock) -> None:
        fetch, _ = self.answers(self.refusal("7"), b"{}")
        assert providers.fetch._fetched(self.URL, fetch) == b"{}"
        assert clock.slept == [7.0]

    def test_refusals_in_a_row_end_the_asking(self) -> None:
        fetch, asked = self.answers(self.refusal())
        for _ in range(8):
            with pytest.raises(providers.Refused):
                providers.fetch._fetched(self.URL, fetch)
        assert len(asked) == 25
        assert providers.fetch.given_up("workday", "a.wd1/s")

    def test_an_answer_between_refusals_starts_the_count_over(self) -> None:
        for _ in range(20):
            fetch, _asked = self.answers(self.refusal(), self.refusal(), b"{}")
            providers.fetch._fetched(self.URL, fetch)
        assert not providers.fetch.given_up("workday", "a.wd1/s")

    def test_a_lane_given_up_leaves_its_boards_for_later(self, monkeypatch) -> None:
        def refuse(url: str, payload: dict, **kwargs) -> bytes:
            raise self.refusal()

        monkeypatch.setattr(providers.fetch.web, "post", refuse)
        monkeypatch.setattr(run, "MAX_IN_FLIGHT", 1)
        boards = [providers.Board("workday", f"t{i}.wd1/s", "T") for i in range(20)]
        robots = SimpleNamespace(allows=lambda url: True, pace=lambda url: None)
        _, stats, read, _ = run.scrape(boards, robots, {})
        assert (stats.boards_failed, stats.boards_deferred, read) == (0, 20, [])
        assert stats.unread == {}

    def test_a_given_up_lane_reads_no_board_and_no_page(self, monkeypatch) -> None:
        providers.fetch._refusals["wd1.myworkdayjobs.com"] = 25
        monkeypatch.setattr(run, "_scrape_one", lambda b, robots: pytest.fail("read"))
        board = providers.Board("workday", "a.wd1/s", "A")
        robots = SimpleNamespace(
            allows=lambda url: pytest.fail("asked"), pace=lambda url: pytest.fail("paced")
        )
        lane = run._lane([board], robots, {})
        assert lane[0] == [(run.Outcome.DEFERRED, [])]
        job = Job("workday", board.token, "A", "/job/1", "Software Engineer Intern", "u")
        assert run.with_page(job, robots) is job

    def test_a_data_center_that_refuses_does_not_end_the_others(self, monkeypatch) -> None:
        refused, _ = self.answers(self.refusal())
        for _ in range(8):
            with pytest.raises(providers.Refused):
                providers.fetch._fetched(self.URL, refused)
        assert providers.fetch.given_up("workday", "b.wd1/s")
        assert not providers.fetch.given_up("workday", "b.wd12/s")
        monkeypatch.setattr(run, "_scrape_one", lambda b, robots: (run.Outcome.OK, [], None))
        boards = [providers.Board("workday", f"b.{center}/s", "B") for center in ("wd1", "wd12")]
        lane = run._lane(boards, SimpleNamespace(), {})
        assert [outcome for outcome, _ in lane[0]] == [run.Outcome.DEFERRED, run.Outcome.OK]

    def test_a_new_run_asks_again(self, monkeypatch) -> None:
        providers.fetch._refusals["wd1.myworkdayjobs.com"] = 25
        monkeypatch.setattr(run, "_scrape_one", lambda b, robots: (run.Outcome.OK, [], None))
        board = providers.Board("workday", "a.wd1/s", "A")
        _, stats, _, _ = run.scrape([board], SimpleNamespace(), {})
        assert stats.boards_ok == 1


class TestCappedBoards:
    def test_nvidias_filters_give_its_real_size(self) -> None:
        assert (
            providers.systems.workday._real_size({"total": 2000, "facets": NVIDIA_FACETS}) == 2676
        )

    def test_one_filter_alone_is_not_trusted(self) -> None:
        alone = {"total": 2000, "facets": NVIDIA_FACETS[:1]}
        assert providers.systems.workday._real_size(alone) is None

    def test_a_capped_board_is_read_in_slices(self, monkeypatch) -> None:
        # Shrunk cap (3): NVIDIA's shape, three postings in two job families.
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 3)
        facets = [
            {"facetParameter": "jobFamilyGroup", "values": [
                {"id": "eng", "count": 2}, {"id": "univ", "count": 1}]},
            {"facetParameter": "timeType", "values": [{"id": "full", "count": 3}]},
        ]  # fmt: skip
        asked = board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 3, "jobPostings": AXOS_ROWS[:2], "facets": facets},
                ((("jobFamilyGroup", "eng"),), 0): {"total": 2, "jobPostings": AXOS_ROWS[:2]},
                ((("jobFamilyGroup", "univ"),), 0): {"total": 1, "jobPostings": AXOS_ROWS[2:]},
            },
        )
        paced: list[str] = []
        jobs = providers.workday(AXOS, "Axos", pace=paced.append)
        assert asked == [
            ((), 0),
            ((("jobFamilyGroup", "eng"),), 0),
            ((("jobFamilyGroup", "univ"),), 0),
        ]
        assert len(paced) == 2 and len(jobs) == 3

    def test_a_capped_board_no_filter_splits_is_too_large(self, monkeypatch) -> None:
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 3)
        board_pages(
            monkeypatch,
            {((), 0): {"total": 3, "jobPostings": AXOS_ROWS, "facets": NVIDIA_FACETS[:1]}},
        )
        with pytest.raises(TooLarge):
            providers.workday("citi.wd5/2", "Citi")

    def test_two_level_split(self, monkeypatch) -> None:
        # Shrunk cap (2): dim A value a1 is still capped, so it splits again by
        # dim B.  Three distinct postings across the two levels.
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 2)
        facets_l0 = [
            {"facetParameter": "dimA", "values": [
                {"id": "a1", "count": 2}, {"id": "a2", "count": 1}]},
            {"facetParameter": "dimB", "values": [
                {"id": "b1", "count": 2}, {"id": "b2", "count": 1}]},
        ]  # fmt: skip
        facets_l1 = [
            {"facetParameter": "dimA", "values": [{"id": "a1", "count": 2}]},
            {"facetParameter": "dimB", "values": [
                {"id": "b1", "count": 1}, {"id": "b2", "count": 1}]},
        ]  # fmt: skip
        board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 2, "facets": facets_l0, "jobPostings": []},
                ((("dimA", "a1"),), 0): {"total": 2, "facets": facets_l1, "jobPostings": []},
                ((("dimA", "a2"),), 0): {"total": 1, "jobPostings": AXOS_ROWS[2:]},
                ((("dimA", "a1"), ("dimB", "b1")), 0): {"total": 1, "jobPostings": AXOS_ROWS[:1]},
                ((("dimA", "a1"), ("dimB", "b2")), 0): {"total": 1, "jobPostings": AXOS_ROWS[1:2]},
            },
        )
        paced: list[str] = []
        jobs = providers.workday(AXOS, "Axos", pace=paced.append)
        assert len(jobs) == 3
        # a1, a1+b1, a1+b2, a2 — four paced requests.
        assert len(paced) == 4

    def test_depth_limit_raises_too_large(self, monkeypatch) -> None:
        # Every level stays capped: after MAX_FACET_DEPTH levels, TooLarge.
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 2)
        board_pages(
            monkeypatch,
            {
                ((), 0): {
                    "total": 2,
                    "facets": [
                        {"facetParameter": "d0", "values": [{"id": "x", "count": 2}]},
                        {"facetParameter": "d1", "values": [{"id": "x", "count": 2}]},
                    ],
                },
                ((("d0", "x"),), 0): {
                    "total": 2,
                    "facets": [
                        {"facetParameter": "d1", "values": [{"id": "x", "count": 2}]},
                        {"facetParameter": "d2", "values": [{"id": "x", "count": 2}]},
                    ],
                },
                ((("d0", "x"), ("d1", "x")), 0): {
                    "total": 2,
                    "facets": [
                        {"facetParameter": "d2", "values": [{"id": "x", "count": 2}]},
                        {"facetParameter": "d3", "values": [{"id": "x", "count": 2}]},
                    ],
                },
                ((("d0", "x"), ("d1", "x"), ("d2", "x")), 0): {
                    "total": 2,
                    "facets": [
                        {"facetParameter": "d3", "values": [{"id": "x", "count": 2}]},
                    ],
                },
            },
        )
        with pytest.raises(TooLarge):
            providers.workday(AXOS, "Axos", pace=lambda url: None)

    def test_dedup_across_split_values(self, monkeypatch) -> None:
        """A posting in two split values is collected once."""
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 4)
        facets = [
            {"facetParameter": "dimA", "values": [
                {"id": "a1", "count": 2}, {"id": "a2", "count": 2}]},
            {"facetParameter": "dimB", "values": [
                {"id": "b1", "count": 2}, {"id": "b2", "count": 2}]},
        ]  # fmt: skip
        # a1 and a2 overlap on AXOS_ROWS[1]: 4 counted, 3 distinct → Incomplete.
        board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 4, "facets": facets, "jobPostings": []},
                ((("dimA", "a1"),), 0): {"total": 2, "jobPostings": AXOS_ROWS[:2]},
                ((("dimA", "a2"),), 0): {"total": 2, "jobPostings": AXOS_ROWS[1:3]},
            },
        )
        with pytest.raises(Incomplete, match="3.*4"):
            providers.workday(AXOS, "Axos", pace=lambda url: None)

    def test_small_sum_dimension_skipped(self, monkeypatch) -> None:
        """A facet whose sum is below the cap is not picked for splitting."""
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 3)
        facets = [
            {"facetParameter": "location", "values": [
                {"id": "ny", "count": 1}, {"id": "sf", "count": 1}]},
            {"facetParameter": "jobFamily", "values": [
                {"id": "eng", "count": 2}, {"id": "ops", "count": 1}]},
            {"facetParameter": "timeType", "values": [{"id": "full", "count": 3}]},
        ]  # fmt: skip
        asked = board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 3, "facets": facets, "jobPostings": AXOS_ROWS[:2]},
                ((("jobFamily", "eng"),), 0): {"total": 2, "jobPostings": AXOS_ROWS[:2]},
                ((("jobFamily", "ops"),), 0): {"total": 1, "jobPostings": AXOS_ROWS[2:]},
            },
        )
        jobs = providers.workday(AXOS, "Axos", pace=lambda url: None)
        assert len(jobs) == 3
        # The location dimension (sum 2 < cap 3) was never queried.
        queried_dims = {dim for key, _ in asked for dim, _ in key}
        assert "location" not in queried_dims

    def test_zero_count_value_is_not_queried(self, monkeypatch) -> None:
        """A facet value with count=0 is skipped without making a request."""
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 3)
        facets = [
            {"facetParameter": "dim", "values": [
                {"id": "a", "count": 2}, {"id": "b", "count": 1}, {"id": "c", "count": 0}]},
            {"facetParameter": "dim2", "values": [
                {"id": "x", "count": 2}, {"id": "y", "count": 1}]},
        ]  # fmt: skip
        asked = board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 3, "facets": facets, "jobPostings": []},
                ((("dim", "a"),), 0): {"total": 2, "jobPostings": AXOS_ROWS[:2]},
                ((("dim", "b"),), 0): {"total": 1, "jobPostings": AXOS_ROWS[2:]},
            },
        )
        jobs = providers.workday(AXOS, "Axos", pace=lambda url: None)
        assert len(jobs) == 3
        # "c" (count 0) was never queried.
        queried_ids = {v for key, _ in asked for _, v in key}
        assert "c" not in queried_ids

    def test_no_usable_dimension_mid_recursion_raises_too_large(self, monkeypatch) -> None:
        """When the first level splits but a still-capped slice has no unused
        dimension with sum >= cap, TooLarge is raised from depth 1."""
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 2)
        # Level 0: dimA splits the board. Value "a1" stays capped.
        facets_l0 = [
            {"facetParameter": "dimA", "values": [
                {"id": "a1", "count": 2}, {"id": "a2", "count": 1}]},
            {"facetParameter": "dimB", "values": [
                {"id": "b1", "count": 2}, {"id": "b2", "count": 1}]},
        ]  # fmt: skip
        # Level 1 (a1): dimA is used, dimB sums to 1 (below cap) — no pick.
        facets_l1 = [
            {"facetParameter": "dimA", "values": [{"id": "a1", "count": 2}]},
            {"facetParameter": "dimB", "values": [{"id": "b1", "count": 1}]},
        ]  # fmt: skip
        board_pages(
            monkeypatch,
            {
                ((), 0): {"total": 2, "facets": facets_l0, "jobPostings": []},
                ((("dimA", "a1"),), 0): {"total": 2, "facets": facets_l1, "jobPostings": []},
            },
        )
        with pytest.raises(TooLarge, match="no usable dimension at depth 1"):
            providers.workday(AXOS, "Axos", pace=lambda url: None)

    def test_a_slice_not_found_is_incomplete(self, monkeypatch) -> None:
        """A 404 on one slice is not 'board gone'; it is an incomplete read."""
        monkeypatch.setattr(providers.systems.workday, "WORKDAY_CAP", 3)
        facets = [
            {"facetParameter": "jobFamilyGroup", "values": [
                {"id": "eng", "count": 2}, {"id": "univ", "count": 1}]},
            {"facetParameter": "timeType", "values": [{"id": "full", "count": 3}]},
        ]  # fmt: skip
        first_page = {"total": 3, "jobPostings": AXOS_ROWS[:2], "facets": facets}

        def post(url: str, payload: dict) -> dict:
            facet_applied = payload["appliedFacets"]
            if facet_applied.get("jobFamilyGroup") == ["univ"]:
                raise BoardNotFound(url)
            key = (
                tuple(sorted((k, v[0]) for k, v in facet_applied.items())) if facet_applied else ()
            )
            pages = {
                ((), 0): first_page,
                ((("jobFamilyGroup", "eng"),), 0): {"total": 2, "jobPostings": AXOS_ROWS[:2]},
            }
            return pages[(key, payload["offset"])]

        monkeypatch.setattr(providers.fetch, "_post_json", post)
        with pytest.raises(Incomplete):
            providers.workday(AXOS, "Axos", pace=lambda url: None)


class TestPostedOn:
    @pytest.mark.parametrize(
        ("text", "posted"),
        [
            ("Posted Today", "2026-10-10T00:00:00+00:00"),
            ("Posted Yesterday", "2026-10-09T00:00:00+00:00"),
            ("Posted 3 Days Ago", "2026-10-07T00:00:00+00:00"),
            ("Posted 29 Days Ago", "2026-09-11T00:00:00+00:00"),
            # Older than 30 days, by how much it does not say.
            ("Posted 30+ Days Ago", "2026-09-10T00:00:00+00:00"),
            # Some tenants put another field where the date goes.
            ("Tempe, AZ", None),
            (None, None),
        ],
    )
    def test_a_relative_date_counts_back_from_today(self, text, posted) -> None:
        assert providers.systems.workday._workday_posted(text, date(2026, 10, 10)) == posted

    def test_the_list_date_is_relative_to_the_day_of_the_read(self, monkeypatch) -> None:
        board_pages(monkeypatch, {((), 0): {"total": 1, "jobPostings": AXOS_ROWS[:1]}})
        [job] = providers.workday(AXOS, "Axos")
        assert job.posted_at is not None and job.posted_at.endswith("T00:00:00+00:00")


class TestRecord:
    def listed(self, token: str, path: str, title: str, location: str | None) -> Job:
        return Job(
            ats="workday",
            token=token,
            company="Bose",
            external_id=path,
            title=title,
            apply_url=f"https://example.test{path}",
            location=location,
            posted_at="2026-10-06T00:00:00+00:00",
        )

    def bose(self) -> Job:
        path = "/job/US-MA---Framingham/Data-Engineer-Co-Op_R29270"
        return self.listed(BOSE, path, "Data Engineer Co-Op", None)

    def test_its_record_gives_places_date_type_and_pay(self, monkeypatch) -> None:
        asked: list[str] = []
        monkeypatch.setattr(
            providers.fetch, "_get_json", lambda url: asked.append(url) or BOSE_RECORD
        )
        job = providers.describe(self.bose())
        assert asked == [
            "https://boseallaboutme.wd503.myworkdayjobs.com/wday/cxs/boseallaboutme"
            "/bose_careers/job/US-MA---Framingham/Data-Engineer-Co-Op_R29270"
        ]
        # `startDate` is the day it went up: the list said "Posted 3 Days Ago".
        assert job.posted_at == "2026-10-07T00:00:00+00:00"
        # One location, as Workable's are, which the backend splits on ";". Three
        # separate ones would print "3 locations" and resolve to no place at all.
        assert job.places == ("US, MA - Framingham; US, MI - Bloomfield Hills; US, GA - Atlanta",)
        assert job.facts.job_type == "full_time"
        assert job.facts.pay == Pay("USD", 21.15, 29.09, "hour")
        assert job.description is not None and job.description.startswith("Job Description")
        # The requisition, which a copy on another careers site shares.
        assert job.page is not None and job.page.requisition == "R29270"

    def test_remote_type_is_the_stated_work_style(self, monkeypatch) -> None:
        monkeypatch.setattr(providers.fetch, "_get_json", lambda url: GM_RECORD)
        listed = self.listed(
            "generalmotors.wd5/careers_gm",
            "/job/Sunnyvale-California-United-States-of-America/X_JR-202622146",
            "2027 Summer Intern, AI Research, Embodied AI",
            "Sunnyvale, California, United States of America",
        )
        job = providers.describe(listed)
        assert job.facts.work_style == "Hybrid"
        assert job.places == ("Sunnyvale, California, United States of America",)

    @pytest.mark.parametrize(
        ("value", "style"),
        [
            ("Hybrid", "Hybrid"),
            ("Onsite", "On site"),
            ("On-Site", "On site"),
            ("In Person", "On site"),
            ("Remote", "Remote"),
            ("Remote - Nationwide", "Remote"),
            ("Partially Remote", "Hybrid"),
            ("Hybrid or 100% Remote", "Hybrid"),
            ("Remote Type - Hybrid", "Hybrid"),
            ("Flex", "Hybrid"),
            ("Office Worker (NOT Remote)", "On site"),
            ("Remote work is not available", "On site"),
            ("Remote Type - Not eligible", "On site"),
            ("The work arrangement for the position is full-time on-site work", "On site"),
            ("Field", None),
            ("As Needed", None),
            (None, None),
        ],
    )
    def test_remote_type_wording(self, value, style) -> None:
        # Every value here was a `remoteType` on the first full sweep.
        assert providers.systems.workday._workday_work_style(value) == style

    def test_the_list_never_overwrites_the_records_date(self, monkeypatch) -> None:
        monkeypatch.setattr(providers.fetch, "_get_json", lambda url: BOSE_RECORD)
        described = providers.describe(self.bose())
        monday = store.update(None, [described], [], RunStats(), "2026-10-07T09:00:00+00:00")
        # The next run's list counts back a day off, then says "30+ Days Ago".
        for listed_at in ("2026-10-06T00:00:00+00:00", None):
            listing = replace(self.bose(), posted_at=listed_at)
            later = store.update(monday, [listing], [], RunStats(), "2026-11-09T09:00:00+00:00")
            [job] = later.jobs
            assert job.posted_at == "2026-10-07T00:00:00+00:00"
            assert job.places[0].startswith("US, MA - Framingham; ")


SEEN = "2026-10-10T20:50:07.916560+00:00"
KRAKOW = "/job/Krakw-POL/Intern--Software-Engineer_26WD101095"
CADENCE = "/job/SAN-JOSE/CST-Application-Engineer-Intern---Silicon_R56655"
SINGAPORE_PM = "/job/Singapore-SGP/Intern--Product-Manager--PSET-Access-PM-_26WD"
BOEING = (
    "/job/USA---El-Segundo-CA"
    "/Command-and-Data-Handling-Network--Autonomous-Navigation-Systems-_JR2026523750"
)


def copy(
    token: str,
    path: str,
    requisition: str | None,
    *,
    company: str = "Autodesk",
    title: str = "Intern, Software Engineer",
    location: str = "Kraków, POL",
    description: str | None = None,
    seen: str = SEEN,
) -> Job:
    """A Workday posting as `pick` sees it: listed, and its record read (a page
    with the requisition), or not (no page)."""
    host, site = token.split("/")
    page = Page(providers.PAGE_VERSION, description, Facts(), requisition=requisition)
    return Job(
        ats="workday",
        token=token,
        company=company,
        external_id=path,
        title=title,
        apply_url=f"https://{host}.myworkdayjobs.com/{site}{path}",
        location=location,
        page=page if requisition else None,
        first_seen_at=seen,
    )


def one_role(jobs: list[Job]) -> shortlist.Role:
    [role] = shortlist.pick(jobs, is_new=lambda job: False)
    return role


class TestOneJobOnTwoSites:
    """One requisition on several of a company's careers sites is one role
    (`shortlist.pick`). Sites, paths, titles, places and requisition numbers are
    the 2026-10-10 records'; descriptions are trimmed."""

    def test_two_sites_are_one_role_linking_the_student_site(self) -> None:
        ext = copy("autodesk.wd1/ext", f"{KRAKOW}-1", "26WD101095")
        uni = copy("autodesk.wd1/uni", KRAKOW, "26WD101095")
        for jobs in ([ext, uni], [uni, ext]):
            role = one_role(jobs)
            assert role.apply_url == uni.apply_url
            assert role.locations == ("Kraków, POL",)

    def test_three_sites_link_a_student_one(self) -> None:
        # Cadence's CST internship, on its main site and two university ones.
        main, univ, cst = (
            copy(
                f"cadence.wd1/{site}",
                CADENCE + suffix,
                "R56655",
                company="Cadence Design Systems",
                title="CST Application Engineer Intern - Silicon",
                location="SAN JOSE",
            )
            for site, suffix in [
                ("external_careers", "-1"),
                ("univ_careers", ""),
                ("university_cst", "-3"),
            ]
        )
        assert one_role([main, cst, univ]).apply_url == univ.apply_url

    def test_two_requisitions_with_one_title_are_two_roles(self) -> None:
        # Autodesk posts two product-management interns in Singapore under one
        # title, each on both sites.
        ext_a, uni_a, ext_b, uni_b = (
            copy(
                f"autodesk.wd1/{site}",
                SINGAPORE_PM + number + suffix,
                f"26WD{number}",
                title="Intern, Product Manager [PSET-Access-PM]",
                location="Singapore, SGP",
            )
            for site, number, suffix in [
                ("ext", "100993", "-2"),
                ("uni", "100993", "-1"),
                ("ext", "100994", "-2"),
                ("uni", "100994", ""),
            ]
        )
        roles = shortlist.pick([ext_a, uni_a, ext_b, uni_b], is_new=lambda job: False)
        assert sorted(role.apply_url for role in roles) == [uni_a.apply_url, uni_b.apply_url]

    def test_other_requisitions_stay_apart(self) -> None:
        # Booz Allen's two careers sites list one title under two requisitions:
        # two openings, not one posted twice.
        copies = [
            copy(
                f"bah.wd1/{site}",
                f"/job/San-Diego-CA/AI-Software-Developer--Junior_{number}",
                number,
                company="Booz Allen",
                title="AI Software Developer, Junior",
                location="San Diego, CA",
            )
            for site, number in [("bah_jobs", "R0248284"), ("confidential", "R0251196")]
        ]
        assert len(shortlist.pick(copies, is_new=lambda job: False)) == 2

    def test_only_one_company_and_a_read_record_merge(self) -> None:
        uni = copy("autodesk.wd1/uni", KRAKOW, "26WD101095")
        # Relabelled: one tenant can host several companies (Gilead and Kite).
        other = copy("autodesk.wd1/ext", f"{KRAKOW}-1", "26WD101095", company="Spacemaker")
        assert len(shortlist.pick([other, uni], is_new=lambda job: False)) == 2
        # No record read, so no requisition: the copy keeps its own URL.
        unread = copy("autodesk.wd1/ext", f"{KRAKOW}-1", None)
        assert len(shortlist.pick([unread, uni], is_new=lambda job: False)) == 2

    def test_with_no_student_site_the_oldest_copy_leads(self) -> None:
        # Boeing's El Segundo role, on its main site and its subsidiaries' site.
        main, subsidiary = (
            copy(
                f"boeing.wd1/{site}",
                BOEING + suffix,
                "JR2026523750",
                company="The Boeing Company",
                title="Entry Level Command and Data Handling Network Engineer",
                location="USA - El Segundo, CA",
            )
            for site, suffix in [("external_careers", "-1"), ("external_subsidiary", "")]
        )
        # Both seen in one run: the first URL, so the link holds from run to run.
        assert one_role([subsidiary, main]).apply_url == main.apply_url
        earlier = replace(subsidiary, first_seen_at="2026-10-09T20:50:07.916560+00:00")
        assert one_role([main, earlier]).apply_url == earlier.apply_url

    def test_the_lead_copy_is_the_one_described(self) -> None:
        # Autodesk's Oslo graduate role: one text, each site's own header.
        opening = "Join Autodesk in Oslo as a Graduate Software Engineer in August 2027"
        path = "/job/Norway---Oslo/Graduate-Software-Engineer_26WD100002"
        ext, uni = (
            copy(
                f"autodesk.wd1/{site}",
                path + suffix,
                "26WD100002",
                title="Graduate Software Engineer",
                location="Norway - Oslo",
                description=text,
            )
            for site, suffix, text in [
                ("ext", "-1", f"Job Requisition ID #\n26WD100002\n{opening}"),
                ("uni", "-3", opening),
            ]
        )
        assert one_role([ext, uni]).description == opening

    def test_the_requisition_is_kept_in_jobs_json(self, tmp_path) -> None:
        listed = copy("autodesk.wd1/uni", KRAKOW, "26WD101095")
        store.save(store.update(None, [listed], [], RunStats(), SEEN), tmp_path / "jobs.json")
        [job] = store.load(tmp_path / "jobs.json").jobs
        assert job.page is not None and job.page.requisition == "26WD101095"

    @pytest.mark.parametrize(
        ("site", "for_students"),
        [
            # Every name below is a careers site in boards.csv.
            ("uni", True),
            ("univ_careers", True),
            ("university_talent_intern", True),
            ("campus", True),
            ("intern", True),
            ("us_early_talent_site", True),
            ("bpearlycareers", True),
            ("futureforce_newgradroles", True),
            ("students-graduates", True),
            ("ext", False),
            ("external_careers", False),
            ("external_subsidiary", False),
            ("search", False),
            ("international_career_site", False),
            ("internaljobs", False),
            ("earlywarningcareers", False),
            ("novogradac", False),
            ("unilever_experienced_professionals", False),
            ("private_postings_intern_conversion_only", False),
        ],
    )
    def test_a_student_site_by_its_name(self, site: str, for_students: bool) -> None:
        job = copy(f"autodesk.wd1/{site}", KRAKOW, "26WD101095")
        assert shortlist._for_students(job) is for_students


class TestScrapeOne:
    board = providers.Board("workday", "cat.wd5/caterpillarcareers", "Caterpillar")

    def test_a_disallowed_careers_site_is_skipped(self, monkeypatch) -> None:
        monkeypatch.setattr(providers.fetch, "_post_json", lambda url, payload: pytest.fail("read"))
        robots = SimpleNamespace(
            allows=lambda url: "/caterpillarcareers/" not in url, pace=lambda url: None
        )
        assert run._scrape_one(self.board, robots) == (run.Outcome.SKIPPED, [], "robots.txt")

    def test_too_large_is_skipped_and_incomplete_failed(self, swap_provider) -> None:
        robots = SimpleNamespace(allows=lambda url: True, pace=lambda url: None)
        for error, outcome, why in (
            (TooLarge, run.Outcome.SKIPPED, "too large"),
            (Incomplete, run.Outcome.FAILED, "incomplete"),
        ):

            def fail(token: str, company: str, *, pace, error=error) -> list[Job]:
                raise error("x")

            swap_provider("workday", read=fail)
            assert run._scrape_one(self.board, robots) == (outcome, [], why)


class TestBudget:
    def test_a_lane_out_of_time_defers_its_boards_and_reads_none(
        self, monkeypatch, swap_provider
    ) -> None:
        boards = [
            providers.Board("workday", "a.wd1/x", "A"),
            providers.Board("lever", "b", "B"),
            providers.Board("workday", "c.wd5/y", "C"),
        ]
        swap_provider("workday", budget_s=-1)
        monkeypatch.setattr(run, "_scrape_one", lambda b, robots: (run.Outcome.OK, [], None))
        _, stats, read, _ = run.scrape(boards, SimpleNamespace(), {})
        assert read == ["lever/b"]
        assert (stats.boards_ok, stats.boards_deferred) == (1, 2)

    def test_boards_never_read_come_first_then_the_oldest(self) -> None:
        boards = [providers.Board("workday", f"t{i}.wd1/s", "T") for i in range(3)]
        reads = {
            boards[0].key: BoardReads("2026-10-01T00:00:00+00:00", "2026-10-09T00:00:00+00:00"),
            boards[1].key: BoardReads("2026-10-01T00:00:00+00:00", "2026-10-08T00:00:00+00:00"),
        }
        hot = [
            Job("workday", b.token, "T", "/job/1", "Software Engineer Intern", "u") for b in boards
        ]
        stored = Store("2026-10-09T00:00:00+00:00", RunStats(), hot, reads)
        order = stored.to_read(boards, "2026-10-10T00:00:00+00:00", everything=True)
        assert order == [boards[2], boards[1], boards[0]]

    def test_the_unread_workday_boards_rotate_between_scheduled_runs(self) -> None:
        boards = [providers.Board("workday", f"t{i}.wd1/s", "T") for i in range(20)]
        stored = Store("2026-10-10T00:00:00+00:00", RunStats(), [], {})
        first = stored.to_read(boards, "2026-10-10T00:00:00+00:00", everything=True)
        next_run = stored.to_read(boards, "2026-10-10T06:00:00+00:00", everything=True)
        assert set(first) == set(next_run) == set(boards)
        assert first != next_run

    def test_a_posting_that_aged_out_of_the_window_asks_for_no_second_read(self) -> None:
        reads = BoardReads(
            "2026-10-01T00:00:00+00:00",
            "2026-10-20T00:00:00+00:00",
            prior_read_at="2026-10-19T00:00:00+00:00",
        )
        aged = Job(
            "workday", "a.wd1/s", "A", "/job/1", "Software Engineer Intern", "u",
            posted_at="2026-10-01T00:00:00+00:00",
            last_seen_at="2026-10-19T00:00:00+00:00",
        )  # fmt: skip
        stored = Store("2026-10-20T00:00:00+00:00", RunStats(), [aged], {"workday/a.wd1/s": reads})
        assert stored.missed_once() == set()
        recent_one = replace(aged, posted_at="2026-10-15T00:00:00+00:00")
        assert replace(stored, jobs=[recent_one]).missed_once() == {"workday/a.wd1/s"}


class TestPolite:
    ROBOTS = b"User-agent: *\nDisallow: /CaterpillarCareers/\nDisallow: /refreshFacet/\n"

    def test_an_origin_not_named_up_front_is_read_once_when_asked(self, monkeypatch) -> None:
        fetched: list[str] = []
        monkeypatch.setattr(
            polite.web, "get", lambda url, timeout: fetched.append(url) or self.ROBOTS
        )
        monkeypatch.setattr(polite.time, "sleep", lambda s: None)
        robots = polite.Robots()
        api = "https://cat.wd5.myworkdayjobs.com/wday/cxs/cat/caterpillarcareers/jobs"
        assert robots.allows(api)
        # Workday paths are case-blind, so its robots.txt is read that way too.
        assert not robots.allows("https://cat.wd5.myworkdayjobs.com/caterpillarcareers/")
        assert not robots.allows("https://cat.wd5.myworkdayjobs.com/CaterpillarCareers/")
        robots.pace(api)
        assert fetched == ["https://cat.wd5.myworkdayjobs.com/robots.txt"]

    def test_other_hosts_keep_case(self, monkeypatch) -> None:
        monkeypatch.setattr(polite.web, "get", lambda url, timeout: self.ROBOTS)
        monkeypatch.setattr(polite.time, "sleep", lambda s: None)
        robots = polite.Robots(["https://example.test/"])
        assert robots.allows("https://example.test/caterpillarcareers/")

    def test_workday_is_asked_every_half_second(self, monkeypatch) -> None:
        slept: list[float] = []
        monkeypatch.setattr(polite.web, "get", lambda url, timeout: b"")
        monkeypatch.setattr(polite.time, "sleep", slept.append)
        robots = polite.Robots()
        robots.pace("https://nvidia.wd5.myworkdayjobs.com/x")
        robots.pace("https://example.test/x")
        assert slept == [0.5, 0.5, 0.1, 0.1]

    def test_all_of_workday_is_one_pace(self) -> None:
        assert polite._pace_key("https://nvidia.wd5.myworkdayjobs.com") == "myworkdayjobs.com"
        assert polite._pace_key("https://boeing.wd1.myworkdayjobs.com") == "myworkdayjobs.com"


class TestPost:
    def test_post_sends_json_with_our_agent_and_refuses_other_origins(self) -> None:
        seen: dict[str, object] = {}

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self) -> None:  # noqa: N802 - the stdlib's name
                if self.path == "/away":
                    # A 302, which urllib would follow (as a GET) on its own.
                    self.rfile.read(int(self.headers["Content-Length"]))
                    self.send_response(302)
                    self.send_header("Location", "http://127.0.0.2:1/elsewhere")
                    self.end_headers()
                    return
                length = int(self.headers["Content-Length"])
                seen.update(
                    agent=self.headers["User-Agent"],
                    type=self.headers["Content-Type"],
                    body=json.loads(self.rfile.read(length)),
                )
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b'{"total": 0, "jobPostings": []}')

            def log_message(self, *args: object) -> None:
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}"
        try:
            body = web.post(f"{base}/jobs", {"limit": 20, "offset": 0}, timeout=5)
            assert json.loads(body) == {"total": 0, "jobPostings": []}
            assert seen == {
                "agent": web.USER_AGENT,
                "type": "application/json",
                "body": {"limit": 20, "offset": 0},
            }
            with pytest.raises(urllib.error.HTTPError):
                web.post(f"{base}/away", {}, timeout=5)
        finally:
            server.shutdown()


@pytest.mark.parametrize(
    ("link", "board"),
    [
        (
            "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite/job/US-CA-Santa-Clara/Software-Engineer-Intern_JR2009",
            "nvidia.wd5/nvidiaexternalcareersite",
        ),
        # A locale before the site.
        (
            "https://intel.wd1.myworkdayjobs.com/en-us/external/job/US-Arizona-Phoenix/Metrology-Engineer_JR0283779-1",
            "intel.wd1/external",
        ),
        (
            "https://pae.wd1.myworkdayjobs.com/en-US/amentum_careers/job/US-TX-Houston/Summer-2026_R0162032",
            "pae.wd1/amentum_careers",
        ),
        # A two-letter site is a site, not a locale.
        (
            "https://jj.wd5.myworkdayjobs.com/jj/job/Raritan-New-Jersey-United-States/Intern_R-031415",
            "jj.wd5/jj",
        ),
        (
            "https://citi.wd5.myworkdayjobs.com/2/job/New-York-New-York-United-States/Junior-Developer_26962250",
            "citi.wd5/2",
        ),
        # Workday's other address names the same board.
        (
            "https://wd1.myworkdaysite.com/recruiting/snapchat/snap/job/Los-Angeles-California/Software-Engineer-Intern_R0044581-1",
            "snapchat.wd1/snap",
        ),
        (
            "https://wd5.myworkdaysite.com/en-US/recruiting/guidewire/external/job/Canada---Toronto/Front-End-Developer-Intern_JR_14453",
            "guidewire.wd5/external",
        ),
    ],
)
def test_a_workday_apply_link_names_its_board(link: str, board: str) -> None:
    assert tokens(link) == [("workday", board)]


def test_the_api_path_names_no_board() -> None:
    assert tokens("https://nvidia.wd5.myworkdayjobs.com/wday/cxs/nvidia/x/jobs") == []
