"""saved searches

Revision ID: c63f9e1a4b70
Revises: a41f7c9e2d58
Create Date: 2026-12-30 20:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'c63f9e1a4b70'
down_revision: str | Sequence[str] | None = 'a41f7c9e2d58'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'saved_searches',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.Text(), nullable=False),
        sa.Column('query', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(
            ['applicant_id'], ['applicant_profiles.id'],
            name=op.f('saved_searches_applicant_id_fkey'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('saved_searches_pkey')),
        sa.UniqueConstraint('applicant_id', 'name', name='saved_searches_applicant_name_key'),
    )
    op.execute('ALTER TABLE public.saved_searches ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('saved_searches')
