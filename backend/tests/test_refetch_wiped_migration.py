import importlib.util
from pathlib import Path

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import text
from workit_scraper.providers import PROVIDERS

from app.db import get_engine
from app.scraper.closures import update_sources
from tests.test_closures import _seed_posting, _seed_schedule

VERSIONS = Path(__file__).resolve().parent.parent / "alembic" / "versions"


def _migration():
    path = next(VERSIONS.glob("*_refetch_wiped_descriptions.py"))
    spec = importlib.util.spec_from_file_location("refetch_wiped", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


ADDED_SINCE = {"directapply", "phenom", "talentbrew"}


def test_it_resets_every_system_whose_page_was_read_then():
    assert set(_migration().PAGE_SYSTEMS) == {
        name for name, provider in PROVIDERS.items() if provider.job_url
    } - ADDED_SINCE


def _upgrade(sync_conn):
    with Operations.context(MigrationContext.configure(sync_conn)):
        _migration().upgrade()


@pytest.mark.anyio
async def test_only_a_recent_wiped_posting_is_read_again(database):
    cases = {
        "wiped": ("greenhouse", "published", None),
        "described": ("greenhouse", "published", "description = 'About'"),
        "closed": ("greenhouse", "closed", None),
        "added": ("greenhouse", "published", "added_by_student = TRUE"),
        "inline": ("lever", "published", None),
        "old": ("greenhouse", "published", "posted_at = now() - interval '15 days'"),
        "old_undated": ("greenhouse", "published", "created_at = now() - interval '15 days'"),
    }
    async with get_engine().begin() as conn:
        for name, (ats, status, change) in cases.items():
            url = f"https://boards.example.com/acme/{name}"
            board = await _seed_schedule(conn)
            await conn.execute(
                text("UPDATE scraper_schedules SET ats = :ats WHERE id = :id"),
                {"ats": ats, "id": board},
            )
            await _seed_posting(conn, url, status=status)
            if change:
                await conn.execute(
                    text(f"UPDATE job_postings SET {change} WHERE apply_url = :url"), {"url": url}
                )
            await update_sources(conn, board, [(url, name)])
        await conn.execute(
            text("UPDATE job_sources SET description_version = 1, description_attempts = 2")
        )
        await conn.run_sync(_upgrade)
        rows = await conn.execute(text(
            "SELECT apply_url, description_version, description_attempts FROM job_sources"
        ))
        after = {r.apply_url.rsplit("/", 1)[1]: (r.description_version, r.description_attempts)
                 for r in rows}
    assert after == {name: (None, 0) if name == "wiped" else (1, 2) for name in cases}
