"""merge submit without review and speedyapply source

Revision ID: c5f1a8d3e726
Revises: a7d2c9e4b610, b4d9e2a7f613
Create Date: 2026-12-28 02:00:00.000000

"""
from collections.abc import Sequence

revision: str = 'c5f1a8d3e726'
down_revision: str | Sequence[str] | None = ('a7d2c9e4b610', 'b4d9e2a7f613')
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""


def downgrade() -> None:
    """Downgrade schema."""
