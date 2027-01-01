from dataclasses import replace

import pytest
from workit_scraper.lists import ListRead

from app.db import get_engine
from app.scraper.gone_links import close_gone_links
from app.scraper.lists import refresh_lists
from app.services.company_logos import landed
from tests.test_duplicate_jobs import (
    GOV,
    OTHER,
    _any_age,
    _call,
    _id,
    _open,
    _person,
    _run,
    _store,
    sign_in,
)

__all__ = ["_any_age", "sign_in"]
pytestmark = pytest.mark.anyio

LEVER = "https://jobs.lever.co/acme/1"


async def _reason(url: str) -> tuple:
    return (await _run("SELECT status::text, closed_reason FROM job_postings WHERE apply_url = :url", url=url))[0]


async def _list(*jobs) -> None:
    await refresh_lists(get_engine(), read=lambda: ListRead(jobs=list(jobs)))


def _job(url: str):
    return replace(GOV, apply_url=url)


async def test_an_admin_closes_a_job_and_no_later_read_opens_it(database, sign_in) -> None:
    await _store(GOV)
    person, admin = await _person(), await _person(admin=True)
    sign_in(person, admin=False)
    job = str(await _id(OTHER))
    assert (await _call("POST", f"/jobs/{job}/duplicates", json={"reason": "closed"})).status_code == 204
    assert (await _call("POST", "/admin/jobs/close", json={"job_ids": [job]})).status_code == 403
    sign_in(admin)
    assert (await _call("POST", "/admin/jobs/close", json={"job_ids": [job]})).json() == {"closed": [job]}
    assert await _run("SELECT status FROM duplicate_reports") == [("dismissed",)]
    await _store(GOV)
    await _list(GOV)
    assert await _reason(OTHER) == ("closed", "closed_by_admin")
    assert (await _call("POST", "/admin/jobs/close", json={"job_ids": [job]})).json() == {"closed": []}


async def test_an_admin_can_undo_a_close(database, sign_in) -> None:
    await _store(GOV)
    sign_in(await _person(admin=True))
    body = {"job_ids": [str(await _id(OTHER))]}
    await _call("POST", "/admin/jobs/close", json=body)
    assert (await _call("POST", "/admin/jobs/reopen", json=body)).status_code == 204
    assert await _reason(OTHER) == ("published", None)
    assert (await _call("POST", "/admin/jobs/reopen", json=body)).status_code == 409


async def test_a_job_its_employer_closed_closes_and_the_list_cannot_open_it(database) -> None:
    await _list(_job(LEVER))
    asked = []

    def closed(urls):
        asked.extend(urls)
        return dict.fromkeys(urls, True)

    assert (await close_gone_links(get_engine(), check=closed))["closed"] == 1
    assert asked == [LEVER]
    await _list(_job(LEVER))
    assert await _reason(LEVER) == ("closed", "link_gone")


async def test_a_job_its_site_lists_again_opens(database) -> None:
    await _list(_job(LEVER))
    await close_gone_links(get_engine(), check=lambda urls: dict.fromkeys(urls, True))
    assert (await close_gone_links(get_engine(), check=lambda urls: dict.fromkeys(urls, False)))["reopened"] == 1
    assert await _open() == [LEVER]


async def test_no_answer_changes_nothing(database) -> None:
    await _list(_job(LEVER), replace(GOV, title="Payroll Clerk"))
    asked = []
    await close_gone_links(get_engine(), check=lambda urls: asked.extend(urls) or {})
    assert sorted(asked) == sorted([LEVER, OTHER])
    assert sorted(await _open()) == sorted([LEVER, OTHER])


@pytest.mark.parametrize("url", ["https://169.254.169.254/x", "https://localhost/x", "https://jobs.acme.com:8443/x"])
def test_a_private_address_is_never_opened(url) -> None:
    with pytest.raises(OSError, match="not read"):
        landed(url)
