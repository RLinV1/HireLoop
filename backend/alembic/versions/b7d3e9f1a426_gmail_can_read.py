"""gmail can read

Revision ID: b7d3e9f1a426
Revises: a4e8c1d7b265
Create Date: 2026-12-31 23:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'b7d3e9f1a426'
down_revision: str | Sequence[str] | None = 'a4e8c1d7b265'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('gmail_connections', sa.Column(
        'can_read', sa.Boolean(), server_default=sa.text('false'), nullable=False))
    op.execute(
        "UPDATE gmail_connections SET can_read = true"
        " WHERE method = 'oauth' AND (read_replies OR read_codes)")


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('gmail_connections', 'can_read')
