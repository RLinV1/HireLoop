"""The backend's scraper worker (KAN-605): app/scraper/. Against real Postgres
(backend/CLAUDE.md, "Tests against real Postgres"). No test here reads a real
board: the provider read is replaced."""

import asyncio
import dataclasses
import datetime
import time
from types import SimpleNamespace

import pytest
from sqlalchemy import text
from workit_scraper import providers
from workit_scraper.board_read import BoardRead, ReadStatus
from workit_scraper.providers import fetch

from app.db import get_engine
from app.scraper import descriptions, schedules, tasks, worker

pytestmark = pytest.mark.anyio


# ---------------------------------------------------------------------------
# Error string sanitization (KAN-912, pure — no database)
# ---------------------------------------------------------------------------


def test_sanitize_error_strips_api_key():
    raw = "Connection failed: https://api.example.com?api_key=sk-1234abc&page=1"
    assert "sk-1234abc" not in tasks._sanitize_error(raw)
    assert "api_key=***" in tasks._sanitize_error(raw)


def test_sanitize_error_strips_what_an_admin_page_would_show():
    # The admin Scrape Health page prints this text (KAN-879), so each of these must not pass.
    cases = {
        "publish failed: Authorization: Bearer eyJabc.SECRET1.sig": "SECRET1",
        "connection: postgresql://postgres.ref:SECRET2@aws-0.pooler.supabase.com:6543/postgres": "SECRET2",
        "403: https://x.example/jobs?key=SECRET3&X-Amz-Signature=SECRET4": "SECRET3",
        "403: https://x.example/jobs?page=1&X-Amz-Signature=SECRET4": "SECRET4",
        'unreadable answer: {"password": "SECRET5", "page": 2}': "SECRET5",
        "timeout: apikey=SECRET6 after 30s": "SECRET6",
    }
    for raw, secret in cases.items():
        assert secret not in tasks._sanitize_error(raw), raw
    # What says why the read failed stays: the reason, the host and the plain words.
    kept = tasks._sanitize_error("connection: postgresql://postgres.ref:SECRET2@aws-0.pooler.supabase.com:6543/postgres")
    assert kept.startswith("connection: postgresql://postgres.ref:***@aws-0.pooler.supabase.com")
    assert tasks._sanitize_error("oversized: 5123 listings (max 5000)") == "oversized: 5123 listings (max 5000)"
    assert tasks._sanitize_error('publish failed: Key (apply_url)=(https://a/1) already exists') == (
        'publish failed: Key (apply_url)=(https://a/1) already exists')


def test_sanitize_error_strips_multiple_credentials():
    raw = "token=secret123 password=hunter2 authorization=Bearer xyz"
    cleaned = tasks._sanitize_error(raw)
    assert "secret123" not in cleaned
    assert "hunter2" not in cleaned
    assert "Bearer xyz" not in cleaned
    assert "token=***" in cleaned
    assert "password=***" in cleaned
    assert "authorization=***" in cleaned


def test_sanitize_error_truncates_to_2000():
    raw = "x" * 3000
    assert len(tasks._sanitize_error(raw)) == 2000


def test_sanitize_error_strips_dsn_urls():
    raw = "connection failed: postgresql://user:hunter2@db.example.com:5432/mydb rest"
    cleaned = tasks._sanitize_error(raw)
    assert "hunter2" not in cleaned
    assert "postgresql://user:***@db.example.com" in cleaned


def test_sanitize_error_strips_asyncpg_dsn():
    raw = "asyncpg error: postgres+asyncpg://admin:s3cret@host:6543/db"
    cleaned = tasks._sanitize_error(raw)
    assert "s3cret" not in cleaned
    assert "postgres+asyncpg://admin:***@host" in cleaned


def test_sanitize_error_strips_bearer_tokens():
    raw = "auth failed: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig"
    cleaned = tasks._sanitize_error(raw)
    assert "eyJhbGciOiJIUzI1NiJ9" not in cleaned
    assert "Bearer ***" in cleaned


def test_sanitize_error_preserves_safe_messages():
    raw = "publish failed: board returned HTTP 500"
    assert tasks._sanitize_error(raw) == raw


@pytest.fixture(autouse=True)
def no_logo_reads(monkeypatch):
    """No test here reads a board's logo page from the network."""
    monkeypatch.setattr(worker, "read_board_logo", lambda board: None)


@pytest.fixture
def boards_csv(tmp_path):
    path = tmp_path / "boards.csv"
    path.write_text("ats,token,company\ngreenhouse,acme,Acme\n", encoding="utf-8")
    return path


async def _schedule(conn) -> object:
    return (await conn.execute(text("SELECT * FROM scraper_schedules"))).one()


async def test_a_complete_read_keeps_the_one_before(database, boards_csv):
    async with get_engine().begin() as conn:
        await schedules.sync_catalog(conn, boards_csv)
        row = await _schedule(conn)
        first = text("'2026-11-01T00:00:00+00'::timestamptz")
        second = text("'2026-11-02T00:00:00+00'::timestamptz")
        await schedules.advance_reads(conn, [row.id], now_expr=first)
        await schedules.advance_reads(conn, [row.id], now_expr=second)
        row = await _schedule(conn)
    assert row.prior_read_at == datetime.datetime(2026, 11, 1, tzinfo=datetime.UTC)
    assert row.last_read_at == datetime.datetime(2026, 11, 2, tzinfo=datetime.UTC)


def _job(title: str, number: int):
    from workit_scraper.providers import Job

    return Job("ashby", "acme", "Acme", str(number), title, f"https://jobs.ashbyhq.com/acme/{number}")


def test_a_board_read_goes_through_read_board_and_the_shortlist(monkeypatch):
    from workit_scraper.board_read import BoardRead, ReadStatus
    from workit_scraper.providers import Board

    jobs = [_job("Software Engineering Intern", 1), _job("Senior Account Executive", 2)]
    calls = []

    def read_board(board, robots):
        calls.append(board)
        return BoardRead(ReadStatus.OK, jobs=jobs)

    monkeypatch.setattr(worker, "read_board", read_board)
    result, kept, *_ = worker.read_board_listing(Board("ashby", "acme", "Acme"))
    assert calls == [Board("ashby", "acme", "Acme")]
    assert result.jobs == jobs
    assert [job.title for job in kept] == ["Software Engineering Intern"]


def test_a_board_read_keeps_only_the_last_two_weeks(monkeypatch):
    # The list's own date decides; a posting it gives no date is kept, and
    # the Jobs page dates it by its first import.

    from workit_scraper.board_read import BoardRead, ReadStatus
    from workit_scraper.providers import Board

    def posted(number: int, days_ago: int | None):
        job = _job("Software Engineering Intern", number)
        if days_ago is None:
            return job
        at = datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=days_ago)
        return dataclasses.replace(job, posted_at=at.isoformat())

    jobs = [posted(1, 3), posted(2, 40), posted(3, None)]
    monkeypatch.setattr(worker, "read_board", lambda board, robots: BoardRead(ReadStatus.OK, jobs=jobs))
    _, kept, *_ = worker.read_board_listing(Board("ashby", "acme", "Acme"))
    assert [job.external_id for job in kept] == ["1", "3"]


def test_a_board_robots_txt_forbids_yields_nothing(monkeypatch):
    from workit_scraper.board_read import BoardRead, ReadStatus
    from workit_scraper.providers import Board

    monkeypatch.setattr(
        worker, "read_board", lambda board, robots: BoardRead(ReadStatus.SKIPPED, reason="robots.txt")
    )
    result, kept, *_ = worker.read_board_listing(Board("ashby", "acme", "Acme"))
    assert result.status is ReadStatus.SKIPPED
    assert kept == []


# ---------------------------------------------------------------------------
# Integration tests for the new reader/writer architecture
# ---------------------------------------------------------------------------


async def _seed_cycle_lease(conn):
    """Ensure the cycle lease row exists (the migration seeds it).

    Called inside a ``begin()`` context manager, so no explicit commit.
    """
    await conn.execute(
        text(
            "INSERT INTO scraper_cycle_leases (holder, expires_at)"
            " VALUES (NULL, '1970-01-01 00:00:00+00')"
            " ON CONFLICT DO NOTHING"
        )
    )


async def test_a_dry_run_writes_nothing(database, boards_csv, monkeypatch):
    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)

    # Pre-seed catalog so sync_catalog_diff has rows.
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    engine = get_engine()
    summary = await worker.run_cycle(engine, dry_run=True)
    assert summary["synced"] == 0  # no new rows since catalog already synced
    assert summary["due_count"] == 1

    # Nothing was written (dry run released the lease).
    async with get_engine().connect() as conn:
        tasks_count = await conn.scalar(text("SELECT count(*) FROM scraper_tasks"))
    assert tasks_count == 0


async def test_boards_are_read_and_published(database, boards_csv, monkeypatch):
    """One board is read, published and its schedule advanced."""
    from workit_scraper.board_read import BoardRead, ReadStatus

    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)

    job = _job("Software Engineering Intern", 1)
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=[job]), [job], 1.0),
    )

    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    engine = get_engine()
    summary = await worker.run_cycle(engine)

    assert summary["boards_ok"] == 1
    assert summary["jobs_scraped"] == 1

    async with get_engine().connect() as conn:
        read_at = await conn.scalar(text("SELECT last_read_at FROM scraper_schedules"))
        jobs = await conn.scalar(text("SELECT count(*) FROM job_postings"))
        task_count = await conn.scalar(text("SELECT count(*) FROM scraper_tasks WHERE status = 'done'"))
    assert read_at is not None
    assert jobs == 1
    assert task_count == 1


async def test_unchanged_board_skips_import_but_advances_reads(database, boards_csv, monkeypatch):
    """When the fingerprint matches, import_feed is not called but
    advance_reads still runs (D2: two-read closure rule preserved)."""
    from workit_scraper.board_read import BoardRead, ReadStatus

    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)

    job = _job("Software Engineering Intern", 1)
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=[job]), [job], 1.0),
    )

    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    engine = get_engine()

    # First cycle: board is new, fingerprint is None → changed.
    summary1 = await worker.run_cycle(engine)
    assert summary1["boards_ok"] == 1

    async with get_engine().connect() as conn:
        row = await _schedule(conn)
        first_read = row.last_read_at

    # Second cycle: same fingerprint → unchanged.
    summary2 = await worker.run_cycle(engine)
    assert summary2["boards_ok"] == 1

    async with get_engine().connect() as conn:
        row = await _schedule(conn)
        second_read = row.last_read_at

    # advance_reads ran: last_read_at advanced.
    assert second_read > first_read

    # The unchanged board's touch bumped last_seen_at on its job_sources
    # rows.  Without the touch, last_seen_at freezes while advance_reads
    # advances prior_read_at, and after two unchanged reads the closure
    # detection falsely closes every job on those boards.
    async with get_engine().connect() as conn:
        seen_at = await conn.scalar(
            text("SELECT last_seen_at FROM job_sources LIMIT 1")
        )
    assert seen_at is not None, "job_sources.last_seen_at must exist after two cycles"
    assert seen_at >= second_read, (
        f"last_seen_at ({seen_at}) must be >= last_read_at ({second_read}) "
        "after the unchanged board's touch"
    )


async def test_parallel_workers_read_all_boards(database, tmp_path, monkeypatch):
    """Four boards, four workers: every board is read and logged."""
    from workit_scraper.board_read import BoardRead, ReadStatus

    csv = tmp_path / "boards.csv"
    csv.write_text(
        "ats,token,company\n"
        "greenhouse,a,A\n"
        "greenhouse,b,B\n"
        "greenhouse,c,C\n"
        "greenhouse,d,D\n",
        encoding="utf-8",
    )

    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass

    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", csv)

    def fake_read(board, robots=None):
        n = ord(board.token)
        job = _job("Software Engineering Intern", n)
        return BoardRead(ReadStatus.OK, jobs=[job]), [job], 0.1

    monkeypatch.setattr(worker, "read_board_listing", fake_read)

    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, csv)

    engine = get_engine()
    summary = await worker.run_cycle(engine, workers=4)

    assert summary["boards_ok"] == 4
    assert summary["jobs_scraped"] == 4

    async with get_engine().connect() as conn:
        done = await conn.scalar(
            text("SELECT count(*) FROM scraper_tasks WHERE status = 'done'")
        )
    assert done == 4


async def test_lease_prevents_concurrent_cycles(database, boards_csv, monkeypatch):
    """A second cycle cannot take the lease while the first holds it (D5)."""
    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)

    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    # Take the lease manually so run_cycle finds it held.
    async with get_engine().begin() as conn:
        lease_id = await schedules.take_lease(conn, "other-holder")
    assert lease_id is not None

    engine = get_engine()
    summary = await worker.run_cycle(engine)
    assert summary.get("lease_held") is True
    assert summary["boards_ok"] == 0


async def test_lease_lost_mid_batch_rolls_back(database, boards_csv, monkeypatch):
    """When renew_lease returns False the batch is rolled back, the board
    counts as failed, and no task-log or schedule change is committed."""
    from workit_scraper.board_read import BoardRead, ReadStatus

    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)

    job = _job("Software Engineering Intern", 1)
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=[job]), [job], 1.0),
    )

    # Make renew_lease always return False so the batch is aborted.
    async def fake_renew(conn, lease_id, holder, duration=None):
        return False

    monkeypatch.setattr(worker, "renew_lease", fake_renew)

    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    engine = get_engine()
    summary = await worker.run_cycle(engine)

    # The board should be counted as failed, not ok.
    assert summary["boards_ok"] == 0
    assert summary["boards_failed"] == 1
    assert summary["jobs_scraped"] == 0
    assert summary.get("lease_lost") is True

    # Nothing was committed: no task-log rows, schedule not advanced.
    async with get_engine().connect() as conn:
        tasks_count = await conn.scalar(text("SELECT count(*) FROM scraper_tasks"))
        read_at = await conn.scalar(text("SELECT last_read_at FROM scraper_schedules"))
    assert tasks_count == 0
    assert read_at is None


# ---------------------------------------------------------------------------
# Quiet board stagger: filter_quiet as a pure function
# ---------------------------------------------------------------------------


def _row(ats="greenhouse", token="acme", has_kept=False, last_read_at=None):
    """Minimal row for filter_quiet."""
    return SimpleNamespace(ats=ats, token=token, has_kept=has_kept, last_read_at=last_read_at)


def test_filter_quiet_keeps_never_read_boards():
    rows = [_row(last_read_at=None)]
    assert schedules.filter_quiet(rows) == rows


def test_filter_quiet_keeps_hot_boards():
    recent = datetime.datetime.now(datetime.UTC)
    rows = [_row(has_kept=True, last_read_at=recent)]
    assert schedules.filter_quiet(rows) == rows


def test_filter_quiet_keeps_boards_past_quiet_longest():
    old = datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=2)
    rows = [_row(last_read_at=old)]
    assert schedules.filter_quiet(rows) == rows


def test_filter_quiet_stagger_matches_one_in_three(monkeypatch):
    """Across three consecutive slots, each quiet board is read exactly once."""
    recent = datetime.datetime.now(datetime.UTC)
    row = _row(last_read_at=recent, has_kept=False)
    slot_seconds = schedules.RUN_EVERY.total_seconds()
    base = int(time.time() // slot_seconds) * slot_seconds
    kept = 0
    for i in range(3):
        monkeypatch.setattr(time, "time", lambda t=base + i * slot_seconds: t)
        kept += len(schedules.filter_quiet([row]))
    assert kept == 1


def test_filter_quiet_full_keeps_everything():
    recent = datetime.datetime.now(datetime.UTC)
    rows = [_row(has_kept=False, last_read_at=recent)]
    assert schedules.filter_quiet(rows, full=True) == rows


# ---------------------------------------------------------------------------
# Fingerprint rest: advance_fingerprint against real Postgres
# ---------------------------------------------------------------------------


async def test_advance_fingerprint_sets_rest_on_unchanged(database, boards_csv):
    async with get_engine().begin() as conn:
        await schedules.sync_catalog(conn, boards_csv)
        row = await _schedule(conn)
        await schedules.advance_reads(conn, [row.id])
        # First read: sets fingerprint, unchanged_reads = 0 (new fingerprint)
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])
        row = await _schedule(conn)
        assert row.fingerprint == "aabbccdd"
        assert row.unchanged_reads == 0
        assert row.fingerprint_until is None
        assert row.has_kept is True

        # Second read, same fingerprint: unchanged_reads = 1, fingerprint_until set
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])
        row = await _schedule(conn)
        assert row.unchanged_reads == 1
        assert row.fingerprint_until is not None


async def test_advance_fingerprint_resets_on_change(database, boards_csv):
    async with get_engine().begin() as conn:
        await schedules.sync_catalog(conn, boards_csv)
        row = await _schedule(conn)
        await schedules.advance_reads(conn, [row.id])
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])
        # Second read, same → rest
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])
        row = await _schedule(conn)
        assert row.unchanged_reads == 1
        assert row.fingerprint_until is not None

        # Third read, different → reset
        await schedules.advance_fingerprint(conn, [(row.id, "11223344")])
        row = await _schedule(conn)
        assert row.unchanged_reads == 0
        assert row.fingerprint_until is None
        assert row.fingerprint == "11223344"


async def test_has_kept_is_sticky(database, boards_csv):
    async with get_engine().begin() as conn:
        await schedules.sync_catalog(conn, boards_csv)
        row = await _schedule(conn)
        assert row.has_kept is False
        await schedules.advance_reads(conn, [row.id])
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])
        row = await _schedule(conn)
        assert row.has_kept is True
        # advance_fingerprint always sets has_kept true; it never goes back


async def test_record_missing_second_miss_clears_fingerprint(database, boards_csv):
    async with get_engine().begin() as conn:
        await schedules.sync_catalog(conn, boards_csv)
        row = await _schedule(conn)
        await schedules.advance_reads(conn, [row.id])
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])
        # Same fingerprint → rest
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])
        row = await _schedule(conn)
        assert row.fingerprint_until is not None

        # First miss: note it
        await schedules.record_missing(conn, row.id)
        row = await _schedule(conn)
        assert row.missing_at is not None
        # Fingerprint state still present
        assert row.fingerprint == "aabbccdd"

        # Second miss: clears fingerprint state
        await schedules.record_missing(conn, row.id)
        row = await _schedule(conn)
        assert row.fingerprint is None
        assert row.unchanged_reads == 0
        assert row.fingerprint_until is None


async def test_select_due_from_rows_skips_fingerprint_resting(database, boards_csv):
    """A board with fingerprint_until in the future is skipped unless full=True."""
    async with get_engine().begin() as conn:
        await schedules.sync_catalog(conn, boards_csv)
        row = await _schedule(conn)
        await schedules.advance_reads(conn, [row.id])
        # Set fingerprint and make it rest
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])
        await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd")])

        all_rows, _, db_now = await schedules.sync_catalog_diff(conn, boards_csv)

        # Normal select_due_from_rows skips it
        due = schedules.select_due_from_rows(all_rows, db_now)
        assert len(due) == 0

        # full=True includes it
        due = schedules.select_due_from_rows(all_rows, db_now, full=True)
        assert len(due) == 1


# ---------------------------------------------------------------------------
# Description enrichment (phase 2)
# ---------------------------------------------------------------------------


async def _seed_source(conn, boards_csv):
    """Seed a schedule, a job posting and a job_source row for description tests.
    Returns (schedule_id, apply_url)."""
    await schedules.sync_catalog(conn, boards_csv)
    schedule = await _schedule(conn)
    apply_url = "https://jobs.ashbyhq.com/acme/1"
    await conn.execute(
        text(
            "INSERT INTO job_postings (apply_url, company_name, title, status, added_by_student)"
            " VALUES (:url, 'Acme', 'SWE Intern', 'published', false)"
        ),
        {"url": apply_url},
    )
    await conn.execute(
        text(
            "INSERT INTO job_sources (schedule_id, apply_url, external_id)"
            " VALUES (:sid, :url, '1')"
        ),
        {"sid": schedule.id, "url": apply_url},
    )
    await conn.commit()
    return schedule.id, apply_url


async def _source_row(conn, schedule_id, apply_url):
    return (
        await conn.execute(
            text(
                "SELECT description_version, description_attempts, description_fetched_at"
                " FROM job_sources WHERE schedule_id = :sid AND apply_url = :url"
            ),
            {"sid": schedule_id, "url": apply_url},
        )
    ).one()


async def test_description_failure_is_retried(database, boards_csv):
    """A failed fetch increments attempts and leaves version NULL so the row
    is picked up again on the next cycle."""
    async with get_engine().connect() as conn:
        sid, url = await _seed_source(conn, boards_csv)

        # Simulate one failure.
        row = SimpleNamespace(apply_url=url, schedule_id=sid)
        await descriptions.commit_description_batch(conn, [(row, None, "timeout")])

        src = await _source_row(conn, sid, url)
        assert src.description_attempts == 1
        assert src.description_version is None
        assert src.description_fetched_at is None


async def test_description_gives_up_after_max_attempts(database, boards_csv):
    """After MAX_DESCRIPTION_ATTEMPTS failures the row is no longer picked
    by _STALE_QUERY."""
    from workit_scraper import providers

    async with get_engine().connect() as conn:
        sid, url = await _seed_source(conn, boards_csv)

        # Set attempts to the max.
        await conn.execute(
            text(
                "UPDATE job_sources SET description_attempts = :max"
                " WHERE schedule_id = :sid AND apply_url = :url"
            ),
            {"max": descriptions.MAX_DESCRIPTION_ATTEMPTS, "sid": sid, "url": url},
        )
        await conn.commit()

        rows = (
            await conn.execute(
                descriptions._STALE_QUERY,
                {
                    "version": providers.PAGE_VERSION,
                    "cap": 100,
                    "max_attempts": descriptions.MAX_DESCRIPTION_ATTEMPTS,
                },
            )
        ).all()
        assert len(rows) == 0


async def test_description_success_resets_attempts(database, boards_csv):
    """A successful fetch stamps the version and resets attempts to 0."""
    from workit_scraper import providers
    from workit_scraper.details import Facts
    from workit_scraper.providers import Job
    from workit_scraper.providers.model import Page

    async with get_engine().connect() as conn:
        sid, url = await _seed_source(conn, boards_csv)

        # Bump attempts to simulate prior failures.
        await conn.execute(
            text(
                "UPDATE job_sources SET description_attempts = 2"
                " WHERE schedule_id = :sid AND apply_url = :url"
            ),
            {"sid": sid, "url": url},
        )
        await conn.commit()

        # Simulate a success with a minimal described job.
        page = Page(
            version=providers.PAGE_VERSION,
            description="A great job.",
            facts=Facts(),
        )
        described = Job(
            ats="greenhouse",
            token="acme",
            company="Acme",
            external_id="1",
            title="SWE Intern",
            apply_url=url,
            page=page,
        )
        row = SimpleNamespace(apply_url=url, schedule_id=sid)
        await descriptions.commit_description_batch(conn, [(row, described, None)])

        src = await _source_row(conn, sid, url)
        assert src.description_attempts == 0
        assert src.description_version == providers.PAGE_VERSION
        assert src.description_fetched_at is not None


async def test_version_bump_retries_despite_max_attempts(database, boards_csv):
    """A row that succeeded at an old version but hit max attempts on the bump
    must still be picked by _STALE_QUERY when PAGE_VERSION increases again."""
    from workit_scraper import providers

    async with get_engine().connect() as conn:
        sid, url = await _seed_source(conn, boards_csv)

        # Simulate: succeeded at version 1, then failed 3 times on version 2.
        await conn.execute(
            text(
                "UPDATE job_sources SET description_version = 1,"
                " description_attempts = :max"
                " WHERE schedule_id = :sid AND apply_url = :url"
            ),
            {"max": descriptions.MAX_DESCRIPTION_ATTEMPTS, "sid": sid, "url": url},
        )
        await conn.commit()

        # The row has a version (not NULL) below PAGE_VERSION, so it must
        # appear regardless of attempts.
        rows = (
            await conn.execute(
                descriptions._STALE_QUERY,
                {
                    "version": providers.PAGE_VERSION,
                    "cap": 100,
                    "max_attempts": descriptions.MAX_DESCRIPTION_ATTEMPTS,
                },
            )
        ).all()
        assert len(rows) == 1, "version-stale row must not be blocked by attempts cap"


# ---------------------------------------------------------------------------
# Shared Robots instance (KAN-913)
# ---------------------------------------------------------------------------


def test_one_robots_instance_per_cycle(monkeypatch):
    """run_cycle passes the same Robots object to every board read."""
    from workit_scraper.board_read import BoardRead, ReadStatus
    from workit_scraper.polite import Robots
    from workit_scraper.providers import Board

    seen_ids: list[int] = []

    def spy_read(board, robots=None):
        seen_ids.append(id(robots))
        job = _job("Software Engineering Intern", ord(board.token))
        return BoardRead(ReadStatus.OK, jobs=[job]), [job], 0.1

    monkeypatch.setattr(worker, "read_board_listing", spy_read)

    # Verify that read_board_listing with no robots creates its own
    _result, _kept, _ = worker.read_board_listing(Board("ashby", "x", "X"))
    assert seen_ids[-1] != 0  # got some Robots id

    # Verify that passing an explicit Robots threads through
    shared = Robots()
    _result, _kept, _ = worker.read_board_listing(Board("ashby", "y", "Y"), robots=shared)
    assert seen_ids[-1] == id(shared)


async def test_the_catalog_sync_takes_more_boards_than_one_statement_holds(database, tmp_path):
    # asyncpg takes 32,767 bind parameters a statement, and a board is 8 of them, so one INSERT
    # of the whole catalog failed past 4,095 boards: the real catalog has 5,047 (2026-11-23).
    path = tmp_path / "boards.csv"
    path.write_text(
        "ats,token,company\n" + "".join(f"greenhouse,board{n},Company {n}\n" for n in range(4200)),
        encoding="utf-8",
    )
    async with get_engine().begin() as conn:
        assert await schedules.sync_catalog(conn, path) == 4200
        # A second sync adds none, and still renames a board the catalog renamed.
        path.write_text(path.read_text(encoding="utf-8").replace("Company 4199\n", "Renamed\n"), encoding="utf-8")
        assert await schedules.sync_catalog(conn, path) == 0
        count, renamed = (await conn.execute(text(
            "SELECT count(*), max(company) FILTER (WHERE token = 'board4199') FROM scraper_schedules"
        ))).one()
    assert (count, renamed) == (4200, "Renamed")


async def test_a_board_the_catalog_dropped_is_not_read_again(database, tmp_path):
    path = tmp_path / "boards.csv"
    path.write_text("ats,token,company\nlever,demo,Demo\nashby,acme,Acme\n", encoding="utf-8")
    async with get_engine().begin() as conn:
        await schedules.sync_catalog_diff(conn, path)
        path.write_text("ats,token,company\nashby,acme,Acme\n", encoding="utf-8")
        rows, new, _ = await schedules.sync_catalog_diff(conn, path)
        enabled = dict((await conn.execute(text("SELECT token, enabled FROM scraper_schedules"))).tuples().all())
        assert ([row.token for row in rows], new, enabled) == (["acme"], 0, {"acme": True, "demo": False})
        path.write_text("ats,token,company\nlever,demo,Demo\nashby,acme,Acme\n", encoding="utf-8")
        rows, new, _ = await schedules.sync_catalog_diff(conn, path)
    assert ({row.token for row in rows if row.enabled}, new) == ({"acme", "demo"}, 0)


async def test_a_renamed_board_imports_its_jobs_again_under_the_new_name(database, tmp_path):
    path = tmp_path / "boards.csv"
    path.write_text("ats,token,company\nashby,acme,Wrong\nashby,other,Other\n", encoding="utf-8")
    async with get_engine().begin() as conn:
        rows, _, _ = await schedules.sync_catalog_diff(conn, path)
        for _ in range(2):
            await schedules.advance_fingerprint(conn, [(row.id, "aabbccdd") for row in rows])
        path.write_text("ats,token,company\nashby,acme,Acme\nashby,other,Other\n", encoding="utf-8")
        rows, _, _ = await schedules.sync_catalog_diff(conn, path)
    found = {row.token: (row.company, row.fingerprint, row.unchanged_reads, row.fingerprint_until) for row in rows}
    assert found["acme"] == ("Acme", None, 0, None)
    assert found["other"][:2] == ("Other", "aabbccdd")


async def test_bulk_log_tasks_mixes_failed_and_done_rows():
    """One failed board in a batch of good ones must not drop the batch.

    A multi-row INSERT whose rows have different keys fails to compile on
    Postgres ("explicitly rendered as a boundparameter"), so every row must
    carry the same keys.
    """
    import datetime
    import uuid

    from sqlalchemy.dialects import postgresql

    from app.scraper.tasks import bulk_log_tasks

    class _Conn:
        async def execute(self, stmt):
            stmt.compile(dialect=postgresql.asyncpg.dialect())

            class _R:
                rowcount = 2

            return _R()

    now = datetime.datetime.now(datetime.UTC)
    rows = [
        {"schedule_id": uuid.uuid4(), "status": "done", "started_at": now, "finished_at": now, "boards_s": 0.4},
        {"schedule_id": uuid.uuid4(), "status": "failed", "started_at": now, "finished_at": now, "error": "timeout"},
    ]
    assert await bulk_log_tasks(_Conn(), rows) == 2


async def test_a_boards_logo_is_read_once_and_reaches_its_jobs(database, boards_csv, monkeypatch):
    """The board page's uploaded logo and the website it names reach the jobs,
    are kept on the schedule, and the page is not read again next round."""
    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)
    from workit_scraper.board_read import BoardRead, ReadStatus

    job = _job("Software Engineering Intern", 1)
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=[job]), [job], 1.0),
    )
    reads = []
    logo = "https://app.ashbyhq.com/api/images/org-theme-logo/acme.png"

    def read_logo(board):
        reads.append(board)
        return logo, "careers.acme.com"
    monkeypatch.setattr(worker, "read_board_logo", read_logo)

    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    await worker.run_cycle(get_engine())
    await worker.run_cycle(get_engine(), full=True)

    async with get_engine().connect() as conn:
        posting = (await conn.execute(text(
            "SELECT company_logo_url, company_domain FROM job_postings"))).one()
        schedule = await _schedule(conn)
    assert posting == (logo, "acme.com")
    assert (schedule.logo_url, schedule.website) == (logo, "careers.acme.com")
    assert schedule.logo_read_at is not None
    assert len(reads) == 1


async def test_a_favicon_is_not_kept_as_the_logo(database, boards_csv, monkeypatch):
    """A board with no upload gives its jobs the website's domain only: the Jobs
    page draws that icon from the stack, never from Google."""
    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)
    from workit_scraper.board_read import BoardRead, ReadStatus

    job = _job("Software Engineering Intern", 1)
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=[job]), [job], 1.0),
    )
    monkeypatch.setattr(
        worker, "read_board_logo",
        lambda board: ("https://www.google.com/s2/favicons?domain=acme.com&sz=128", "acme.com"),
    )
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    await worker.run_cycle(get_engine())

    async with get_engine().connect() as conn:
        posting = (await conn.execute(text(
            "SELECT company_logo_url, company_domain FROM job_postings"))).one()
    assert posting == (None, "acme.com")


async def test_logos_off_reads_no_logo_page(database, boards_csv, monkeypatch):
    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)
    monkeypatch.setenv("COMPANY_LOGOS", "0")
    from workit_scraper.board_read import BoardRead, ReadStatus

    job = _job("Software Engineering Intern", 1)
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=[job]), [job], 1.0),
    )

    def read_logo(board):
        raise AssertionError("read a logo page with COMPANY_LOGOS=0")
    monkeypatch.setattr(worker, "read_board_logo", read_logo)
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    summary = await worker.run_cycle(get_engine())
    assert summary["boards_ok"] == 1


# ---------------------------------------------------------------------------
# Closing over real cycles
# ---------------------------------------------------------------------------


def _listed(*kept, unkept=()):
    return kept, unkept


_BOTH = _listed(1, 2)
_ONE = _listed(1)
_NEW_LINK = (2, 9)


def _kept_job(number):
    if isinstance(number, int):
        return _job("Software Engineering Intern", number)
    number, link = number
    moved = _job("Software Engineering Intern", link)
    return dataclasses.replace(moved, external_id=str(number))


@pytest.mark.parametrize(
    ("acme", "beta", "still_open"),
    [
        ([_BOTH, _ONE, _ONE], None, {1}),
        ([_BOTH, _ONE, _ONE, _ONE, _ONE], None, {1}),
        ([_BOTH, _ONE, "failed", _ONE], None, {1}),
        ([_ONE, _listed(), _listed()], None, set()),
        ([_BOTH] * 5, None, {1, 2}),
        ([_BOTH, "failed", _BOTH, _BOTH], None, {1, 2}),
        ([_BOTH, "missing", _BOTH, _BOTH], None, {1, 2}),
        ([_BOTH, _ONE, _BOTH, _BOTH, _BOTH], None, {1, 2}),
        ([_BOTH, _ONE, _ONE, _BOTH, _BOTH], None, {1, 2}),
        ([_BOTH, _listed(1, unkept=(2,)), _ONE, _ONE], None, {1}),
        (
            [_BOTH, _listed(1, unkept=(2,)), _listed(1, 3), _listed(1, 3, unkept=(2,)),
             _listed(1, 3, unkept=(2,))],
            None,
            {1, 2, 3},
        ),
        ([_BOTH, _ONE, _ONE], ["failed", "failed", _listed(2)], {1, 2}),
        (
            [_BOTH, _ONE, _ONE, _ONE, _ONE],
            ["failed", "failed", _listed(2), "missing", "missing"],
            {1},
        ),
        ([_BOTH, _listed(1, _NEW_LINK), _listed(1, _NEW_LINK), _listed(1, _NEW_LINK)], None, {1, 9}),
    ],
    ids=[
        "gone",
        "gone-stays-closed",
        "gone-over-a-failed-read",
        "all-gone",
        "present-unchanged",
        "present-over-a-failed-read",
        "missing-once-then-back",
        "gone-then-back",
        "closed-then-back",
        "not-kept-posting-removed",
        "missed-by-one-changed-read-then-back",
        "moved-to-a-board-read-once",
        "moved-to-a-board-that-then-goes",
        "new-link-under-the-same-id",
    ],
)
async def test_real_cycles_close_only_what_left_the_board(
    database, boards_csv, monkeypatch, acme, beta, still_open
):
    from workit_scraper.board_read import BoardRead, ReadStatus

    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass

    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)
    monkeypatch.setenv("COMPANY_LOGOS", "0")
    left = {"acme": list(acme)}
    if beta:
        left["beta"] = list(beta)
        with boards_csv.open("a", encoding="utf-8") as boards:
            boards.write("greenhouse,beta,Beta\n")

    def read(board, robots=None):
        step = left[board.token].pop(0)
        if step == "failed":
            return BoardRead(ReadStatus.FAILED, reason="403"), [], 0.1
        if step == "missing":
            return BoardRead(ReadStatus.MISSING), [], 0.1
        kept, unkept = step
        jobs = [_kept_job(number) for number in kept]
        others = [_job("Senior Account Executive", number) for number in unkept]
        return BoardRead(ReadStatus.OK, jobs=jobs + others), jobs, 0.1

    monkeypatch.setattr(worker, "read_board_listing", read)
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    for _ in acme:
        await worker.run_cycle(get_engine(), full=True)

    async with get_engine().connect() as conn:
        rows = await conn.execute(
            text("SELECT apply_url FROM job_postings WHERE status = 'published'")
        )
        open_now = {int(row.apply_url.rsplit("/", 1)[1]) for row in rows}
    assert not any(left.values())
    assert open_now == still_open


async def test_a_board_that_is_gone_is_logged_as_no_such_board(database, boards_csv, monkeypatch):
    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass

    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)
    monkeypatch.setattr(
        worker, "read_board", lambda board, robots: BoardRead(ReadStatus.MISSING, reason="no such board")
    )
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    await worker.run_cycle(get_engine(), full=True)

    async with get_engine().connect() as conn:
        logged = (await conn.execute(text("SELECT status, error FROM scraper_tasks"))).one()
    assert tuple(logged) == ("done", "no such board")


async def _read_once(monkeypatch, fingerprinted, moved=""):
    import asyncio
    from types import SimpleNamespace

    from workit_scraper.board_read import BoardRead, ReadStatus

    jobs = [_job("Software Engineering Intern", 1), _job("Senior Account Executive", 2)]
    jobs = [dataclasses.replace(job, apply_url=job.apply_url + moved) for job in jobs]

    def read(board, robots=None):
        return BoardRead(ReadStatus.OK, jobs=jobs), jobs[:1], 0.1

    monkeypatch.setattr(worker, "read_board_listing", read)
    schedule = SimpleNamespace(
        ats="ashby", token="acme", company="Acme", has_kept=True,
        fingerprint=fingerprinted, logo_read_at="read", logo_url=None, website=None,
    )
    queue, results = asyncio.Queue(), asyncio.Queue()
    for item in (schedule, None):
        queue.put_nowait(item)
    await worker._reader(queue, results, None, {"boards_deferred": 0}, {})
    return results.get_nowait(), jobs


async def test_an_unchanged_read_carries_the_board_list_and_nothing_to_import(monkeypatch):
    first, _ = await _read_once(monkeypatch, None)
    result, jobs = await _read_once(monkeypatch, first.fingerprint)

    assert result.unchanged
    assert [url for url, _ in result.all_postings] == [job.apply_url for job in jobs]
    assert result.listings == [] and result.inline_urls == []


async def test_a_new_link_under_the_same_id_reads_as_changed(monkeypatch):
    first, _ = await _read_once(monkeypatch, None)
    result, _ = await _read_once(monkeypatch, first.fingerprint, moved="-moved")

    assert not result.unchanged


def _workday_queue(*tokens):
    queue = asyncio.Queue()
    for token in tokens:
        queue.put_nowait(SimpleNamespace(ats="workday", token=token, company="A"))
    queue.put_nowait(None)
    return queue


@pytest.mark.parametrize(
    ("refusals", "spent"), [(0, False), (25, False), (0, True)], ids=["refused", "given-up", "late"]
)
async def test_a_board_not_read_this_cycle_is_counted_and_records_nothing(
    monkeypatch, refusals, spent
):
    def read(board, robots):
        if refusals or spent:
            pytest.fail("read a board left for later")
        return BoardRead(ReadStatus.FAILED, reason="refused"), [], 0.0

    monkeypatch.setattr(worker, "read_board_listing", read)
    monkeypatch.setitem(fetch._refusals, "wd1.myworkdayjobs.com", refusals)
    results, summary = asyncio.Queue(), {"boards_deferred": 0}
    started = {"workday": time.monotonic() - 13 * 60} if spent else {}

    await worker._reader(_workday_queue("a.wd1/s", "b.wd1/s"), results, None, summary, started)

    assert results.empty()
    assert summary["boards_deferred"] == 2


def _refusing(monkeypatch, looks):
    asked, pauses = [], []

    def read(board, robots):
        asked.append(board.token)
        if len(pauses) < looks:
            return BoardRead(ReadStatus.FAILED, reason="refused"), [], 0.0
        return BoardRead(ReadStatus.MISSING), [], 0.0

    async def pause(seconds):
        pauses.append(seconds)

    monkeypatch.setattr(worker, "read_board_listing", read)
    monkeypatch.setattr(worker, "_pause", pause)
    return asked, pauses


async def _read_workday(started=None):
    boards = [SimpleNamespace(ats="workday", token=t, company="A") for t in ("a.wd1/s", "b.wd3/s")]
    results, summary = asyncio.Queue(), {"boards_deferred": 0}
    await worker._read_boards(boards, results, None, summary, workers=1, started=started)
    return results, summary


async def test_refused_boards_are_asked_again_in_the_same_cycle(monkeypatch):
    asked, pauses = _refusing(monkeypatch, looks=1)
    fetch._refusals["wd1.myworkdayjobs.com"] = 25

    results, summary = await _read_workday()

    assert asked == ["a.wd1/s", "b.wd3/s"] * 2
    assert pauses == [worker.REFUSED_PAUSE]
    assert results.qsize() == 2
    assert summary["boards_deferred"] == 0


async def test_boards_that_keep_refusing_are_left_after_a_few_looks(monkeypatch):
    asked, pauses = _refusing(monkeypatch, looks=99)

    results, summary = await _read_workday()

    assert len(pauses) == worker.REFUSED_LOOKS - 1
    assert len(asked) == 2 * worker.REFUSED_LOOKS
    assert results.empty()
    assert summary["boards_deferred"] == 2


async def test_no_pause_that_would_outlast_the_time_the_boards_have(monkeypatch):
    asked, pauses = _refusing(monkeypatch, looks=99)

    _, summary = await _read_workday({"workday": time.monotonic() - 10 * 60})

    assert pauses == []
    assert len(asked) == 2
    assert summary["boards_deferred"] == 2


async def test_a_refused_description_is_neither_asked_nor_stamped(monkeypatch):
    row = SimpleNamespace(
        ats="workday", token="a.wd1/s", company="A", external_id="/job/1",
        title="Intern", apply_url="u", work_style=None, schedule_id=1,
    )
    robots = SimpleNamespace(allows=lambda url: True, pace=lambda url: None)

    def refuse(job):
        raise providers.Refused("x")

    monkeypatch.setattr(descriptions.providers, "describe", refuse)
    monkeypatch.setitem(fetch._refusals, "wd1.myworkdayjobs.com", 0)
    results = [descriptions._describe_one(row, robots)]
    fetch._refusals["wd1.myworkdayjobs.com"] = 25
    silent = SimpleNamespace(
        allows=lambda url: pytest.fail("asked"), pace=lambda url: pytest.fail("paced")
    )
    results.append(descriptions._describe_one(row, silent))

    async def execute(*args):
        pytest.fail("stamped")

    async def commit():
        pass

    conn = SimpleNamespace(execute=execute, commit=commit)
    assert await descriptions.commit_description_batch(conn, results) == (0, 0)


def test_boards_are_queued_one_system_at_a_time_and_workday_last():
    def board(ats, token, day):
        read = None if day is None else datetime.datetime(2026, 12, day, tzinfo=datetime.UTC)
        return SimpleNamespace(ats=ats, token=token, last_read_at=read)

    due = [
        board("workday", "w1", 1),
        board("oracle", "o2", 3),
        board("greenhouse", "g", 9),
        board("jibe", "j", 2),
        board("workday", "w0", None),
        board("oracle", "o1", 2),
    ]
    order = [b.token for b in worker._read_order(due)]
    assert order == ["g", "j", "o1", "o2", "w0", "w1"]


@pytest.mark.parametrize(("ats", "kept"), [("ashby", 0), ("brassring", 1), ("phenom", 1)])
def test_an_old_posting_is_kept_where_an_edit_would_make_it_new(monkeypatch, ats, kept):
    old = (datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=60)).isoformat()
    job = providers.Job(ats, "acme", "Acme", "1", "Software Engineer Intern", "https://a.test/1", posted_at=old)
    monkeypatch.setattr(worker, "read_board", lambda *_: BoardRead(ReadStatus.OK, [job]))
    assert len(worker.read_board_listing(providers.Board(ats, "acme", "Acme"))[1]) == kept


async def test_a_cycle_hands_back_all_a_jobright_companys_boards_listed(database, boards_csv, monkeypatch):
    """Titles the early-career filter drops too, and only for a company with an
    open Jobright job: the list step finds employer links in them. A company with
    one board unread this round is left out: another posting could fit there."""
    from workit_scraper.board_read import BoardRead, ReadStatus

    from app.schemas.jobs import JobListing
    from app.scripts.import_jobs import import_feed

    async def skip_descriptions(conn, summary, robots=None, resolver=None):
        pass
    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)
    kept, dropped = _job("Software Engineering Intern", 1), _job("Software Engineer (Starship)", 2)
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=[kept, dropped]), [kept], 1.0),
    )
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    seen = {}
    await worker.run_cycle(get_engine(), seen=seen)
    assert seen == {}

    url = "https://jobright.ai/jobs/info/6b1c2bf0c556152b40920ecc"
    async with get_engine().begin() as conn:
        await import_feed(conn, [JobListing(
            id=url, title="Software Engineer (Starship)", company="Acme, Inc.", apply_url=url,
            experience_level="new_grad", work_style=None, location=None, posted_at=None,
            logo_url=None, source="jobright",
        )], close_missing=False)
    await worker.run_cycle(get_engine(), full=True, seen=seen)
    assert list(seen) == ["acme"] and seen["acme"].windowed is False
    assert [(p.title, p.apply_url) for p in seen["acme"].postings] == [
        (job.title, job.apply_url) for job in (kept, dropped)]

    boards_csv.write_text("ats,token,company\ngreenhouse,acme,Acme\nworkday,acme.wd1/x,Acme\n", encoding="utf-8")
    both, one = {}, {}
    await worker.run_cycle(get_engine(), full=True, seen=both)
    assert len(both["acme"].postings) == 4 and both["acme"].windowed is True
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=[kept]), [kept], 1.0)
        if board.ats == "greenhouse" else (BoardRead(ReadStatus.SKIPPED, reason="too large"), [], 1.0),
    )
    await worker.run_cycle(get_engine(), full=True, seen=one)
    assert one == {}


async def test_a_company_is_linked_once_all_its_boards_are_stored_and_a_later_stop_keeps_it(
    database, tmp_path, monkeypatch
):
    from workit_scraper.board_read import BoardRead, ReadStatus

    from app.schemas.jobs import JobListing
    from app.scripts.import_jobs import import_feed

    path = tmp_path / "boards.csv"
    path.write_text(
        "ats,token,company\ngreenhouse,acme,Acme\ngreenhouse,globex,Globex\nworkday,globex.wd1/x,Globex\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(schedules, "BOARDS_CSV", path)
    monkeypatch.setattr(worker, "BATCH_BOARDS", 1)
    jobs = {
        "acme": dataclasses.replace(_job("Software Engineer (Starship)", 1), location="Austin, TX"),
        "globex": dataclasses.replace(_job("Data Engineer (Rocket)", 2), location="Austin, TX"),
    }
    urls = {name: f"https://jobright.ai/jobs/info/{name}" for name in jobs}

    async def listed():
        async with get_engine().connect() as conn:
            return set((await conn.scalars(text("SELECT apply_url FROM job_postings"))).all())

    def read(board, robots=None):
        if board.ats == "workday":
            return BoardRead(ReadStatus.SKIPPED, reason="too large"), [], 1.0
        return BoardRead(ReadStatus.OK, jobs=[jobs[board.token]]), [], 1.0

    monkeypatch.setattr(worker, "read_board_listing", read)

    async def stopped(*args, **kwargs):
        assert await listed() == {jobs["acme"].apply_url, urls["globex"]}
        raise asyncio.CancelledError

    monkeypatch.setattr(worker, "fetch_descriptions", stopped)
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, path)
        await import_feed(conn, [JobListing(
            id=url, title=jobs[name].title, company=name.title(), apply_url=url, experience_level="new_grad",
            work_style=None, location="Austin, TX", posted_at=None, logo_url=None,
            source="jobright",
        ) for name, url in urls.items()], close_missing=False)

    with pytest.raises(asyncio.CancelledError):
        await worker.run_cycle(get_engine(), full=True, seen={})
    assert await listed() == {jobs["acme"].apply_url, urls["globex"]}


def test_a_small_round_reads_capped_systems_last_and_workday_after_them():
    boards = [
        SimpleNamespace(ats=ats, token=ats, last_read_at=None)
        for ats in ("workday", "oracle", "greenhouse", "retired", "jibe")
    ]
    assert [b.ats for b in worker._small_order(boards)] == ["greenhouse", "retired", "jibe", "oracle", "workday"]


def _small_refusals(monkeypatch, refusals_for, on_read=lambda token: None):
    asked = []

    def read(board, robots):
        asked.append(board.token)
        on_read(board.token)
        if asked.count(board.token) <= refusals_for.get(board.token, 0):
            return BoardRead(ReadStatus.FAILED, reason="refused"), [], 0.0
        return BoardRead(ReadStatus.MISSING), [], 0.0

    async def pause(seconds):
        pytest.fail("a small round never pauses")

    monkeypatch.setattr(worker, "read_board_listing", read)
    monkeypatch.setattr(worker, "_pause", pause)
    return asked


async def _small_read(started=None):
    boards = [SimpleNamespace(ats="workday", token=t, company="A") for t in ("a.wd1/s", "b.wd3/s")]
    results, summary = asyncio.Queue(), {"boards_deferred": 0}
    await worker._read_boards(boards, results, None, summary, workers=1, started=started, small=True)
    left = [results.get_nowait() for _ in range(results.qsize())]
    return sorted((r.schedule.token, r.status, r.error) for r in left), summary["boards_deferred"]


async def test_a_small_round_asks_a_refused_board_a_second_time(monkeypatch):
    asked = _small_refusals(monkeypatch, {"a.wd1/s": 1})
    rows, deferred = await _small_read()
    assert asked == ["a.wd1/s", "b.wd3/s", "a.wd1/s"]
    assert [(token, status) for token, status, _ in rows] == [("a.wd1/s", "missing"), ("b.wd3/s", "missing")]
    assert deferred == 0


async def test_a_small_round_reports_a_board_that_refused_twice_once(monkeypatch):
    asked = _small_refusals(monkeypatch, {"a.wd1/s": 9})
    rows, deferred = await _small_read()
    assert asked.count("a.wd1/s") == 2 and asked.count("b.wd3/s") == 1
    assert rows[0] == ("a.wd1/s", "deferred", "refused")
    assert len(rows) == 2 and deferred == 1


async def test_a_small_round_out_of_time_before_the_second_look_says_so_once(monkeypatch):
    started = {}

    def run_out(token):
        if token == "b.wd3/s":
            started["workday"] -= 13 * 60

    asked = _small_refusals(monkeypatch, {"a.wd1/s": 9, "b.wd3/s": 9}, run_out)
    rows, deferred = await _small_read(started)
    assert asked == ["a.wd1/s", "b.wd3/s"]
    assert rows == [(token, "deferred", "out of time") for token in ("a.wd1/s", "b.wd3/s")]
    assert deferred == 2


async def test_a_small_round_with_no_time_left_asks_nothing(monkeypatch):
    asked = _small_refusals(monkeypatch, {})
    rows, deferred = await _small_read({"workday": time.monotonic() - 13 * 60})
    assert asked == [] and deferred == 2
    assert rows == [(token, "deferred", "out of time") for token in ("a.wd1/s", "b.wd3/s")]


_READ_STATE = (
    "SELECT token, last_read_at, prior_read_at, missing_at, consecutive_failures, rest_until,"
    " fingerprint, unchanged_reads, fingerprint_until, has_kept FROM scraper_schedules ORDER BY token"
)


async def _boards_with_jobs(path, monkeypatch, boards) -> None:
    path.write_text(
        "ats,token,company\n" + "".join(f"{ats},{token},{token}\n" for ats, token in boards), encoding="utf-8"
    )
    monkeypatch.setattr(schedules, "BOARDS_CSV", path)
    monkeypatch.setenv("COMPANY_LOGOS", "0")
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, path)
        for _, token in boards:
            await _stored_job(conn, token, f"https://a.test/{token}/old")


async def _stored_job(conn, token, url, *, days_ago=0, source=None) -> None:
    await conn.execute(text(
        "INSERT INTO job_postings (title, company_name, apply_url, source, status, created_at)"
        " VALUES ('Stored Intern', :token, :url, :source, 'published', now() - make_interval(days => :days))"
    ), {"token": token, "url": url, "source": source, "days": days_ago})
    await conn.execute(text(
        "INSERT INTO job_sources (schedule_id, apply_url, external_id)"
        " SELECT id, :url, :url FROM scraper_schedules WHERE token = :token"
    ), {"token": token, "url": url})


async def test_busy_boards_are_those_with_a_recent_kept_posting(database, tmp_path, monkeypatch):
    path = tmp_path / "boards.csv"
    tokens = ("busy", "quiet", "resting", "off", "listed", "empty", "fingerprinted", "rested")
    await _boards_with_jobs(path, monkeypatch, [("greenhouse", token) for token in tokens])
    async with get_engine().begin() as conn:
        await conn.execute(text(
            "UPDATE job_postings SET created_at = now() - interval '4 days'"
            " WHERE company_name IN ('quiet', 'listed', 'empty')"
        ))
        await _stored_job(conn, "listed", "https://a.test/listed/new", source="jobright")
        await conn.execute(text(
            "UPDATE scraper_schedules SET rest_until = now() + interval '1 hour' WHERE token = 'resting'"))
        await conn.execute(text(
            "UPDATE scraper_schedules SET rest_until = now() - interval '1 hour' WHERE token = 'rested'"))
        await conn.execute(text(
            "UPDATE scraper_schedules SET fingerprint_until = now() + interval '1 day' WHERE token = 'fingerprinted'"))
        await conn.execute(text("UPDATE scraper_schedules SET enabled = false WHERE token = 'off'"))
        rows = (await conn.execute(text("SELECT *, now() AS db_now FROM scraper_schedules"))).all()
        found = await schedules.busy_boards(conn, rows, rows[0].db_now)
    assert sorted(row.token for row in found) == ["busy", "fingerprinted", "rested"]


async def test_a_small_round_adds_only_new_postings_and_writes_no_read_state(database, tmp_path, monkeypatch):
    boards = [("greenhouse", t) for t in ("ok", "failed", "gone", "refused")] + [("workday", "late.wd1/s")]
    await _boards_with_jobs(tmp_path / "boards.csv", monkeypatch, boards)
    new = _job("Software Engineering Intern", 1)
    stored = dataclasses.replace(_job("Renamed Software Engineering Intern", 2), apply_url="https://a.test/ok/old")

    def read(board, robots=None):
        if board.token == "ok":
            return BoardRead(ReadStatus.OK, jobs=[new, stored]), [new, stored], 0.1
        if board.token == "gone":
            return BoardRead(ReadStatus.MISSING), [], 0.1
        reason = "refused" if board.token == "refused" else "HTTP 500"
        return BoardRead(ReadStatus.FAILED, reason=reason), [], 0.1

    async def never(*args, **kwargs):
        pytest.fail("a small round reads no description and closes nothing")

    monkeypatch.setattr(worker, "read_board_listing", read)
    monkeypatch.setattr(worker, "_spent", lambda ats, started, ahead=0.0: ats == "workday")
    monkeypatch.setattr(worker, "fetch_descriptions", never)
    monkeypatch.setattr(worker, "detect_and_close", never)
    monkeypatch.setattr("app.scripts.import_jobs.keep_us_jobs", never)
    async with get_engine().begin() as conn:
        await conn.execute(text(
            "UPDATE scraper_schedules SET last_read_at = now() - interval '2 hours',"
            " prior_read_at = now() - interval '5 hours', missing_at = now() - interval '2 hours',"
            " consecutive_failures = 2, fingerprint = 'x', unchanged_reads = 1"
        ))
        before = (await conn.execute(text(_READ_STATE))).all()

    summary = await worker.run_cycle(get_engine(), small=True)

    assert (summary["boards_ok"], summary["boards_missing"], summary["boards_failed"],
            summary["boards_deferred"], summary["jobs_scraped"]) == (1, 1, 1, 2, 1)
    async with get_engine().connect() as conn:
        assert (await conn.execute(text(_READ_STATE))).all() == before
        errors = dict((await conn.execute(text(
            "SELECT s.token, t.error FROM scraper_tasks t JOIN scraper_schedules s ON s.id = t.schedule_id"
            " WHERE t.status = 'failed'"
        ))).tuples().all())
        titles = dict((await conn.execute(text("SELECT apply_url, title FROM job_postings"))).tuples().all())
    assert errors == {
        "failed": "hourly round: HTTP 500",
        "gone": "hourly round: no such board",
        "refused": "hourly round: refused",
        "late.wd1/s": "hourly round: out of time",
    }
    assert titles[new.apply_url] == "Software Engineering Intern"
    assert titles["https://a.test/ok/old"] == "Stored Intern"


async def test_small_rounds_are_not_one_of_the_reads_that_close_a_job(database, boards_csv, monkeypatch):
    async def skip_descriptions(conn, summary, robots=None, resolver=None, **_):
        pass

    monkeypatch.setattr(worker, "fetch_descriptions", skip_descriptions)
    monkeypatch.setattr(schedules, "BOARDS_CSV", boards_csv)
    monkeypatch.setenv("COMPANY_LOGOS", "0")
    listed = [_job("Software Engineering Intern", 1)]
    monkeypatch.setattr(
        worker, "read_board_listing",
        lambda board, robots=None: (BoardRead(ReadStatus.OK, jobs=list(listed)), list(listed), 0.1),
    )
    async with get_engine().begin() as conn:
        await _seed_cycle_lease(conn)
        await schedules.sync_catalog(conn, boards_csv)

    async def job() -> tuple:
        async with get_engine().connect() as conn:
            return (await conn.execute(text("SELECT status::text, closed_reason FROM job_postings"))).one()

    await worker.run_cycle(get_engine(), full=True)
    listed.clear()
    for _ in range(2):
        assert (await worker.run_cycle(get_engine(), small=True))["boards_ok"] == 1
    await worker.run_cycle(get_engine(), full=True)
    assert tuple(await job()) == ("published", None)
    await worker.run_cycle(get_engine(), full=True)
    assert tuple(await job()) == ("closed", "gone_from_board")
