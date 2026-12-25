"""Reading Phenom career sites (jobs.baesystems.com): its reader, its page reader
and its record.

The site's search page asks its own `/widgets` address for the list, many
postings a request, with a teaser for a description; each posting's page carries
the whole one in JSON-LD. Its Apply goes on to the company's own system."""

from __future__ import annotations

import html
import re
from collections.abc import Callable
from dataclasses import replace
from urllib.parse import quote

from workit_scraper import details, web
from workit_scraper.providers import fetch
from workit_scraper.providers.fetch import _iso
from workit_scraper.providers.model import BoardNotFound, Incomplete, Job, Provider, TooLarge
from workit_scraper.providers.registry import job_url, listing_url
from workit_scraper.providers.text import _described, _ld_posting, _page, _places

#: Postings per request.
PHENOM_PAGE = 500
#: The largest board read, as Jibe's `JIBE_MAX`.
PHENOM_MAX = 5000


def phenom(
    token: str, company: str, *, pace: Callable[[str], None] = lambda url: None
) -> list[Job]:
    """Every posting on a Phenom career site, read whole or not at all.

    All pages share one cookie session: without it pages overlap and hide postings
    (BAE Systems, 1,773 of 2,035 read on 2026-12-24)."""
    url = listing_url("phenom", token)
    opener = web.cookie_opener()
    rows: dict[str, dict] = {}
    served, expected = 0, None
    while expected is None or served < expected:
        if served:
            pace(url)
        search = {"ddoKey": "refineSearch", "from": served, "size": PHENOM_PAGE, "jobs": True}
        try:
            payload = fetch._post_json(url, search, opener=opener)
        except BoardNotFound as error:
            if not served:
                raise
            raise Incomplete(f"no page at offset {served:,}") from error
        assert isinstance(payload, dict)
        found = payload.get("refineSearch") or {}
        if found.get("status") != 200:
            raise Incomplete(f"search answered status {found.get('status')}")
        if expected is None:
            expected = int(found["totalHits"])
            if expected > PHENOM_MAX:
                raise TooLarge(f"{expected:,} postings")
        page = (found.get("data") or {}).get("jobs") or []
        if not page:
            break
        served += len(page)
        for row in page:
            rows.setdefault(str(row["jobId"]), row)
    if served != expected or len(rows) < served - served // 500:
        raise Incomplete(f"read {len(rows):,} distinct postings of {expected:,}")
    return [
        Job(
            ats="phenom",
            token=token,
            company=company,
            external_id=job_id,
            title=(row.get("title") or "").strip(),
            apply_url=job_url("phenom", token, quote(job_id, safe="")),
            location=_places(row.get("multi_location") or [row.get("cityStateCountry")]),
            department=row.get("category") or None,
            posted_at=_first_date(row),
        )
        for job_id, row in rows.items()
    ]


def _first_date(row: dict) -> str | None:
    """When the posting was made: `postedDate` moves when the site re-indexes (BAE
    Systems, every posting on 2026-11-11), so the earlier of it and `dateCreated`."""
    stamps = (_iso(row.get(key)) for key in ("dateCreated", "postedDate"))
    return min((stamp for stamp in stamps if stamp), default=None)


def describe_phenom(job: Job) -> Job:
    """The same Phenom posting with its description, from its own page's JSON-LD."""
    posting = _ld_posting(fetch._get_text(job_url("phenom", job.token, job.external_id)))
    if not posting.get("description"):
        raise Incomplete("no posting on the job's page")
    # Not its datePosted: it can be a later re-post stamp than the list's date.
    full, roles = _described(html.unescape(posting["description"]))
    return replace(
        job,
        page=_page(
            job.title,
            full,
            roles=roles,
            stated_type=details.job_type_label(posting.get("employmentType")),
        ),
    )


PROVIDER = Provider(
    # `token` is the site and its locale path (jobs.baesystems.com/global/en).
    listing_url="https://{token}/widgets",
    read=phenom,
    apply_link=re.compile(r"//([a-z0-9.-]+/(?:global|us)/en)/job/[^/\s?#]+", re.I),
    job_url="https://{token}/job/{job_id}",
    describe=describe_phenom,
    paged=True,
    first_date=True,
)
