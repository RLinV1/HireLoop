"""Reading Jobvite company job boards: its reader, its page reader and its record.

Jobvite hosts company boards at ``jobs.jobvite.com/{slug}``, HTML with titles,
URLs and locations in a table or a list but no descriptions or dates. The board
page shows at most 20 postings of a category, then a link (it reads "Show More") to
``/{slug}/search?c=<category>&p=0``, which pages them and states "x-y of N".

Some kept postings' detail pages carry a schema.org ``JobPosting`` in JSON-LD:
the description, ``datePosted``, ``baseSalary``, ``employmentType`` and
``jobLocation``. Others have none, and their description and places are read
from the HTML; they state no date.

A nonexistent slug redirects to ``search.jobvite.com``, which ``web.get``
refuses as cross-origin: that is Jobvite's 404.

robots.txt on ``jobs.jobvite.com`` returns 404 (no restrictions per RFC 9309).
"""

from __future__ import annotations

import html
import re
import urllib.error
from collections.abc import Callable
from dataclasses import replace
from urllib.parse import parse_qs, urlencode

from workit_scraper import details
from workit_scraper.providers import fetch
from workit_scraper.providers.fetch import _iso
from workit_scraper.providers.model import BoardNotFound, Incomplete, Job, Provider, TooLarge
from workit_scraper.providers.registry import job_url, listing_url
from workit_scraper.providers.text import (
    _described,
    _ld_pay,
    _ld_place,
    _ld_posting,
    _page,
    _work_style,
)

#: A job link on the listing page: /{slug}/job/{id}
_JOBVITE_JOB = re.compile(
    r'<a[^>]*href="/([a-z0-9-]+)/job/([a-zA-Z0-9]+)"[^>]*>(.*?)</a>',
    re.S,
)

#: Location text in the table cell after the job link, or in a block inside it.
_LOCATION = re.compile(r'<(td|div)[^>]*class="[^"]*jv-job-list-location"[^>]*>(.*?)</\1>', re.S)

#: The title's own block, where the link holds more than the title.
_NAME = re.compile(r'<div[^>]*class="[^"]*jv-job-list-name[^"]*"[^>]*>(.*?)</div>', re.S)

#: A link to a board's search pages: its slug and its query. One with a ``c=``
#: value is a cut category's, whatever its text says.
_MORE = re.compile(r'<a[^>]*href="/([a-z0-9-]+)/search/?\?([^"]*)"')

#: A search page's "x-y of N".
_COUNT = re.compile(r'class="jv-pagination-text">\s*[\d,]+\s*-\s*([\d,]+)\s+of\s+([\d,]+)')

#: The largest Jobvite category read, and the most search pages for one board.
JOBVITE_MAX = 5000
JOBVITE_MAX_PAGES = 100

_DESCRIPTION = re.compile(
    r'<div class="[^"]*jv-job-detail-description[^"]*"[^>]*>(.*?)'
    r'<div class="[^"]*jv-job-detail-bottom-actions',
    re.S,
)
_META = re.compile(r'<p class="[^"]*jv-job-detail-meta[^"]*">(.*?)</p>', re.S)
_SEPARATOR = re.compile(r"""<span class=['"]jv-inline-separator['"]></span>""")


def jobvite(
    token: str, company: str, *, pace: Callable[[str], None] = lambda url: None
) -> list[Job]:
    """Every posting on a Jobvite board: its page, then each cut category's
    search pages.

    A nonexistent board redirects cross-origin, which ``web.get`` raises as
    an ``HTTPError``; that is Jobvite's 404.
    """
    url = listing_url("jobvite", token)
    try:
        text = fetch._get_text(url)
    except urllib.error.HTTPError as error:
        if 300 <= error.code < 400:
            raise BoardNotFound(url) from error
        raise
    jobs: dict[str, Job] = {}
    _collect(jobs, text, token, company)
    queries = (
        parse_qs(html.unescape(query), keep_blank_values=True)
        for slug, query in _MORE.findall(text)
        if slug == token
    )
    categories = (query["c"][0] for query in queries if "c" in query)
    pages = 0
    for category in dict.fromkeys(categories):
        seen: set[str] = set()
        number = 0
        while True:
            if pages == JOBVITE_MAX_PAGES:
                raise TooLarge(f"{token}: over {JOBVITE_MAX_PAGES} search pages")
            page_url = f"{url}/search?{urlencode({'c': category, 'p': number})}"
            pace(page_url)
            try:
                page = fetch._get_text(page_url)
            except BoardNotFound as error:
                raise Incomplete(f"{token}: no search page {number} of {category!r}") from error
            count = _COUNT.search(page)
            found = _collect(jobs, page, token, company)
            if count is None or found <= seen:
                raise Incomplete(f"{token}: search page {number} of {category!r} adds nothing")
            seen |= found
            pages += 1
            number += 1
            last, total = (int(n.replace(",", "")) for n in count.groups())
            if total > JOBVITE_MAX:
                raise TooLarge(f"{token}: {total:,} postings in {category!r}")
            if last >= total:
                break
        if len(seen) < total:
            raise Incomplete(f"{token}: got {len(seen)} of {total} in {category!r}")
    return list(jobs.values())


def _collect(jobs: dict[str, Job], text: str, token: str, company: str) -> set[str]:
    """Add the postings `text` lists to `jobs`, and return their ids."""
    found: set[str] = set()
    for match in _JOBVITE_JOB.finditer(text):
        slug, job_id, title_html = match.groups()
        if slug != token:
            continue
        found.add(job_id)
        if job_id in jobs and jobs[job_id].location:
            continue
        name = _NAME.search(title_html)
        title = _text(name[1] if name else title_html)
        after = text[match.end() : match.end() + 500].split("<a ")[0]
        loc_match = _LOCATION.search(title_html) or _LOCATION.search(after)
        jobs[job_id] = Job(
            ats="jobvite",
            token=token,
            company=company,
            external_id=job_id,
            title=title,
            apply_url=f"https://jobs.jobvite.com/{token}/job/{job_id}",
            location=_jobvite_location(loc_match[2]) if loc_match else None,
        )
    return found


def _text(markup: str) -> str:
    """`markup` without its tags, entities read and whitespace collapsed."""
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", markup)).split())


def _meta_places(page: str) -> tuple[str, ...]:
    """The places on a detail page's meta line: what follows the category, between
    separators, leaving out labelled entries ("Req.Num.: 1", "Salary: ...")."""
    meta = _META.search(page)
    parts = _SEPARATOR.split(meta[1])[1:] if meta else []
    places = (_jobvite_location(part.split("<br")[0]) for part in parts)
    return tuple(place for place in places if place and ":" not in place)


def _jobvite_location(cell: str) -> str | None:
    """A location from the listing's location block, which may carry a
    ``<div class="jv-meta">N Locations</div>`` instead of a city/state."""
    # Strip tags and collapse whitespace.
    text = _text(cell)
    # "2 Locations" etc. is not a place.
    if re.match(r"\d+ Locations?$", text, re.I):
        return None
    # Normalise "Chicago,  Illinois" → "Chicago, Illinois".
    text = re.sub(r"\s*,\s*", ", ", text).strip(", ")
    return text or None


def describe_jobvite(job: Job) -> Job:
    """The same Jobvite posting with what its JSON-LD JobPosting says:
    description, date, pay, employment type and places. A page without one gives
    its description and places from its HTML."""
    text = fetch._get_text(job_url("jobvite", job.token, job.external_id))
    posting = _ld_posting(text)
    block = _DESCRIPTION.search(text)
    full, roles = _described(posting.get("description") or (block[1] if block else None))
    stated_pay = _ld_pay(posting.get("baseSalary"))
    ld_place = _ld_place(posting.get("jobLocation"))
    places = (ld_place,) if ld_place else _meta_places(text)
    stated_style = _work_style(None, places[0] if places else job.location)

    return replace(
        job,
        posted_at=_iso(posting.get("datePosted")) or job.posted_at,
        page=_page(
            job.title,
            full,
            roles=roles,
            stated_type=details.job_type_label(posting.get("employmentType")),
            stated_style=stated_style,
            stated_pay=stated_pay,
            offices=places,
        ),
    )


PROVIDER = Provider(
    listing_url="https://jobs.jobvite.com/{token}",
    read=jobvite,
    apply_link=re.compile(r"//jobs\.jobvite\.com/([a-z0-9-]+)/job/", re.I),
    job_url="https://jobs.jobvite.com/{token}/job/{job_id}",
    describe=describe_jobvite,
    paged=True,
    careers_site="https://jobs.jobvite.com/{token}/search",
)
