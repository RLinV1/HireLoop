"""submit without review

Revision ID: a7d2c9e4b610
Revises: f1c6a9e3d852
Create Date: 2026-12-28 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'a7d2c9e4b610'
down_revision: str | Sequence[str] | None = 'f1c6a9e3d852'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'auto_apply_settings',
        sa.Column('submit_without_review', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('auto_apply_settings', 'submit_without_review')
