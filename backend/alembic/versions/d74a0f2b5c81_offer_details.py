"""offer details

Revision ID: d74a0f2b5c81
Revises: c63f9e1a4b70
Create Date: 2026-12-30 21:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = 'd74a0f2b5c81'
down_revision: str | Sequence[str] | None = 'c63f9e1a4b70'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('job_applications', sa.Column('offer', postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('job_applications', 'offer')
