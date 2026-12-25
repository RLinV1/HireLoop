"""create account for me

Revision ID: b3d7a1c95e42
Revises: c7e2b9d41f60
Create Date: 2026-12-25 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'b3d7a1c95e42'
down_revision: str | Sequence[str] | None = 'c7e2b9d41f60'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'auto_apply_settings',
        sa.Column('create_account_for_me', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('auto_apply_settings', 'create_account_for_me')
