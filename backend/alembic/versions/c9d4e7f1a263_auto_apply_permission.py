"""auto apply permission

Revision ID: c9d4e7f1a263
Revises: e85b1a3c6d92
Create Date: 2026-12-30 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'c9d4e7f1a263'
down_revision: str | Sequence[str] | None = 'e85b1a3c6d92'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('auto_apply_settings', sa.Column('agreed_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('auto_apply_settings', 'agreed_at')
