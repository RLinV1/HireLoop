"""Workable, Recruitee and BambooHR: each one's JSON mapped onto `Job` (KAN-171).

A misread field is silent -- a card in the wrong city, a hybrid job filed as on
site -- so every row below is a real response from 2026-10-10, trimmed to the
fields the reader uses. The one exception is marked where it appears.
"""

from __future__ import annotations

import json
import urllib.error
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace

import pytest

from workit_scraper import __main__ as run
from workit_scraper import logos, polite, providers, shortlist, store
from workit_scraper.details import Facts, Pay
from workit_scraper.providers import BoardNotFound, Job, Page
from workit_scraper.shortlist import classify, classify_with_description
from workit_scraper.store import RunStats

FIXTURES = Path(__file__).parent / "fixtures" / "providers"


def serve(monkeypatch, payload: object) -> list[str]:
    """Answer every `_get_json` with `payload`, and record the URLs asked for."""
    asked: list[str] = []
    monkeypatch.setattr(providers.fetch, "_get_json", lambda url: asked.append(url) or payload)
    return asked


class TestWorkable:
    # Trexquant lists its C++ engineer once per office, under one shortcode.
    TREXQUANT = {
        "name": "Trexquant Investment",
        "jobs": [
            {
                "title": "C++ Trading & Simulator Engineer (USA)",
                "shortcode": "B0ADC2FB1B",
                "employment_type": "Full-time",
                "telecommuting": False,
                "department": "Technology",
                "url": "https://apply.workable.com/j/B0ADC2FB1B",
                "published_on": "2026-04-28",
                "created_at": "2026-04-28",
                "country": "United States",
                "city": city,
                "state": state,
                "locations": [
                    {"country": "United States", "city": city, "region": state, "hidden": False}
                ],
            }
            for city, state in (("Stamford", "Connecticut"), ("New York", "New York"))
        ],
    }
    # DataVisor's own page: hybrid and a salary, neither in the widget.
    DATAVISOR = {
        "shortcode": "CA0522510B",
        "title": "Business Operations Analyst",
        "remote": False,
        "type": "full",
        "workplace": "hybrid",
        "salary_from": 75000,
        "salary_to": 100000,
        "salary_currency_iso_code": "USD",
        "salary_frequency": "year",
        "description": "<p>About DataVisor</p>",
        "requirements": "<ul><li>1–2 years of relevant work experience is preferred.</li></ul>",
        "benefits": "<h3></h3><p>Why Join DataVisor?</p>",
    }

    def test_one_job_in_two_offices_is_one_posting(self, monkeypatch) -> None:
        asked = serve(monkeypatch, self.TREXQUANT)
        [job] = providers.workable("trexquant", "Trexquant")
        assert asked == ["https://apply.workable.com/api/v1/widget/accounts/trexquant"]
        assert job.key == "workable/trexquant#B0ADC2FB1B"
        # New York's region is "New York" too, named once like Ely's.
        assert job.location == "Stamford, Connecticut, United States; New York, United States"
        assert job.apply_url == "https://apply.workable.com/j/B0ADC2FB1B"
        assert job.posted_at == "2026-04-28T00:00:00+00:00"
        # Its page is read once it is kept, like a Greenhouse posting's.
        assert job.page is None

    def test_a_hidden_location_stays_hidden(self, monkeypatch) -> None:
        # Hugging Face hides Paris on its "EMEA Remote" roles.
        row = {
            "title": "Senior Machine Learning Engineer, Voice Agents - EMEA Remote",
            "shortcode": "9E2A4C02C7",
            "url": "https://apply.workable.com/j/9E2A4C02C7",
            "published_on": "2026-09-02",
            "city": "Paris",
            "country": "France",
            "locations": [
                {"country": "France", "city": "Paris", "region": "Île-de-France", "hidden": True}
            ],
        }
        serve(monkeypatch, {"jobs": [row]})
        [job] = providers.workable("huggingface", "Hugging Face")
        assert job.location is None

    def test_ely_is_named_once(self) -> None:
        # Thorlabs' Ely has the region "Ely".
        assert providers.text._place("Ely", "Ely", "United Kingdom") == "Ely, United Kingdom"

    def test_its_page_states_work_model_pay_and_type(self, monkeypatch) -> None:
        asked = serve(monkeypatch, self.DATAVISOR)
        listed = Job(
            ats="workable",
            token="datavisor-jobs",
            company="DataVisor",
            external_id="CA0522510B",
            title="Business Operations Analyst",
            apply_url="https://apply.workable.com/j/CA0522510B",
            location="Mountain View, California, United States",
        )
        job = providers.describe(listed)
        assert asked == [
            "https://apply.workable.com/api/v2/accounts/datavisor-jobs/jobs/CA0522510B"
        ]
        facts = job.facts
        assert (facts.work_style, facts.job_type) == ("Hybrid", "full_time")
        assert facts.pay == Pay("USD", 75000, 100000, "year")
        # Requirements keep the heading the posting shows them under.
        assert job.description == (
            "About DataVisor\nRequirements\n1–2 years of relevant work experience is preferred.\n"
            "Benefits\nWhy Join DataVisor?"
        )

    def test_part_time_is_spelled_part(self, monkeypatch) -> None:
        # RAVE Aerospace's "Intern - Software Engineering (Summer 2027)".
        serve(monkeypatch, {"type": "part", "workplace": "on_site", "description": "<p>x</p>"})
        listed = Job("workable", "raveaerospace", "RAVE", "1", "Intern", "https://example.test")
        assert providers.describe(listed).facts.job_type == "part_time"

    def test_on_site_is_spelled_with_an_underscore(self) -> None:
        # Trexquant's counsel: `"workplace": "on_site"`.
        assert providers.text._work_style("on_site", None) == "On site"

    def test_no_such_account_is_a_404(self, monkeypatch) -> None:
        def missing(url: str):
            raise BoardNotFound(url)

        monkeypatch.setattr(providers.fetch, "_get_json", missing)
        with pytest.raises(BoardNotFound):
            providers.workable("no-such-board", "Nobody")


def offer(id: int, title: str, location: str, names: list[str], **changes: object) -> dict:
    """One of Hard Rock Digital's 58 offers, as its fields were on 2026-10-10."""
    return {
        "id": id,
        "title": title,
        "careers_url": f"https://hardrockdigital.recruitee.com/o/{id}",
        "location": location,
        "locations": [{"name": name} for name in names],
        "remote": False,
        "hybrid": False,
        "on_site": False,
        "employment_type_code": "fulltime_permanent",
        "description": None,
        "requirements": None,
        "salary": {"max": None, "min": None, "period": None, "currency": None},
        **changes,
    }


class TestRecruitee:
    OFFERS = {
        "offers": [
            offer(
                2776212,
                "Director - Technical Implementations",
                "Remote job",
                ["United States"],
                remote=True,
                hybrid=True,
                published_at="2026-10-08 10:41:07 UTC",
                created_at="2026-10-08 10:34:56 UTC",
                description="<p><strong>What are we building?</strong></p>",
                requirements="<p><strong>What are we looking for?</strong></p>",
            ),
            offer(
                2684144,
                "VIP Account Manager",
                "Tallahassee, Florida, United States",
                ["Tallahassee, FL", "Orlando, FL", "Tampa, FL", "Jacksonville, FL"],
                hybrid=True,
            ),
            offer(
                2730914,
                "Specialist - Retail Support",
                "Tampa, Florida, United States",
                ["Tampa, FL"],
                on_site=True,
            ),
            offer(
                2774299,
                "Senior Web & Mobile Developer",
                "Remote job",
                ["Gdansk, PL"],
                remote=True,
                employment_type_code="contract",
            ),
        ]
    }

    @pytest.fixture(autouse=True)
    def parse_every_offer(self, monkeypatch) -> None:
        # These are real offers with titles the shortlist drops; what is read from
        # them is under test here, and which are parsed in TestListedPage.
        monkeypatch.setattr(shortlist, "may_keep", lambda title, full: True)

    def jobs(self, monkeypatch) -> list[Job]:
        serve(monkeypatch, self.OFFERS)
        return providers.recruitee("hardrockdigital", "Hard Rock Digital")

    def test_an_offer_reads_whole_from_the_list(self, monkeypatch) -> None:
        asked = serve(monkeypatch, self.OFFERS)
        director, *_, contract = providers.recruitee("hardrockdigital", "Hard Rock Digital")
        assert asked == ["https://hardrockdigital.recruitee.com/api/offers/"]
        assert director.key == "recruitee/hardrockdigital#2776212"
        assert director.posted_at == "2026-10-08T10:41:07+00:00"
        assert director.description == "What are we building?\nWhat are we looking for?"
        assert director.facts.job_type == "full_time"
        assert contract.facts.job_type == "contract"

    def test_the_place_is_the_name_the_employer_typed(self, monkeypatch) -> None:
        # Not "Remote job", and not the director's form-default city "United
        # States" in Florida.
        places = [job.location for job in self.jobs(monkeypatch)]
        assert places == [
            "United States",
            "Tallahassee, FL; Orlando, FL; Tampa, FL; Jacksonville, FL",
            "Tampa, FL",
            "Gdansk, PL",
        ]

    def test_remote_or_hybrid_is_remote(self, monkeypatch) -> None:
        styles = [job.facts.work_style for job in self.jobs(monkeypatch)]
        assert styles == ["Remote", "Hybrid", "On site", "Remote"]

    def test_pay_arrives_as_strings(self) -> None:
        # Constructed: no board we read states a salary yet. The shape is the
        # example in Recruitee's API reference (docs.recruitee.com, `/offers/`).
        row = {"salary": {"min": "100", "max": "1000", "period": "hour", "currency": "EUR"}}
        assert providers.systems.recruitee._recruitee_pay(row) is None  # €1,000 an hour is no wage
        row = {"salary": {"min": "25", "max": "30", "period": "hour", "currency": "EUR"}}
        assert providers.systems.recruitee._recruitee_pay(row) == Pay("EUR", 25, 30, "hour")


class TestListedPage:
    """A reader whose list sends descriptions builds a `Page` only for a posting the
    shortlist may keep (`text._listed_page`): the run drops about 93% of what it
    scans, and the parse was most of a lane's time."""

    def test_only_a_posting_the_shortlist_may_keep_is_parsed(self, monkeypatch) -> None:
        low, high = "<p>0-1 years of experience.</p>", "<p>5+ years of experience.</p>"
        serve(
            monkeypatch,
            {
                "offers": [
                    offer(1, "Software Engineering Intern", "Tampa", [], requirements=high),
                    offer(2, "Data Analyst", "Tampa", [], requirements=low),
                    offer(3, "Data Analyst", "Tampa", [], requirements=high),
                    offer(4, "Senior Software Engineer", "Tampa", [], requirements=low),
                ]
            },
        )
        jobs = providers.recruitee("hardrockdigital", "Hard Rock Digital")
        assert [job.page is not None for job in jobs] == [True, True, False, False]
        intern, analyst = jobs[:2]
        assert classify_with_description(analyst.title, analyst.description)
        assert intern.facts.min_years == 5

    def test_a_posting_asked_for_by_title_is_parsed_whatever_the_shortlist_says(
        self, monkeypatch
    ) -> None:
        high = "<p>5+ years of experience.</p>"
        serve(
            monkeypatch,
            {
                "offers": [
                    offer(1, "Data Analyst", "Tampa", [], requirements=high),
                    offer(2, "Senior Software Engineer", "Tampa", [], requirements=high),
                ]
            },
        )
        with providers.parsing_titles({"Data Analyst"}):
            asked = providers.recruitee("hardrockdigital", "Hard Rock Digital")
        after = providers.recruitee("hardrockdigital", "Hard Rock Digital")
        assert [job.page is not None for job in asked] == [True, False]
        assert [job.page is not None for job in after] == [False, False]

    def test_a_posting_that_now_asks_for_more_is_not_kept_on_its_old_page(
        self, monkeypatch
    ) -> None:
        # Kept on "0-1 years", then the employer asks for "5+": the new list has no
        # page for it, and `store.carry` must not bring back the stored one, or the
        # shortlist keeps it on its old description.
        def read(requirements: str) -> Job:
            posted = "2026-10-08 10:41:07 UTC"
            serve(
                monkeypatch,
                {
                    "offers": [
                        offer(
                            2,
                            "Data Analyst",
                            "Tampa",
                            [],
                            requirements=requirements,
                            published_at=posted,
                        )
                    ]
                },
            )
            [job] = providers.recruitee("hardrockdigital", "Hard Rock Digital")
            return job

        kept = read("<p>0-1 years of experience.</p>")
        changed = store.carry(read("<p>5+ years of experience.</p>"), {kept.key: kept})
        assert changed.page is None
        assert not classify_with_description(changed.title, changed.description)
        assert changed.posted_at == kept.posted_at


class TestBambooHR:
    LIST = {
        "meta": {"totalCount": 2},
        "result": [
            {
                "id": "24",
                "jobOpeningName": "Software Engineer - New Grad [Santa Clara & Bellevue]",
                "departmentLabel": "3210 - Engr SW",
                "employmentStatusLabel": "Full-Time",
                "location": {"city": "Santa Clara", "state": "California"},
                "atsLocation": {"country": None, "state": None, "province": None, "city": None},
                "isRemote": None,
                "locationType": "0",
            },
            {
                "id": "117",
                "jobOpeningName": "Test Engineer",
                "departmentLabel": None,
                "employmentStatusLabel": "Full-Time",
                "location": {"city": None, "state": None},
                "atsLocation": {
                    "country": "United States",
                    "state": "North Carolina",
                    "province": None,
                    "city": "US East",
                },
                "isRemote": None,
                "locationType": "1",
            },
        ],
    }
    # Alkira's Datapath engineer, from its own page.
    DETAIL = {
        "result": {
            "jobOpening": {
                "jobOpeningName": "Software Engineer - Datapath",
                "employmentStatusLabel": "Full-Time",
                "description": "<p><span>JOB SUMMARY<br></span>Alkira’s Data Path team</p>",
                "compensation": "$125,000 - $150,000",
                "datePosted": "2026-07-06",
                "locationType": "2",
            }
        }
    }

    def listed(self) -> Job:
        return Job(
            ats="bamboohr",
            token="alkira",
            company="Alkira",
            external_id="232",
            title="Software Engineer - Datapath",
            apply_url="https://alkira.bamboohr.com/careers/232",
            location="San Jose, California",
        )

    def test_the_list_has_places_but_no_page_or_date(self, monkeypatch) -> None:
        asked = serve(monkeypatch, self.LIST)
        office, remote = providers.bamboohr("nexthopai", "Nexthop AI")
        assert asked == ["https://nexthopai.bamboohr.com/careers/list"]
        assert office.apply_url == "https://nexthopai.bamboohr.com/careers/24"
        assert office.location == "Santa Clara, California"
        # A remote job names no office, only the area it is open to.
        assert remote.location == "US East, North Carolina, United States"
        assert (office.page, office.posted_at) == (None, None)

    def test_its_page_gives_date_pay_and_work_model(self, monkeypatch) -> None:
        asked = serve(monkeypatch, self.DETAIL)
        job = providers.describe(self.listed())
        assert asked == ["https://alkira.bamboohr.com/careers/232/detail"]
        assert job.posted_at == "2026-07-06T00:00:00+00:00"
        assert job.facts.work_style == "Hybrid"
        assert job.facts.job_type == "full_time"
        # Free text, with no label of its own.
        assert job.facts.pay == Pay("USD", 125_000, 150_000, "year")

    def test_hourly_pay_in_the_compensation_field(self, monkeypatch) -> None:
        # BinSentry's part-time field technicians.
        detail = {"result": {"jobOpening": {"compensation": "$25-$30/hour"}}}
        serve(monkeypatch, detail)
        assert providers.describe(self.listed()).facts.pay == Pay("USD", 25, 30, "hour")

    def test_no_such_company_redirects_and_is_not_found(self, monkeypatch) -> None:
        def redirected(url: str):
            raise urllib.error.HTTPError(
                "https://www.bamboohr.com/", 302, "refused cross-origin redirect", None, None
            )

        monkeypatch.setattr(providers.fetch, "_get_json", redirected)
        with pytest.raises(BoardNotFound):
            providers.bamboohr("no-such-company", "Nobody")

    def test_the_date_its_page_gave_outlives_the_next_listing(self, monkeypatch) -> None:
        # The next run's list has no date; the page is not read again.
        serve(monkeypatch, self.DETAIL)
        read = providers.describe(self.listed())
        monday = store.update(None, [read], [], RunStats(), "2026-10-05T09:00:00+00:00")
        tuesday = store.update(monday, [self.listed()], [], RunStats(), "2026-10-06T09:00:00+00:00")
        [job] = tuesday.jobs
        assert job.posted_at == "2026-07-06T00:00:00+00:00"
        assert job.facts.pay == Pay("USD", 125_000, 150_000, "year")


class TestRippling:
    """Real responses from api.rippling.com, 2026-12-22, trimmed. Rippling's list
    states the work model and its job's own record does not, so the list's is
    carried to the page."""

    API = "https://api.rippling.com/platform/api/ats/v2/board"
    KRAKEN = json.loads((FIXTURES / "rippling-list.json").read_text(encoding="utf-8"))
    TAVERN = json.loads((FIXTURES / "rippling-detail.json").read_text(encoding="utf-8"))
    CREATIVE = "2f495761-358c-443c-a8ab-94c932979f4b"

    def listed(self, work_style: str | None = "On site") -> Job:
        return Job(
            ats="rippling",
            token="tavernresearch",
            company="Tavern Research",
            external_id="1a3cfbeb-973a-4528-8fc6-43c04e179ea8",
            title="Data Scientist I",
            apply_url="https://ats.rippling.com/tavernresearch/jobs/1a3cfbeb-973a-4528-8fc6-43c04e179ea8",
            location="Chicago, IL",
            work_style=work_style,
        )

    def test_one_job_in_two_offices_is_one_posting(self, monkeypatch) -> None:
        asked = serve(monkeypatch, self.KRAKEN)
        [job] = providers.rippling("kraken-robotics-inc", "Kraken Robotics")
        assert asked == [f"{self.API}/kraken-robotics-inc/jobs?page=0&pageSize=1000"]
        assert job.key == f"rippling/kraken-robotics-inc#{self.CREATIVE}"
        assert job.location == "Yateley, United Kingdom; Dartmouth, Canada"
        assert job.department == "Marketing"
        assert job.work_style == "On site"
        assert job.apply_url == (
            f"https://ats.rippling.com/kraken-robotics-inc/jobs/{self.CREATIVE}"
        )
        # Its record is read once it is kept, like a Greenhouse posting's page.
        assert (job.page, job.posted_at) == (None, None)

    def test_robots_is_asked_about_the_open_api_only(self) -> None:
        assert providers.robots_urls("rippling", "acme") == [f"{self.API}/acme/jobs"]

    def test_a_job_remote_in_one_office_is_remote(self, monkeypatch) -> None:
        # As on Recruitee: one that can be done remotely is what a remote filter wants.
        rows = [dict(row) for row in self.KRAKEN["items"]]
        rows[1]["locations"] = [{"name": "NY", "workplaceType": "REMOTE"}]
        serve(monkeypatch, {**self.KRAKEN, "items": rows})
        [job] = providers.rippling("kraken-robotics-inc", "Kraken Robotics")
        assert job.work_style == "Remote"

    def test_its_record_gives_text_date_type_and_pay(self, monkeypatch) -> None:
        asked = serve(monkeypatch, self.TAVERN)
        job = providers.describe(self.listed())
        assert asked == [f"{self.API}/tavernresearch/jobs/1a3cfbeb-973a-4528-8fc6-43c04e179ea8"]
        assert job.posted_at == "2026-01-19T15:59:15.209000+00:00"
        facts = job.facts
        assert (facts.work_style, facts.job_type) == ("On site", "full_time")
        assert facts.pay == Pay("USD", 95_500, 113_500, "year")
        # Both parts are read, the company's first, as the posting's page shows them;
        # the sections then file each line under its heading.
        assert job.description == (
            "Requirements\n"
            "You’re endlessly curious, adaptable, and detail-obsessed in the best way. You love "
            "rolling up your sleeves to wrestle messy data into shape, making it clean, usable, "
            "and ready to reveal its secrets. You’re excited to learn from seasoned teammates but "
            "are also comfortable working independently on well-defined problems from day one.\n"
            "Details\nChicago, IL\n"
            "About the Company\n"
            "Tavern Research is a political tech startup building tools and insights to help our "
            "customers win elections and make better, evidence-based decisions. We specialize in "
            "bringing a strategic lens to the tools of political communication (polling, content "
            "generation, ad placement, and beyond) for campaigns and organizations working to "
            "strengthen democratic participation. We’re a venture-backed, mission-driven, "
            "fast-moving, and mostly technical team. We’re experimental by design, and we expect "
            "everyone to keep improving how they work with new tools and technology. Everything "
            "else is on our website. If you still have questions, let us know when you apply!"
        )

    def test_no_such_board_is_not_found(self, monkeypatch) -> None:
        def missing(url: str):
            raise BoardNotFound(url)

        monkeypatch.setattr(providers.fetch, "_get_json", missing)
        with pytest.raises(BoardNotFound):
            providers.rippling("no-such-board", "Nobody")

    def test_a_board_past_one_page_is_too_large(self, monkeypatch) -> None:
        # Constructed: no board read had more than 102 postings. A partial list
        # would be evidence of nothing, so it is not read at all.
        serve(monkeypatch, {**self.KRAKEN, "totalItems": 1500, "totalPages": 2})
        with pytest.raises(providers.TooLarge):
            providers.rippling("kraken-robotics-inc", "Kraken Robotics")

    def test_an_empty_board_has_no_postings(self, monkeypatch) -> None:
        serve(monkeypatch, {"items": [], "page": 0, "totalItems": 0, "totalPages": 0})
        assert providers.rippling("acme", "Acme") == []

    @pytest.mark.parametrize(
        "answer",
        [
            {},
            {"ok": False},
            {"items": [], "totalItems": None},
            {"items": [], "totalItems": False},
            {"items": [], "totalItems": "0"},
            {"totalItems": 0},
            {"items": None, "totalItems": 0},
            {"items": {}, "totalItems": 0},
        ],
    )
    def test_an_answer_without_a_count_or_a_list_is_incomplete(self, monkeypatch, answer) -> None:
        serve(monkeypatch, answer)
        with pytest.raises(providers.Incomplete):
            providers.rippling("acme", "Acme")

    def test_fewer_rows_than_counted_is_incomplete(self, monkeypatch) -> None:
        serve(monkeypatch, {**self.KRAKEN, "totalItems": 3})
        with pytest.raises(providers.Incomplete):
            providers.rippling("kraken-robotics-inc", "Kraken Robotics")

    def test_an_apply_link_names_its_board(self) -> None:
        from build_boards import tokens

        link = "https://ats.rippling.com/en-GB/foundation-robotics/jobs/6be9c342-d335-4955-83c9-3d4482811307"
        assert tokens(link) == [("rippling", "foundation-robotics")]
        assert tokens("https://ats.rippling.com/tavernresearch/jobs/1a3cfbeb") == [
            ("rippling", "tavernresearch")
        ]


class TestIcims:
    """Real responses from 2026-10-26, trimmed. A board is its sitemap, which names
    each job only by its URL; the job's own page has the rest as schema.org JSON."""

    # General Dynamics Mission Systems: 723 jobs in its sitemap, and 723 in its own
    # search pages (36 of 20, then 3).
    SITEMAP = (
        "<?xml version='1.0' encoding='utf-8'?><urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">"
        "<url><loc>https://careers-gdms.icims.com/jobs/intro</loc></url>"
        "<url><loc>https://careers-gdms.icims.com/jobs/75689/reliability-engineering-intern/job</loc>"
        "<lastmod>2026-10-26T12:43:29-04:00</lastmod></url>"
        "<url><loc>https://careers-gdms.icims.com/jobs/75368/"
        "deputy-program-manager-of-operations-%28dpmo%29/job</loc>"
        "<lastmod>2026-10-26T12:03:09-04:00</lastmod></url>"
        "</urlset>"
    )
    # Peraton's Topeka internship, from its own page. "UNAVAILABLE" is what iCIMS
    # writes in a field the employer left empty.
    PAGE = (
        '<html><head><script type="application/ld+json">'
        '{"hiringOrganization":{"@type":"Organization","name":"Peraton","sameAs":"UNAVAILABLE"},'
        '"jobLocation":[{"address":{"addressCountry":"US","streetAddress":"UNAVAILABLE",'
        '"@type":"PostalAddress","postalCode":"UNAVAILABLE","addressLocality":"Topeka",'
        '"addressRegion":"KS"},"@type":"Place"}],'
        '"employmentType":"FULL_TIME","@type":"JobPosting",'
        '"description":"<h2>Peraton Overview</h2>\\n<p>Peraton is a next-generation national'
        ' security company.</p>",'
        '"datePosted":"2026-10-08T04:00:00.000Z",'
        '"title":"Summer 2027 Mechanical Engineering Intern- Topeka, KS",'
        '"@context":"http://schema.org",'
        '"url":"https://careers-peraton.icims.com/jobs/172050/'
        'summer-2027-mechanical-engineering-intern--topeka%2c-ks/job"}'
        "</script></head><body></body></html>"
    )

    def listed(self) -> Job:
        return Job(
            ats="icims",
            token="careers-peraton",
            company="Peraton",
            external_id="172050",
            title="summer 2027 mechanical engineering intern topeka, ks",
            apply_url="https://careers-peraton.icims.com/jobs/172050/"
            "summer-2027-mechanical-engineering-intern--topeka%2c-ks/job",
        )

    def serve(self, monkeypatch, text: str) -> list[str]:
        asked: list[str] = []
        monkeypatch.setattr(providers.fetch, "_get_text", lambda url: asked.append(url) or text)
        return asked

    def test_its_sitemap_lists_the_board(self, monkeypatch) -> None:
        asked = self.serve(monkeypatch, self.SITEMAP)
        intern, manager = providers.icims("careers-gdms", "General Dynamics Mission Systems")
        assert asked == ["https://careers-gdms.icims.com/sitemap.xml"]
        assert intern.key == "icims/careers-gdms#75689"
        assert intern.apply_url == (
            "https://careers-gdms.icims.com/jobs/75689/reliability-engineering-intern/job"
        )
        # Only the URL names it, which is enough to classify; the page has the rest.
        assert intern.title == "reliability engineering intern"
        assert manager.title == "deputy program manager of operations (dpmo)"
        assert (intern.location, intern.posted_at, intern.page) == (None, None, None)

    def test_a_slug_reads_as_words(self) -> None:
        title = providers.systems.icims._icims_title(
            "summer-2027-mechanical-engineering-intern--topeka%2c-ks"
        )
        assert title == "summer 2027 mechanical engineering intern topeka, ks"

    def test_a_co_op_slug_still_reads_as_a_co_op(self) -> None:
        # A hyphen in a slug is a space, but "co op" is no stage the filter knows:
        # every co-op on iCIMS was dropped before its page was read (7 at Peraton
        # and 5 at General Dynamics on 2026-10-26). Seen at Peraton.
        title = providers.systems.icims._icims_title("software-engineering-co-op")
        assert classify(title) == classify("Software Engineering Co-op")
        assert classify(title)

    def test_anything_but_a_job_sitemap_is_a_failed_read(self, monkeypatch) -> None:
        # Constructed: an index of sitemaps names no job, and reading it as an empty
        # board would close every job the board has.
        self.serve(monkeypatch, "<sitemapindex><sitemap><loc>x</loc></sitemap></sitemapindex>")
        with pytest.raises(providers.Incomplete):
            providers.icims("careers-gdms", "General Dynamics Mission Systems")

    def test_namespaced_sitemap_preserves_slugless_posting_ids_and_query_strings(
        self, monkeypatch
    ) -> None:
        self.serve(monkeypatch, """
          <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
            <url><loc>https://careers-gdms.icims.com/jobs/123/job</loc></url>
            <url><loc>https://careers-gdms.icims.com/jobs/124/tax-intern/job?x=1&amp;y=2</loc></url>
            <url><loc>https://careers-other.icims.com/jobs/125/tax-intern/job</loc></url>
          </urlset>
        """)
        slugless, intern = providers.icims("careers-gdms", "General Dynamics Mission Systems")
        assert (slugless.external_id, slugless.title) == ("123", "")
        assert (intern.external_id, intern.title) == ("124", "tax intern")
        assert intern.apply_url.endswith("?x=1&y=2")

    def test_its_page_gives_title_date_places_and_type(self, monkeypatch) -> None:
        asked = self.serve(monkeypatch, self.PAGE)
        job = providers.describe(self.listed())
        assert asked == ["https://careers-peraton.icims.com/jobs/172050/job?in_iframe=1"]
        assert job.title == "Summer 2027 Mechanical Engineering Intern- Topeka, KS"
        assert job.posted_at == "2026-10-08T04:00:00+00:00"
        assert job.places == ("Topeka, KS, US",)
        assert job.facts.job_type == "full_time"
        assert "Peraton is a next-generation national security company." in job.description

    def test_the_pages_title_outlives_the_next_listing(self, monkeypatch) -> None:
        self.serve(monkeypatch, self.PAGE)
        read = providers.describe(self.listed())
        monday = store.update(None, [read], [], RunStats(), "2026-10-05T09:00:00+00:00")
        tuesday = store.update(monday, [self.listed()], [], RunStats(), "2026-10-06T09:00:00+00:00")
        [job] = tuesday.jobs
        assert job.title == "Summer 2027 Mechanical Engineering Intern- Topeka, KS"

    def test_an_apply_link_names_its_board(self) -> None:
        from build_boards import tokens

        link = "https://careers-gdms.icims.com/jobs/70886/entry-level-infrastructure-software-engineer/job"
        assert tokens(link) == [("icims", "careers-gdms")]
        assert tokens("https://www.icims.com/") == []


class TestOracle:
    """Real responses from 2026-10-26, trimmed (a page's `TotalJobsCount` is set to
    the rows kept). Oracle pages 200 a request; the tests shrink the page, never
    the data."""

    TOKEN = "edbz.fa.us2/CX"  # Texas Instruments' external careers site.
    ROWS = [
        {
            "Id": "25016380",
            "Title": "Digital Design Verification Engineering Intern",
            "PostedDate": "2026-10-23",
            "PrimaryLocation": "Santa Clara, CA, United States",
            "WorkplaceType": "",
            "secondaryLocations": [],
        },
        {
            "Id": "25019103",
            "Title": "Software Engineering Intern - Compiler",
            "PostedDate": "2026-10-22",
            "PrimaryLocation": "United States",
            "WorkplaceType": "",
            "secondaryLocations": [{"Name": "Sugar Land, TX, United States", "CountryCode": "US"}],
        },
        {
            # Jackson National's (ejko.fa.us2): its list states the work model.
            "Id": "14790",
            "Title": "Internship Actuarial",
            "PostedDate": "2026-10-20",
            "PrimaryLocation": "Lansing, MI, United States",
            "WorkplaceType": "Remote",
            "secondaryLocations": [],
        },
    ]
    # Texas Instruments' design intern, from its own record.
    DETAIL = {
        "items": [
            {
                "Id": "25016380",
                "Title": "Digital Design Verification Engineering Intern",
                "ExternalPostedStartDate": "2026-10-23T20:17:59+00:00",
                "ExternalDescriptionStr": "<p><b>Change the world. Love your job. </b><br />"
                "As a Digital IC Design Engineering intern, you'll architect new TI products.</p>",
                "ExternalQualificationsStr": "<p><strong>Minimum Requirements:</strong></p>"
                "<ul><li>Currently pursuing an undergraduate or graduate degree in Electrical"
                " Engineering</li></ul>",
                "ExternalResponsibilitiesStr": "",
                "CorporateDescriptionStr": "<div><b>Why TI?</b></div>",
                "requisitionFlexFields": [
                    {"Prompt": "Base Range", "Value": "$31.00 - $45.00 per hour"},
                    {"Prompt": "ECL/GTC Required", "Value": "Yes"},
                ],
            }
        ]
    }

    def pages(self, monkeypatch, rows: list[dict], total: int | None = None) -> list[str]:
        """Answer each list request with its page of `rows`, as Oracle does."""
        asked: list[str] = []
        monkeypatch.setattr(providers.systems.oracle, "ORACLE_PAGE", 2)

        def answer(url: str) -> object:
            asked.append(url)
            offset = int(url.rsplit("offset=", 1)[1].split(",")[0])
            page = rows[offset : offset + providers.systems.oracle.ORACLE_PAGE]
            count = len(rows) if total is None else total
            return {"items": [{"TotalJobsCount": count, "requisitionList": page}]}

        monkeypatch.setattr(providers.fetch, "_get_json", answer)
        return asked

    def test_a_board_is_read_page_by_page(self, monkeypatch) -> None:
        asked = self.pages(monkeypatch, self.ROWS)
        paced: list[str] = []
        design, compiler, actuarial = providers.oracle(
            self.TOKEN, "Texas Instruments", pace=paced.append
        )
        assert asked == [
            "https://edbz.fa.us2.oraclecloud.com/hcmRestApi/resources/latest/"
            "recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations"
            f"&finder=findReqs;siteNumber=CX,sortBy=POSTING_DATES_DESC,limit=2,offset={offset}"
            for offset in (0, 2)
        ]
        # The caller paces the first request; the reader each one after it.
        assert len(paced) == 1
        assert design.key == "oracle/edbz.fa.us2/CX#25016380"
        assert design.apply_url == (
            "https://edbz.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/25016380"
        )
        assert design.posted_at == "2026-10-23T00:00:00+00:00"
        assert design.location == "Santa Clara, CA, United States"
        assert compiler.location == "United States; Sugar Land, TX, United States"
        assert (design.work_style, actuarial.work_style) == (None, "Remote")
        assert design.page is None

    def test_one_job_short_of_the_count_is_still_whole(self, monkeypatch) -> None:
        # A grocer's board (hdhe.fa.em3) counted 404 and listed 403 on every way of
        # paging it, both sort orders and two page sizes: a job counted, never listed.
        self.pages(monkeypatch, self.ROWS[:2], total=3)
        assert len(providers.oracle(self.TOKEN, "Texas Instruments")) == 2

    def test_more_missing_than_that_is_incomplete(self, monkeypatch) -> None:
        self.pages(monkeypatch, self.ROWS[:1], total=3)
        with pytest.raises(providers.Incomplete):
            providers.oracle(self.TOKEN, "Texas Instruments")

    @pytest.mark.parametrize(
        ("listed", "counted"), [(108, 110), (211, 213), (256, 259), (1090, 1093)]
    )
    def test_a_few_jobs_counted_and_never_listed_are_allowed(
        self, monkeypatch, listed, counted
    ) -> None:
        rows = [{**self.ROWS[0], "Id": str(n)} for n in range(listed)]
        self.pages(monkeypatch, rows, total=counted)
        assert len(providers.oracle(self.TOKEN, "Texas Instruments")) == listed

    @pytest.mark.parametrize(("listed", "counted"), [(106, 110), (255, 259), (47, 49)])
    def test_a_larger_shortfall_is_incomplete(self, monkeypatch, listed, counted) -> None:
        rows = [{**self.ROWS[0], "Id": str(n)} for n in range(listed)]
        self.pages(monkeypatch, rows, total=counted)
        with pytest.raises(providers.Incomplete):
            providers.oracle(self.TOKEN, "Texas Instruments")

    def test_a_later_page_not_found_is_incomplete(self, monkeypatch) -> None:
        # Only the first request can say the board is gone. A 404 on a later page
        # is a page we could not read: as "no such board", it closed every posting.
        self.pages(monkeypatch, self.ROWS)
        page = providers.fetch._get_json

        def answer(url: str) -> object:
            if not url.endswith("offset=0"):
                raise providers.BoardNotFound(url)
            return page(url)

        monkeypatch.setattr(providers.fetch, "_get_json", answer)
        with pytest.raises(providers.Incomplete):
            providers.oracle(self.TOKEN, "Texas Instruments")

    def test_a_count_of_one_with_nothing_listed_is_incomplete(self, monkeypatch) -> None:
        # One short of the count is whole, but not when that leaves nothing.
        self.pages(monkeypatch, [], total=1)
        with pytest.raises(providers.Incomplete):
            providers.oracle(self.TOKEN, "Texas Instruments")

    def test_a_list_with_no_count_is_incomplete(self, monkeypatch) -> None:
        # Read as a count of 0, the first page passed for the whole board.
        monkeypatch.setattr(providers.systems.oracle, "ORACLE_PAGE", 2)
        answer = {"items": [{"requisitionList": self.ROWS[:2]}]}
        monkeypatch.setattr(providers.fetch, "_get_json", lambda url: answer)
        with pytest.raises(providers.Incomplete):
            providers.oracle(self.TOKEN, "Texas Instruments")

    def test_a_board_past_the_largest_read_is_too_large(self, monkeypatch) -> None:
        self.pages(monkeypatch, self.ROWS)
        monkeypatch.setattr(providers.systems.oracle, "ORACLE_MAX", 2)
        with pytest.raises(providers.TooLarge):
            providers.oracle(self.TOKEN, "Texas Instruments")

    def test_the_records_exact_time_outlives_the_next_listing(self, monkeypatch) -> None:
        # The list dates a posting by day; its record by the second. A bare listing
        # the next run must not put it back at midnight.
        serve(monkeypatch, self.DETAIL)
        listed = Job(
            ats="oracle",
            token=self.TOKEN,
            company="Texas Instruments",
            external_id="25016380",
            title="Digital Design Verification Engineering Intern",
            apply_url="https://edbz.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/25016380",
            posted_at="2026-10-23T00:00:00+00:00",
        )
        read = providers.describe(listed)
        monday = store.update(None, [read], [], RunStats(), "2026-10-24T09:00:00+00:00")
        tuesday = store.update(
            monday,
            [store.carry(listed, {job.key: job for job in monday.jobs})],
            [],
            RunStats(),
            "2026-10-25T09:00:00+00:00",
        )
        assert tuesday.jobs[0].posted_at == "2026-10-23T20:17:59+00:00"

    def test_its_record_gives_text_date_and_pay(self, monkeypatch) -> None:
        asked = serve(monkeypatch, self.DETAIL)
        listed = Job(
            ats="oracle",
            token=self.TOKEN,
            company="Texas Instruments",
            external_id="25016380",
            title="Digital Design Verification Engineering Intern",
            apply_url="https://edbz.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/25016380",
            location="Santa Clara, CA, United States",
            posted_at="2026-10-23T00:00:00+00:00",
        )
        job = providers.describe(listed)
        assert asked == [
            "https://edbz.fa.us2.oraclecloud.com/hcmRestApi/resources/latest/"
            'recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id="25016380",siteNumber=CX'
        ]
        assert job.posted_at == "2026-10-23T20:17:59+00:00"
        # The pay sits in a field of its own, read as a labelled line.
        assert job.facts.pay == Pay("USD", 31, 45, "hour")
        assert "you'll architect new TI products" in job.description
        assert "Currently pursuing an undergraduate or graduate degree" in job.description

    def test_an_apply_link_names_its_board(self) -> None:
        from build_boards import tokens

        link = (
            "https://edbz.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/25016380"
        )
        assert tokens(link) == [("oracle", "edbz.fa.us2/CX")]
        honeywell = "https://ibqbjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en-US/sites/Honeywell/job/1"
        assert tokens(honeywell) == [("oracle", "ibqbjb.fa.ocs/Honeywell")]


class TestWithPage:
    robots = SimpleNamespace(allows=lambda url: True, pace=lambda url: None)

    def job(self, ats: str) -> Job:
        return Job(
            ats=ats,
            token="acme",
            company="Acme",
            external_id="1",
            title="Software Engineer Intern",
            apply_url=f"https://example.test/{ats}/1",
        )

    def test_workable_and_bamboohr_pages_are_read_recruitee_never(self, swap_provider) -> None:
        read: list[str] = []

        def describe(job: Job) -> Job:
            read.append(job.ats)
            return replace(job, page=Page(providers.PAGE_VERSION, "Read.", Facts()))

        for ats in ("workable", "bamboohr"):
            swap_provider(ats, describe=describe)
        for ats in ("workable", "bamboohr", "recruitee"):
            run.with_page(self.job(ats), self.robots)
        assert read == ["workable", "bamboohr"]


class TestLever:
    """Lever runs a second data centre in the EU, with hosts of its own: a board
    there is "eu/{slug}", listed by api.eu.lever.co, its page on jobs.eu.lever.co.
    Its answer has the US one's shape, so only the addresses are new here; the
    live EU boards are read by the scrape a PR runs."""

    def test_an_eu_board_is_read_on_levers_eu_hosts(self, monkeypatch) -> None:
        asked = serve(monkeypatch, [])
        assert providers.lever("eu/quantinuum", "Quantinuum") == []
        assert asked == ["https://api.eu.lever.co/v0/postings/quantinuum?mode=json"]
        assert logos.page_url("lever", "eu/quantinuum") == "https://jobs.eu.lever.co/quantinuum"
        assert logos.lever_jobs("eu/quantinuum") == (
            "https://api.eu.lever.co/v0/postings/quantinuum?mode=json&limit=50"
        )

    def test_a_us_board_keeps_its_addresses(self) -> None:
        assert providers.listing_url("lever", "palantir") == (
            "https://api.lever.co/v0/postings/palantir?mode=json"
        )
        assert logos.page_url("lever", "palantir") == "https://jobs.lever.co/palantir"

    def test_an_eu_posting_belongs_to_its_eu_board(self, monkeypatch) -> None:
        url = "https://jobs.eu.lever.co/quantinuum/46b3f32c-a2ad-4d4d-bff6-b1bbebf3e382"
        serve(
            monkeypatch, [{"id": "46b3f32c", "text": "Software Engineer Intern", "hostedUrl": url}]
        )
        [posting] = providers.lever("eu/quantinuum", "Quantinuum")
        assert (posting.board_key, posting.apply_url) == ("lever/eu/quantinuum", url)


class TestSharedPace:
    def test_a_providers_subdomains_share_one_pace(self) -> None:
        # Each company is its own origin on BambooHR and Recruitee.
        assert polite._pace_key("https://alkira.bamboohr.com") == "bamboohr.com"
        assert polite._pace_key("https://nexthopai.bamboohr.com") == "bamboohr.com"
        assert polite._pace_key("https://hardrockdigital.recruitee.com") == "recruitee.com"

    def test_other_origins_keep_their_own(self) -> None:
        assert polite._pace_key("https://apply.workable.com") == "https://apply.workable.com"
        # Not a subdomain of bamboohr.com.
        assert polite._pace_key("https://notbamboohr.com") == "https://notbamboohr.com"


class TestCrawlDelay:
    """`Robots.pace` waits the Crawl-delay of the robots.txt group that names us."""

    def slept(self, monkeypatch, robots_txt: str) -> list[float]:
        monkeypatch.setattr(polite.web, "get", lambda url, timeout: robots_txt.encode())
        slept: list[float] = []
        monkeypatch.setattr(polite.time, "sleep", slept.append)
        robots = polite.Robots(["https://example.test/"])
        robots.pace("https://example.test/jobs")
        return slept

    def test_a_fractional_delay_is_kept(self, monkeypatch) -> None:
        # urllib's parser reads digits only, so "1.5" read as no delay at all and
        # the origin was paced at DEFAULT_DELAY_S.
        assert self.slept(monkeypatch, "User-agent: *\nCrawl-delay: 1.5\n") == [1.5]

    def test_the_group_that_names_us_wins_over_the_star(self, monkeypatch) -> None:
        text = (
            "User-agent: googlebot\nCrawl-delay: 9\n\n"
            "User-agent: hireloop-scraper\nCrawl-delay: 0.5\n\n"
            "User-agent: *\nCrawl-delay: 5\n"
        )
        assert self.slept(monkeypatch, text) == [0.5]

    def test_another_agents_delay_is_not_ours(self, monkeypatch) -> None:
        text = "User-agent: googlebot\nCrawl-delay: 2.5\nDisallow: /private\n"
        assert self.slept(monkeypatch, text) == [polite.DEFAULT_DELAY_S]

    def test_a_whole_number_delay_still_counts(self, monkeypatch) -> None:
        assert self.slept(monkeypatch, "User-agent: *\nCrawl-delay: 2\n") == [2.0]

    def test_a_delay_that_is_not_a_number_is_no_delay(self, monkeypatch) -> None:
        text = "User-agent: *\nCrawl-delay: soon\n"
        assert self.slept(monkeypatch, text) == [polite.DEFAULT_DELAY_S]

    def robots(self, monkeypatch, robots_txt: str) -> polite.Robots:
        monkeypatch.setattr(polite.web, "get", lambda url, timeout: robots_txt.encode())
        monkeypatch.setattr(polite.time, "sleep", lambda seconds: None)
        return polite.Robots(["https://example.test/"])

    def test_a_delay_at_the_ceiling_is_kept(self, monkeypatch) -> None:
        text = f"User-agent: *\nCrawl-delay: {polite.MAX_CRAWL_DELAY_S:g}\n"
        assert self.slept(monkeypatch, text) == [polite.MAX_CRAWL_DELAY_S]
        assert self.robots(monkeypatch, text).allows("https://example.test/jobs")

    def test_a_delay_over_the_ceiling_skips_the_origin_this_run(self, monkeypatch) -> None:
        # A day's sleep would hold a worker and the origin's lock past every run
        # deadline. Reading faster than asked is not ours to choose, so the
        # origin is not read at all this run.
        robots = self.robots(monkeypatch, "User-agent: *\nCrawl-delay: 86400\n")
        assert not robots.allows("https://example.test/jobs")

    def test_a_long_delay_for_another_agent_does_not_skip_us(self, monkeypatch) -> None:
        text = "User-agent: googlebot\nCrawl-delay: 3600\n\nUser-agent: *\nCrawl-delay: 1\n"
        assert self.robots(monkeypatch, text).allows("https://example.test/jobs")

    def test_a_pace_never_sleeps_past_the_ceiling(self, monkeypatch) -> None:
        # A caller that paces without asking `allows` first still waits no more
        # than the ceiling.
        assert self.slept(monkeypatch, "User-agent: *\nCrawl-delay: 86400\n") == [
            polite.MAX_CRAWL_DELAY_S
        ]

    def test_robots_txt_can_be_read_through_another_get(self, monkeypatch) -> None:
        # The API's logo reader passes its own `get`, which reaches a host only
        # by the address it checked; `web.get` is then never used.
        monkeypatch.setattr(polite.web, "get", lambda url, timeout: pytest.fail(url))
        monkeypatch.setattr(polite.time, "sleep", lambda seconds: None)
        asked: list[str] = []

        def get(url: str, timeout: float) -> bytes:
            asked.append(url)
            return b"User-agent: *\nDisallow: /private\n"

        robots = polite.Robots(get=get)
        assert robots.allows("https://example.test/jobs")
        assert not robots.allows("https://example.test/private/x")
        assert asked == ["https://example.test/robots.txt"]


class Clock:
    """`time` for `fetch` alone: sleeping moves the clock, and nothing waits."""

    def __init__(self) -> None:
        self.now = 1000.0
        self.slept: list[float] = []

    def monotonic(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.slept.append(seconds)
        self.now += seconds


def too_many(url: str, retry_after: str | None = None) -> urllib.error.HTTPError:
    headers = {"Retry-After": retry_after} if retry_after else {}
    return urllib.error.HTTPError(url, 429, "Too Many Requests", headers, None)


class TestHostHold:
    """A 429 holds every request to its host, not only the one that got it."""

    ACME = "https://acme.bamboohr.com/careers/list"
    GLOBEX = "https://globex.bamboohr.com/careers/list"

    @pytest.fixture(autouse=True)
    def clock(self, monkeypatch) -> Clock:
        clock = Clock()
        monkeypatch.setattr(providers.fetch, "time", clock)
        monkeypatch.setattr(providers.fetch, "_holds", {})
        return clock

    def answers(self, *replies):
        """A fetch that gives each reply in turn: an error is raised, bytes returned."""
        replies = list(replies)

        def fetch() -> bytes:
            reply = replies.pop(0)
            if isinstance(reply, Exception):
                raise reply
            return reply

        return fetch

    def test_the_retry_waits_out_the_hold(self, clock: Clock) -> None:
        fetch = self.answers(too_many(self.ACME), b"{}")
        assert providers.fetch._fetched(self.ACME, fetch) == b"{}"
        assert clock.slept == [providers.fetch.HOLD_FIRST]

    def test_another_tenant_on_the_host_waits_too(self, clock: Clock) -> None:
        with pytest.raises(urllib.error.HTTPError):
            providers.fetch._fetched(
                self.ACME, self.answers(too_many(self.ACME), too_many(self.ACME))
            )
        clock.slept.clear()
        providers.fetch._fetched(self.GLOBEX, self.answers(b"{}"))
        assert clock.slept == [2.0]

    def test_each_hold_after_the_last_is_up_doubles_to_a_minute(self, clock: Clock) -> None:
        for _ in range(8):
            providers.fetch._hold("bamboohr.com", None)
            clock.now += 120
        assert providers.fetch._holds["bamboohr.com"][1] == providers.fetch.HOLD_LONGEST
        lengths = []
        providers.fetch._holds.clear()
        for _ in range(3):
            providers.fetch._hold("bamboohr.com", None)
            lengths.append(providers.fetch._holds["bamboohr.com"][1])
            clock.now += 120
        assert lengths == [1.0, 2.0, 4.0]

    def test_a_burst_of_429s_counts_once(self, clock: Clock) -> None:
        for _ in range(5):
            providers.fetch._hold("bamboohr.com", None)
        assert providers.fetch._holds["bamboohr.com"] == (clock.now + 1.0, 1.0)

    def test_a_long_retry_after_defers_requests_until_the_stated_time(self, clock: Clock) -> None:
        providers.fetch._hold("bamboohr.com", "7")
        assert providers.fetch._holds["bamboohr.com"][1] == 7.0
        clock.now += 10
        providers.fetch._hold("bamboohr.com", "3600")
        assert providers.fetch._holds["bamboohr.com"][1] == 3600.0
        with pytest.raises(providers.Refused, match="longer pause"):
            providers.fetch._fetched(self.ACME, self.answers(b"{}"))

    def test_a_success_after_the_hold_starts_over(self, clock: Clock) -> None:
        providers.fetch._hold("bamboohr.com", "8")
        clock.now += 10
        providers.fetch._fetched(self.ACME, self.answers(b"{}"))
        assert providers.fetch._holds == {}

    def test_a_success_sent_before_the_hold_leaves_it(self, clock: Clock) -> None:
        providers.fetch._hold("bamboohr.com", "8")
        providers.fetch._release("bamboohr.com")
        assert "bamboohr.com" in providers.fetch._holds

    def test_a_5xx_holds_no_one(self, clock: Clock) -> None:
        error = urllib.error.HTTPError(self.ACME, 503, "Unavailable", {}, None)
        providers.fetch._fetched(self.ACME, self.answers(error, b"{}"))
        assert providers.fetch._holds == {}
        assert clock.slept == [2]


class TestProviderRecords:
    """A field one reader needs without its partner fails nowhere loudly: a page URL
    with no reader is never read, a logo pattern with no page never matches."""

    def test_a_page_url_comes_with_its_reader(self) -> None:
        for ats, provider in providers.PROVIDERS.items():
            assert (provider.job_url is None) == (provider.describe is None), ats

    def test_a_logo_pattern_comes_with_its_page(self) -> None:
        for ats, provider in providers.PROVIDERS.items():
            assert provider.logo_page or not provider.logo_pattern, ats

    def test_case_blind_names_its_domain(self) -> None:
        for ats, provider in providers.PROVIDERS.items():
            assert provider.subdomains or not provider.case_blind, ats
        assert polite.FOLD_CASE == ("myworkdayjobs.com",)


@pytest.mark.parametrize("value", [10**20, 1e300, float("nan"), float("inf"), "9" * 30])
def test_a_timestamp_out_of_range_is_no_date_not_a_failed_board(value) -> None:
    # One bad record once failed the whole board read with an OSError (audit, 2026-12-13).
    from workit_scraper.providers.fetch import _iso

    assert _iso(value) is None


def test_an_ordinary_timestamp_still_reads() -> None:
    from workit_scraper.providers.fetch import _iso

    assert _iso(1_700_000_000_000) == "2023-11-14T22:13:20+00:00"
    assert _iso("2026-05-29") == "2026-05-29T00:00:00+00:00"
