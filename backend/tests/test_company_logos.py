"""Company logos served from the stack (app/services/company_logos.py,
app/routers/company_logos.py): only for a domain a posting names, read from
the company's own site once, cached, and never from a private address."""

import datetime
import io

import httpx
import pytest
from PIL import Image
from sqlalchemy import text

from app.main import app
from app.services import company_logos

pytestmark = pytest.mark.anyio

_OUT = io.BytesIO()
Image.new("RGB", (180, 180), "navy").save(_OUT, "PNG")
PNG = _OUT.getvalue()


def test_sniff_knows_images_by_their_bytes_not_their_name():
    assert company_logos.sniff(PNG) == "image/png"
    assert company_logos.sniff(b"\x00\x00\x01\x00rest") == "image/x-icon"
    assert company_logos.sniff(b'<?xml version="1.0"?><svg xmlns="x"/>') == "image/svg+xml"
    assert company_logos.sniff(b"<!doctype html><html>") is None


def test_icon_links_put_the_sharpest_first_and_favicon_last():
    page = """
      <link rel="icon" href="/favicon-16.png" sizes="16x16">
      <link rel="icon" href="/favicon-96.png" sizes="96x96">
      <link rel="apple-touch-icon" href="https://cdn.acme.com/touch.png">
      <link rel="stylesheet" href="/site.css">
      <link rel="icon" href="data:image/png;base64,AAAA">
    """
    assert company_logos.icon_links(page, "https://acme.com/home") == [
        "https://cdn.acme.com/touch.png",
        "https://acme.com/favicon-96.png",
        "https://acme.com/favicon-16.png",
        "https://acme.com/favicon.ico",
    ]


@pytest.mark.parametrize("host", ["localhost", "127.0.0.1", "10.0.0.5", "169.254.169.254"])
def test_a_private_address_is_refused(host):
    with pytest.raises(company_logos.Refused):
        company_logos._check_host(host)


def test_a_bad_domain_reads_nothing():
    assert company_logos.fetch_icon("acme.com/../x") is None


async def _seed(database, domain: str) -> None:
    async with database() as session:
        await session.execute(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, company_domain)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, :domain)"
            ),
            {"url": f"https://jobs.ashbyhq.com/acme/{domain}", "domain": domain},
        )
        await session.commit()


async def _get(path: str) -> httpx.Response:
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
        return await client.get(path)


async def test_a_known_domain_is_read_once_then_served_from_the_stack(database, monkeypatch):
    await _seed(database, "acme.com")
    reads = []

    def fetch(domain):
        reads.append(domain)
        return PNG, "image/png"
    monkeypatch.setattr(company_logos, "fetch_icon", fetch)

    first = await _get("/company-logos/acme.com")
    second = await _get("/company-logos/ACME.com")

    assert first.status_code == second.status_code == 200
    assert first.content == PNG and first.headers["content-type"] == "image/png"
    assert "sandbox" in first.headers["content-security-policy"]
    assert reads == ["acme.com"]


async def test_a_domain_no_posting_names_is_never_read(database, monkeypatch):
    def fetch(domain):
        raise AssertionError("read a domain no posting names")
    monkeypatch.setattr(company_logos, "fetch_icon", fetch)

    assert (await _get("/company-logos/internal.example")).status_code == 404


async def test_a_site_with_no_icon_is_a_remembered_miss(database, monkeypatch):
    await _seed(database, "acme.com")
    reads = []
    monkeypatch.setattr(company_logos, "fetch_icon", lambda domain: reads.append(domain))

    assert (await _get("/company-logos/acme.com")).status_code == 404
    assert (await _get("/company-logos/acme.com")).status_code == 404
    assert reads == ["acme.com"]


async def test_logos_off_reads_no_website(database, monkeypatch):
    await _seed(database, "acme.com")
    monkeypatch.setenv("COMPANY_LOGOS", "0")

    def fetch(domain):
        raise AssertionError("read a website with COMPANY_LOGOS=0")
    monkeypatch.setattr(company_logos, "fetch_icon", fetch)

    assert (await _get("/company-logos/acme.com")).status_code == 404


@pytest.fixture(autouse=True)
def _no_retry_window():
    company_logos._retry_after.clear()
    yield
    company_logos._retry_after.clear()


def _unreachable(reads):
    def fetch(domain):
        reads.append(domain)
        raise company_logos.Unreachable("ConnectTimeout reading acme.com")
    return fetch


async def test_a_site_not_reached_is_no_miss_and_is_asked_again_later(database, monkeypatch):
    """A slow first load used to store a week-long miss: the card kept its
    initials although the site has an icon."""
    await _seed(database, "acme.com")
    reads = []
    monkeypatch.setattr(company_logos, "fetch_icon", _unreachable(reads))

    first = await _get("/company-logos/acme.com")
    again = await _get("/company-logos/acme.com")

    assert first.status_code == again.status_code == 404
    assert first.headers["cache-control"] == "no-store"
    assert reads == ["acme.com"]  # not hammered inside the retry window
    async with database() as session:
        stored = await session.scalar(text("SELECT count(*) FROM company_logos WHERE domain = 'acme.com'"))
    assert stored == 0

    company_logos._retry_after.clear()  # the window has passed
    monkeypatch.setattr(company_logos, "fetch_icon", lambda domain: (PNG, "image/png"))
    later = await _get("/company-logos/acme.com")
    assert later.status_code == 200 and later.content == PNG


async def test_a_site_not_reached_keeps_its_old_icon(database, monkeypatch):
    await _seed(database, "acme.com")
    async with database() as session:
        await session.execute(
            text(
                "INSERT INTO company_logos (domain, content, content_type, fetched_at)"
                " VALUES ('acme.com', :png, 'image/png', now() - interval '60 days')"
            ),
            {"png": PNG},
        )
        await session.commit()
    monkeypatch.setattr(company_logos, "fetch_icon", _unreachable([]))

    answer = await _get("/company-logos/acme.com")
    assert answer.status_code == 200 and answer.content == PNG


async def test_a_miss_stored_before_the_www_fix_is_read_again(database, monkeypatch):
    await _seed(database, "acme.com")
    async with database() as session:
        await session.execute(
            text(
                "INSERT INTO company_logos (domain, content, content_type, fetched_at)"
                " VALUES ('acme.com', NULL, NULL, :at)"
            ),
            {"at": company_logos.WWW_ICON_FROM - datetime.timedelta(hours=1)},
        )
        await session.commit()
    monkeypatch.setattr(company_logos, "fetch_icon", lambda domain: (PNG, "image/png"))

    answer = await _get("/company-logos/acme.com")
    assert answer.status_code == 200 and answer.content == PNG


async def test_a_small_icon_kept_before_sizes_were_measured_is_read_again(database, monkeypatch):
    await _seed(database, "acme.com")
    out = io.BytesIO()
    Image.new("RGB", (32, 32), "navy").save(out, "PNG")
    async with database() as session:
        await session.execute(
            text(
                "INSERT INTO company_logos (domain, content, content_type, fetched_at)"
                " VALUES ('acme.com', :icon, 'image/png', :at)"
            ),
            {"icon": out.getvalue(), "at": company_logos.SIZED_FROM - datetime.timedelta(hours=1)},
        )
        await session.commit()
    monkeypatch.setattr(company_logos, "fetch_icon", lambda domain: (PNG, "image/png"))

    answer = await _get("/company-logos/acme.com")
    assert answer.status_code == 200 and answer.content == PNG


async def test_an_icon_too_small_to_show_is_read_again_after_a_week(database, monkeypatch):
    await _seed(database, "acme.com")
    out = io.BytesIO()
    Image.new("RGB", (32, 32), "navy").save(out, "PNG")
    async with database() as session:
        await session.execute(
            text(
                "INSERT INTO company_logos (domain, content, content_type, fetched_at)"
                " VALUES ('acme.com', :icon, 'image/png', :at)"
            ),
            {"icon": out.getvalue(), "at": datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=8)},
        )
        await session.commit()
    monkeypatch.setattr(
        company_logos, "SIZED_FROM", datetime.datetime(2026, 1, 1, tzinfo=datetime.UTC)
    )
    monkeypatch.setattr(company_logos, "fetch_icon", lambda domain: (PNG, "image/png"))

    answer = await _get("/company-logos/acme.com")
    assert answer.status_code == 200 and answer.content == PNG


async def test_requests_for_one_domain_share_one_read(monkeypatch):
    import threading
    import time as clock

    import anyio

    reads: list[str] = []
    started = threading.Event()

    def slow(domain):
        reads.append(domain)
        started.set()
        clock.sleep(0.2)
        return (PNG, "image/png")

    monkeypatch.setattr(company_logos, "fetch_icon", slow)
    answers = []

    async def ask():
        answers.append(await company_logos._read_icon("acme.example"))

    async with anyio.create_task_group() as tg:
        for _ in range(5):
            tg.start_soon(ask)
    assert reads == ["acme.example"]
    assert answers == [(PNG, "image/png")] * 5
    assert company_logos._reading == {}


async def test_logo_reads_run_in_their_own_small_pool(monkeypatch):
    import threading
    import time as clock

    import anyio

    names: set[str] = set()
    at_once = 0
    most = 0
    lock = threading.Lock()

    def read(domain):
        nonlocal at_once, most
        with lock:
            at_once += 1
            most = max(most, at_once)
            names.add(threading.current_thread().name)
        clock.sleep(0.05)
        with lock:
            at_once -= 1

    monkeypatch.setattr(company_logos, "fetch_icon", read)
    async with anyio.create_task_group() as tg:
        for n in range(12):
            tg.start_soon(company_logos._read_icon, f"site{n}.example")
    assert most <= company_logos.LOGO_READS_AT_ONCE
    assert all(name.startswith("company-logo") for name in names)


async def test_too_many_waiting_reads_are_refused_without_reading(monkeypatch):
    loop_future = __import__("asyncio").get_running_loop().create_future()
    reads: list[str] = []
    monkeypatch.setattr(company_logos, "fetch_icon", lambda domain: reads.append(domain))
    monkeypatch.setattr(company_logos, "MAX_LOGO_READS_WAITING", 1)
    monkeypatch.setitem(company_logos._reading, "busy.example", loop_future)
    with pytest.raises(company_logos.Unreachable):
        await company_logos._read_icon("other.example")
    assert reads == []
    loop_future.cancel()
