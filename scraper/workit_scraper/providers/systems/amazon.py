"""Reading Amazon's own jobs site: its reader and its record."""

from __future__ import annotations

import json
import re
from collections.abc import Callable
from datetime import datetime

from workit_scraper.providers import fetch
from workit_scraper.providers.fetch import _iso
from workit_scraper.providers.model import BoardNotFound, Incomplete, Job, Provider, TooLarge
from workit_scraper.providers.registry import listing_url
from workit_scraper.providers.text import _listed_page, _places

#: Postings per request, the most amazon.jobs serves.
AMAZON_PAGE = 100
#: Amazon lists far more than a run can read, so only its student programs are
#: (695 on 2026-12-24, 7 requests). Far past that the filter has stopped working.
AMAZON_MAX = 2000


def amazon(
    token: str, company: str, *, pace: Callable[[str], None] = lambda url: None
) -> list[Job]:
    """Amazon's student-program postings, newest first, with their descriptions and
    qualifications, read whole or not at all."""
    base = listing_url("amazon", token)
    rows: dict[str, dict] = {}
    expected, offset = None, 0
    while expected is None or offset < expected:
        url = base.removesuffix("0") + str(offset)
        if offset:
            pace(url)
        try:
            payload = fetch._get_json(url)
        except BoardNotFound as error:
            if not offset:
                raise
            raise Incomplete(f"no page at offset {offset:,}") from error
        assert isinstance(payload, dict)
        if payload.get("error"):
            raise RuntimeError(f"Amazon's search said {payload['error']!r}")
        if expected is None:
            expected = int(payload.get("hits") or 0)
            # A category Amazon renames answers no hits and no error, and two
            # empty reads would close every posting.
            if not expected:
                raise Incomplete("the search counted no postings")
            if expected > AMAZON_MAX:
                raise TooLarge(f"{expected:,} postings")
        page = payload.get("jobs") or []
        for row in page:
            rows.setdefault(str(row["id_icims"]), row)
        if not page:
            break
        offset += AMAZON_PAGE
    if len(rows) < expected - max(1, expected // 500) or not rows:
        raise Incomplete(f"read {len(rows):,} distinct postings of {expected:,}")
    jobs = []
    for job_id, row in rows.items():
        title = (row.get("title") or "").strip()
        sections = [row.get("description") or ""]
        for heading, part in (
            ("Basic Qualifications", "basic_qualifications"),
            ("Preferred Qualifications", "preferred_qualifications"),
        ):
            if row.get(part):
                sections.append(f"<h3>{heading}</h3>{row[part]}")
        jobs.append(
            Job(
                ats="amazon",
                token=token,
                company=company,
                external_id=job_id,
                title=title,
                apply_url=f"https://www.amazon.jobs{row['job_path']}",
                location=_amazon_location(row),
                department=row.get("job_category") or None,
                posted_at=_amazon_date(row.get("posted_date")),
                page=_listed_page(title, "".join(sections)),
            )
        )
    return jobs


def _amazon_location(row: dict) -> str | None:
    """Every place the posting names; each of `locations` is a JSON string."""
    places = []
    for entry in row.get("locations") or []:
        try:
            places.append(json.loads(entry).get("normalizedLocation"))
        except (AttributeError, TypeError, ValueError):
            continue
    return _places(places) or row.get("normalized_location") or None


def _amazon_date(text: str | None) -> str | None:
    """ "December  7, 2026" as ISO."""
    try:
        day = datetime.strptime(" ".join((text or "").split()), "%B %d, %Y")
    except ValueError:
        return None
    return _iso(day.date().isoformat())


PROVIDER = Provider(
    # The search its own page calls, narrowed to student programs; `offset` is last.
    listing_url="https://www.amazon.jobs/en/search.json?business_category%5B%5D=studentprograms"
    "&sort=recent&result_limit=100&offset=0",
    read=amazon,
    # amazon.jobs/en/jobs/{id}/{slug}: one board, `amazon`.
    apply_link=re.compile(r"//(?:www\.)?(amazon)\.jobs", re.I),
    paged=True,
)
