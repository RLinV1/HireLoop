"""Reading BrassRing talent gateways (sjobs.brassring.com, General Atomics): its
reader and its record.

The search page starts an anonymous session (its cookies, a request token and a
session value) and its list answers only within it, 50 postings a request,
descriptions included. Each site names which of its fields it shows as a job's
title and place."""

from __future__ import annotations

import html
import re
from collections.abc import Callable
from datetime import datetime
from urllib.parse import parse_qs

from workit_scraper import web
from workit_scraper.providers import fetch
from workit_scraper.providers.fetch import _iso
from workit_scraper.providers.model import BoardNotFound, Incomplete, Job, Provider, TooLarge
from workit_scraper.providers.registry import listing_url
from workit_scraper.providers.text import _listed_page, _place

#: The largest board read, as Jibe's `JIBE_MAX`.
BRASSRING_MAX = 5000
_SITE = "https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad"
_AJAX = "https://sjobs.brassring.com/TgNewUI/Search/Ajax/ProcessSortAndShowMoreJobs"


def brassring(
    token: str, company: str, *, pace: Callable[[str], None] = lambda url: None
) -> list[Job]:
    """Every posting on a BrassRing site, read whole or not at all."""
    ids = {key: values[0] for key, values in parse_qs(token).items()}
    opener = web.cookie_opener()
    home = fetch._get_text(listing_url("brassring", token), opener=opener)
    verify = re.search(r'name="__RequestVerificationToken" type="hidden" value="([^"]+)"', home)
    session = re.search(r'id="CookieValue"[^>]*\svalue="([^"]*)"', home)
    if not verify or not session:
        raise Incomplete("no search session on the search page")
    title_field, place_fields = _shown_fields(html.unescape(home))
    rows: dict[str, tuple[dict[str, str], str]] = {}
    served, expected, number = 0, None, 1
    while expected is None or served < expected:
        pace(_AJAX)
        search = {
            "partnerId": ids["partnerid"],
            "siteId": ids["siteid"],
            "keyword": "",
            "location": "",
            # By requisition: sorted by date, ties moved between pages (859 of 927).
            "SortType": "AutoReq",
            "pageNumber": number,
            "encryptedSessionValue": html.unescape(session[1]),
        }
        try:
            payload = fetch._post_json(_AJAX, search, headers={"RFT": verify[1]}, opener=opener)
        except BoardNotFound as error:
            raise Incomplete(f"no page at number {number:,}") from error
        assert isinstance(payload, dict)
        if expected is None:
            expected = int(payload["JobsCount"])
            if expected > BRASSRING_MAX:
                raise TooLarge(f"{expected:,} postings")
        page = (payload.get("Jobs") or {}).get("Job") or []
        if not page:
            break
        served += len(page)
        for row in page:
            fields = {
                q["QuestionName"]: str(q.get("Value") or "").strip() for q in row["Questions"]
            }
            rows.setdefault(fields["reqid"], (fields, fields.get("jobdescription", "")))
        number += 1
    # A posting added between two pages can show on both and hide another.
    if served != expected or len(rows) < served - served // 500:
        raise Incomplete(f"read {len(rows):,} distinct postings of {expected:,}")
    jobs = []
    for job_id, (fields, description) in rows.items():
        title = fields.get(title_field) or fields.get("jobtitle", "")
        jobs.append(
            Job(
                ats="brassring",
                token=token,
                company=company,
                external_id=job_id,
                title=title,
                apply_url=f"{_SITE}?{token}&PageType=JobDetails&jobid={job_id}",
                location=_place(*(fields.get(name) for name in place_fields)) or None,
                department=fields.get("department") or None,
                posted_at=_updated(fields.get("lastupdated")),
                page=_listed_page(title, description),
            )
        )
    return jobs


def _shown_fields(home: str) -> tuple[str, list[str]]:
    """The field the site shows as a title, and its place fields, narrowest first
    (the site lists them state, then city)."""
    title = re.search(r'"JobTitle":"(\w+)"', home)
    places = re.search(r'"LocationCustomSolrFields":"([\w,]*)"', home)
    names = places[1].lower().split(",") if places else []
    return title[1].lower() if title else "jobtitle", names[::-1]


def _updated(day: str | None) -> str | None:
    """The list's only date, "22-Dec-2026": when the posting was last updated."""
    try:
        return _iso(datetime.strptime(day or "", "%d-%b-%Y").date().isoformat())
    except ValueError:
        return None


PROVIDER = Provider(
    # `token` is the site's two numbers, as its links write them.
    listing_url="https://sjobs.brassring.com/TGNewUI/Search/Home/Home?{token}",
    read=brassring,
    apply_link=re.compile(
        r"//sjobs\.brassring\.com/tgnewui/search/home/home(?:withpreload)?"
        r"\?(?:[^\s#]*&)?(partnerid=\d+&siteid=\d+)",
        re.I,
    ),
    careers_site=_AJAX,
    paged=True,
    first_date=True,
    budget_s=12 * 60,
)
