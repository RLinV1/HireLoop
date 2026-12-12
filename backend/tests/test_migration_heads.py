"""Alembic must have exactly one head (backend/alembic/CLAUDE.md). Two pull
requests that each add a migration off the same parent make two heads, and
the stack's `migrate` service (`alembic upgrade head`) then fails for every
user. This reads the migration files only; it needs no database."""

from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

BACKEND = Path(__file__).resolve().parent.parent


def test_one_migration_head():
    config = Config(str(BACKEND / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND / "alembic"))
    heads = ScriptDirectory.from_config(config).get_heads()
    assert len(heads) == 1, f"Alembic has {len(heads)} heads {heads}: add a merge revision (alembic merge)."
