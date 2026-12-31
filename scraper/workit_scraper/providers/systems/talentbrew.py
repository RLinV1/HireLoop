"""Reading a TalentBrew (Radancy) careers site: its reader, its page reader and
its record."""

from __future__ import annotations

import html
import re
from collections.abc import Callable
from dataclasses import replace

from workit_scraper import details
from workit_scraper.providers import fetch
from workit_scraper.providers.fetch import _iso
from workit_scraper.providers.model import Incomplete, Job, Provider
from workit_scraper.providers.registry import job_url, listing_url
from workit_scraper.providers.systems.icims import _icims_title
from workit_scraper.providers.text import (
    _described,
    _ld_posting,
    _page,
    _place,
    _places,
    _work_style,
)

#: A job's address in a TalentBrew sitemap: /job/{city}/{title}/{company}/{number}.
_TALENTBREW_JOB = re.compile(
    r"<loc>\s*https://[^<]+?/job/(?P<path>(?P<place>[^/<]+)/(?P<title>[^/<]+)/\d+/\d+)\s*</loc>"
)


def talentbrew(token: str, company: str) -> list[Job]:
    """A TalentBrew careers site, in one request: its sitemap, which names every
    open job by its URL (Intuit's listed 593 on 2026-12-24). robots.txt disallows
    the search pages. A title and a city are only the URL's slugs until the job's
    own page is read."""
    return _sitemap_jobs(
        "talentbrew", token, company, _TALENTBREW_JOB, lambda slug: _icims_title(slug).title()
    )


def _sitemap_jobs(
    ats: str,
    token: str,
    company: str,
    job_link: re.Pattern[str],
    place_name: Callable[[str], str],
) -> list[Job]:
    text = fetch._get_text(listing_url(ats, token))
    if "<urlset" not in text:
        raise Incomplete("not a sitemap of job URLs")
    jobs = {}
    for match in job_link.finditer(text):
        path, title, place = (html.unescape(match[part]) for part in ("path", "title", "place"))
        jobs.setdefault(
            path,
            Job(
                ats=ats,
                token=token,
                company=company,
                # The path, which its own page is read by.
                external_id=path,
                title=_icims_title(title),
                apply_url=job_url(ats, token, path),
                location=place_name(place),
            ),
        )
    # A site that moved its job addresses must not read as one with none open.
    if not jobs:
        raise Incomplete("the sitemap names no job")
    return list(jobs.values())


def describe_talentbrew(job: Job) -> Job:
    """The same posting with what its own page's schema.org JobPosting says."""
    posting = _ld_posting(fetch._get_text(job_url(job.ats, job.token, job.external_id)))
    title = html.unescape(str(posting.get("title") or "")).strip() or job.title
    full, roles = _described(posting.get("description"))
    where = posting.get("jobLocation") or []
    places = _places(map(_talentbrew_place, where if isinstance(where, list) else [where]))
    return replace(
        job,
        title=title,
        posted_at=_iso(posting.get("datePosted")) or job.posted_at,
        page=_page(
            title,
            full,
            roles=roles,
            stated_type=details.job_type_label(posting.get("employmentType")),
            stated_style=_work_style(None, places),
            offices=(places,) if places else (),
        ),
    )


def _talentbrew_place(place: object) -> str | None:
    address = (place.get("address") if isinstance(place, dict) else None) or {}
    keys = ("addressLocality", "addressRegion", "addressCountry")
    return _place(*(address.get(key) for key in keys)) or None


PROVIDER = Provider(
    # `token` is the careers site's host (jobs.intuit.com).
    listing_url="https://{token}/sitemap.xml",
    read=talentbrew,
    apply_link=re.compile(r"//([a-z0-9.-]+)/job/[^/?#]+/[^/?#]+/\d+/\d+", re.I),
    job_url="https://{token}/job/{job_id}",
    describe=describe_talentbrew,
    page_title=True,
)
