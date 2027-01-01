"""calendar_connections: each applicant's Google Calendar

Revision ID: d4a8c1e7f352
Revises: c6f2a9d4e1b8
Create Date: 2026-12-31 22:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = 'd4a8c1e7f352'
down_revision: str | Sequence[str] | None = 'c6f2a9d4e1b8'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'calendar_connections',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('address', sa.String(length=320), nullable=False),
        sa.Column('secret', sa.Text(), nullable=False),
        sa.Column('calendar_id', sa.String(length=1024), nullable=True),
        sa.Column('synced', postgresql.JSONB(), server_default=sa.text("'{}'::jsonb"), nullable=False),
        sa.Column('checked_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('last_error', sa.String(length=300), nullable=True),
        sa.Column('needs_sign_in', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id'),
    )
    op.execute('ALTER TABLE public.calendar_connections ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('calendar_connections')
