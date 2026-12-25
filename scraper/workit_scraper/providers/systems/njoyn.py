"""Reading a Njoyn company job board (CGI's own hiring system): its reader, its
page reader and its record."""

from __future__ import annotations

import html
import re
from collections.abc import Callable
from dataclasses import replace

from workit_scraper.providers import fetch
from workit_scraper.providers.model import BoardNotFound, Incomplete, Job, Provider, TooLarge
from workit_scraper.providers.registry import job_url, listing_url
from workit_scraper.providers.text import _described, _page

#: The most list pages read, 50 postings and about 375 KB each (CGI: 61 pages of
#: 3,023 on 2026-12-24). The employment-type filter is a form post, so the list
#: cannot be narrowed by address.
NJOYN_MAX_PAGES = 100

#: One row of the results table: job number, title, category, city, country.
_NJOYN_ROW = re.compile(
    r"<tr HasMultipleLocations[^>]*><td><a href='[^']*?Jobid=([A-Za-z0-9-]+)[^']*'>[^<]*</a></td>"
    r"<td>(.*?)</td><td>(.*?)</td><td>(.*?)</td><td[^>]*>(.*?)</td></tr>",
    re.S,
)


def njoyn(token: str, company: str, *, pace: Callable[[str], None] = lambda url: None) -> list[Job]:
    """Every posting on a Njoyn board, page by page, read whole or not at all."""
    base = listing_url("njoyn", token)
    rows: dict[str, tuple[str, ...]] = {}
    expected, pages, number = 0, 1, 1
    while number <= pages:
        url = base if number == 1 else f"{base}&pn={number}"
        if number > 1:
            pace(url)
        try:
            text = fetch._get_text(url)
        except BoardNotFound as error:
            if number == 1:
                raise
            raise Incomplete(f"no page {number}") from error
        if number == 1:
            count = re.search(r"Search Results \((\d+)\)", text)
            if not count:
                raise Incomplete("not a page of search results")
            expected = int(count[1])
            total = re.search(r"Page 1 of (\d+)", text)
            pages = int(total[1]) if total else 1
            if pages > NJOYN_MAX_PAGES:
                raise TooLarge(f"{expected:,} postings")
        for row in _NJOYN_ROW.findall(text):
            rows.setdefault(row[0], row)
        number += 1
    if len(rows) < expected - max(1, expected // 500) or (expected and not rows):
        raise Incomplete(f"read {len(rows):,} distinct postings of {expected:,}")
    jobs = []
    for job_id, *cells in rows.values():
        title, category, city, country = (" ".join(html.unescape(cell).split()) for cell in cells)
        jobs.append(
            Job(
                ats="njoyn",
                token=token,
                company=company,
                external_id=job_id,
                title=title,
                apply_url=job_url("njoyn", token, job_id),
                location=", ".join(part for part in (city, country) if part not in ("", "N/A"))
                or None,
                department=category or None,
            )
        )
    return jobs


def describe_njoyn(job: Job) -> Job:
    """The same posting with its description. Neither page gives a date."""
    text = fetch._get_text(job_url("njoyn", job.token, job.external_id))
    start = text.find('<div class="job-posting-content">')
    if start < 0:
        raise Incomplete("no description on the job's page")
    full, roles = _described(text[start : text.find("</section>", start)])
    return replace(job, page=_page(job.title, full, roles=roles))


PROVIDER = Provider(
    # `token` is "{subdomain}/{client number}" (cgi/21001).
    listing_url="https://{sub}.njoyn.com/corp/xweb/xweb.asp?clid={clid}&page=joblisting",
    read=njoyn,
    apply_link=re.compile(
        r"//([a-z0-9-]+)\.njoyn\.com/[a-z0-9/_.-]*xweb\.asp\?(?:[^#]*&)?clid=(\d+)", re.I
    ),
    job_url="https://{sub}.njoyn.com/corp/xweb/xweb.asp?clid={clid}&page=JobDetails&jobid={job_id}",
    describe=describe_njoyn,
    paged=True,
    subdomains="njoyn.com",
    delay_s=1.0,
)
