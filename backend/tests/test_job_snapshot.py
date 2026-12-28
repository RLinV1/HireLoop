"""The job postings snapshot (app/scraper/snapshot.py): it seeds only an empty
stack, falls back to the bundled copy, and the sweep closes seeded jobs no
board read found again, but never before the cycle has read a board twice.
Plus the workflow's feed check (app/scripts/check_feed.py). Against real
Postgres (backend/CLAUDE.md, Tests)."""

import datetime as dt
import gzip
import json
from pathlib import Path

import pytest
from sqlalchemy import text

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper.snapshot import load, seed, sweep
from app.scripts.check_feed import check
from app.scripts.import_jobs import import_feed, retag

pytestmark = pytest.mark.anyio


def _row(url: str, title: str = "Software Engineer Intern") -> dict:
    return {"id": url, "title": title, "company": "Acme", "apply_url": url,
            "experience_level": "student", "job_type": "internship", "work_style": "onsite",
            "location": "Austin, TX", "posted_at": "2026-12-01T00:00:00+00:00", "logo_url": None,
            "description": "Build things."}


# _row's postings went up 2026-12-01: a day later they are inside the Jobs
# page's two week window (RECENT_DAYS), a month later they are not.
SOON = dt.datetime(2026, 12, 2, tzinfo=dt.UTC)
LATER = dt.datetime(2027, 1, 1, tzinfo=dt.UTC)


def _feed(tmp_path: Path, *urls: str, name: str = "feed.json") -> Path:
    path = tmp_path / name
    path.write_text(json.dumps([_row(u) for u in urls]))
    return path


def _offline(url: str) -> bytes:
    raise OSError("no network")


async def _status() -> dict[str, tuple]:
    async with get_engine().connect() as conn:
        rows = await conn.execute(text("SELECT apply_url, status::text, closed_reason FROM job_postings"))
        return {r.apply_url: (r.status, r.closed_reason) for r in rows}


def test_load_prefers_the_download_and_falls_back_to_the_bundled_copy(tmp_path) -> None:
    bundled = _feed(tmp_path, "https://a.test/1")
    fresh = json.dumps([_row("https://a.test/2")]).encode()
    rows, origin = load("https://example.test/feed.json", bundled, download=lambda url: fresh)
    assert [r.apply_url for r in rows] == ["https://a.test/2"] and origin.startswith("https://")
    rows, origin = load("https://example.test/feed.json", bundled, download=_offline)
    assert [r.apply_url for r in rows] == ["https://a.test/1"] and origin == str(bundled)
    # A download from a newer schema that doesn't parse here: the bundled copy.
    rows, _ = load("https://example.test/feed.json", bundled, download=lambda url: b'[{"title": 1}]')
    assert [r.apply_url for r in rows] == ["https://a.test/1"]
    # No URL: the bundled copy, no download at all.
    rows, _ = load("", bundled, download=lambda url: pytest.fail("downloaded"))
    assert len(rows) == 1


async def test_seed_fills_only_an_empty_stack(database, tmp_path) -> None:
    bundled = _feed(tmp_path, "https://a.test/1", "https://a.test/2")
    assert await seed(get_engine(), url="", bundled=bundled) == 2
    assert await _status() == {"https://a.test/1": ("published", None), "https://a.test/2": ("published", None)}
    # Seeded once: a second start, or a newer snapshot, changes nothing.
    newer = _feed(tmp_path, "https://a.test/3", name="newer.json")
    assert await seed(get_engine(), url="", bundled=newer) == 0
    assert "https://a.test/3" not in await _status()


async def test_seed_leaves_a_stack_that_already_scraped_alone(database, tmp_path) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [JobListing(**_row("https://b.test/1"))], close_missing=False)
    assert await seed(get_engine(), url="", bundled=_feed(tmp_path, "https://a.test/1")) == 0
    assert set(await _status()) == {"https://b.test/1"}


async def _age_all(days: int) -> None:
    async with get_engine().begin() as conn:
        await conn.execute(text(f"UPDATE job_postings SET updated_at = now() - interval '{days} days'"))


async def _board_read_twice(*claimed: str) -> None:
    """One board with two complete reads, listing `claimed`."""
    async with get_engine().begin() as conn:
        schedule = await conn.scalar(text(
            "INSERT INTO scraper_schedules (ats, token, company, prior_read_at)"
            " VALUES ('greenhouse', 'acme', 'Acme', now()) RETURNING id"))
        for url in claimed:
            await conn.execute(text(
                "INSERT INTO job_sources (id, schedule_id, apply_url, last_seen_at)"
                " VALUES (gen_random_uuid(), :s, :u, now())"), {"s": schedule, "u": url})


async def test_sweep_closes_seeded_jobs_no_board_read_found_again(database, tmp_path) -> None:
    await seed(get_engine(), url="", bundled=_feed(tmp_path, "https://a.test/kept", "https://a.test/gone"))
    await _age_all(3)
    await _board_read_twice("https://a.test/kept")
    assert await sweep(get_engine()) == 1
    assert await _status() == {
        "https://a.test/kept": ("published", None),
        "https://a.test/gone": ("closed", "unknown"),
    }


async def test_sweep_waits_for_the_keep_window_and_for_a_board_read(database, tmp_path) -> None:
    await seed(get_engine(), url="", bundled=_feed(tmp_path, "https://a.test/1"))
    await _age_all(3)
    # No board read twice yet (an offline stack): the snapshot stays.
    assert await sweep(get_engine()) == 0
    await _board_read_twice()
    await _age_all(1)
    # Updated a day ago, inside the two-day window: stays.
    assert await sweep(get_engine()) == 0
    assert (await _status())["https://a.test/1"] == ("published", None)


@pytest.mark.parametrize(("days", "closed"), [(3, 0), (13, 0), (15, 1)])
async def test_sweep_gives_a_workday_posting_the_whole_window(database, tmp_path, days, closed) -> None:
    url = "https://acme.wd5.myworkdayjobs.com/ext/job/x/Intern_R1"
    await seed(get_engine(), url="", bundled=_feed(tmp_path, url))
    await _board_read_twice()
    await _age_all(days)
    assert await sweep(get_engine()) == closed


def test_check_feed_refuses_a_broken_or_shrunken_feed(tmp_path) -> None:
    old = _feed(tmp_path, *(f"https://a.test/{i}" for i in range(10)), name="old.json")
    six = _feed(tmp_path, *(f"https://a.test/{i}" for i in range(6)))
    assert check(six, old, allow_drop=False, now=SOON) is None
    assert "under half" in check(_feed(tmp_path, "https://a.test/1"), old, allow_drop=False, now=SOON)
    assert check(_feed(tmp_path, "https://a.test/1"), old, allow_drop=True, now=SOON) is None
    assert "empty" in check(_feed(tmp_path), old, allow_drop=False, now=SOON)
    bad = tmp_path / "bad.json"
    bad.write_text('[{"title": 1}]')
    assert "schemas/jobs.py" in check(bad, old, allow_drop=False, now=SOON)


def test_check_feed_counts_only_postings_still_in_the_window(tmp_path) -> None:
    # The scraper leaves out postings older than two weeks on purpose, so a
    # feed that lost them is no broken scrape. Undated ones still count.
    old = tmp_path / "old.json"
    rows = [_row(f"https://a.test/{i}") for i in range(10)]
    rows += [{**_row(f"https://b.test/{i}"), "posted_at": None} for i in range(2)]
    old.write_text(json.dumps(rows))
    one = _feed(tmp_path, "https://a.test/1")
    assert check(one, old, allow_drop=False, now=LATER) is None  # 1 of the 2 undated
    assert "under half of the 12" in check(one, old, allow_drop=False, now=SOON)


def test_a_gzipped_snapshot_reads_like_the_json(tmp_path) -> None:
    plain = _feed(tmp_path, "https://a.test/1")
    zipped = gzip.compress(plain.read_bytes())
    rows, _ = load("https://example.test/feed.json.gz", plain, download=lambda url: zipped)
    assert [r.apply_url for r in rows] == ["https://a.test/1"]
    old = tmp_path / "old.json.gz"
    old.write_bytes(gzip.compress(json.dumps([_row(f"https://a.test/{i}") for i in range(4)]).encode()))
    assert "under half" in check(plain, old, allow_drop=False, now=SOON)


def test_trim_cuts_the_oldest_postings_to_fit(tmp_path) -> None:
    from app.scripts.trim_feed import _gz_size, trim

    # Newest first, as the scraper writes it; each description is distinct so it compresses badly.
    rows = [{**_row(f"https://a.test/{i}"), "description": f"{i:05d} " + "x7k2q" * 300 + str(i * 7919)}
            for i in range(400)]
    limit = _gz_size(rows) // 2
    kept = trim(rows, limit)
    assert 0 < len(kept) < len(rows)
    assert kept == rows[: len(kept)]  # a prefix: the oldest went
    assert _gz_size(kept) <= limit
    assert trim(rows, _gz_size(rows) + 1) == rows
    assert trim(rows, 1) == rows[:1] or trim(rows, 1) == []


async def test_retag_files_a_job_its_board_never_lists_again(database) -> None:
    async def roles() -> dict[str, set[str]]:
        async with get_engine().connect() as conn:
            rows = await conn.execute(text(
                "SELECT p.apply_url, t.role_slug FROM job_postings p"
                " JOIN job_role_tags t ON t.job_id = p.id"))
            found: dict[str, set[str]] = {}
            for row in rows:
                found.setdefault(row.apply_url, set()).add(row.role_slug)
            return found

    async with get_engine().begin() as conn:
        await import_feed(conn, [
            JobListing(**_row("https://a.test/1", "Estimator")),
            JobListing(**_row("https://a.test/2", "Team Member")),
        ], close_missing=False)
        await conn.execute(text("DELETE FROM job_role_tags"))
    assert await retag(get_engine()) == 2
    assert await roles() == {"https://a.test/1": {"construction_manager"}, "https://a.test/2": {"other"}}
    assert await retag(get_engine()) == 0
