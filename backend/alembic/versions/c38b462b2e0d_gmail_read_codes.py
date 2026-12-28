"""gmail read codes

Revision ID: c38b462b2e0d
Revises: c5f1a8d3e726
Create Date: 2026-12-28 12:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'c38b462b2e0d'
down_revision: str | Sequence[str] | None = 'c5f1a8d3e726'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('gmail_connections', sa.Column(
        'read_codes', sa.Boolean(), server_default=sa.text('false'), nullable=False))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('gmail_connections', 'read_codes')
