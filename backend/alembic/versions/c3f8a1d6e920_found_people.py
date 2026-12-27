"""found_people

`found_people` keeps the people a web search found at one company, for the
applicant who asked. A row goes with its account.

Revision ID: c3f8a1d6e920
Revises: a7d2e5c8f461
Create Date: 2026-12-26 20:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = 'c3f8a1d6e920'
down_revision: str | Sequence[str] | None = 'a7d2e5c8f461'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'found_people',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('company_key', sa.Text(), nullable=False),
        sa.Column('people', postgresql.JSONB(), nullable=False),
        sa.Column('found_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id', 'company_key'),
    )
    op.execute('ALTER TABLE public.found_people ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('found_people')
